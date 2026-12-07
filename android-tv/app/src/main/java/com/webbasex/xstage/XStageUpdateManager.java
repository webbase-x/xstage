package com.webbasex.xstage;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.PackageInfo;
import android.content.pm.Signature;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.Arrays;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

final class XStageUpdateManager {
    interface Listener {
        void onUpdateAvailable(String version, int build);
        void onUpdateStatus(String message);
        void onUpdateError(String message);
        void onNoUpdate();
    }

    private static final long CHECK_INTERVAL_MS = 60L * 1000L;
    private static final long DOWNLOAD_POLL_MS = 850L;
    private static final long DOWNLOAD_STALL_MS = 5L * 60L * 1000L;
    private static final String APK_MIME = "application/vnd.android.package-archive";

    private final Activity activity;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private volatile LatestUpdate latest;
    private volatile boolean closed;
    private final AtomicBoolean checkInFlight = new AtomicBoolean(false);
    private boolean waitingInstallPermission;
    private boolean permissionLeftActivity;
    private long lastDownloadProgressAt;
    private long lastDownloadedBytes;
    private boolean installerLaunched;
    private boolean installerLeftActivity;
    private volatile boolean installRequested;
    private volatile long lastCheckAt;
    private long activeDownloadId = -1L;
    private volatile File activeDownloadFile;
    // Native fallback watcher: survives hosted WebView timer throttling.
    // Web clients perform faster 15-second foreground checks.
    private boolean monitoring;
    private final Runnable periodicUpdateCheck = new Runnable() {
        @Override
        public void run() {
            if (closed || !monitoring) return;
            checkForUpdates(false);
            main.postDelayed(this, CHECK_INTERVAL_MS);
        }
    };

    XStageUpdateManager(Activity activity, Listener listener) {
        this.activity = activity;
        this.listener = listener;
    }

    synchronized void checkForUpdates(boolean force) {
        if (closed) return;
        long now = System.currentTimeMillis();
        if (!force && now - lastCheckAt < CHECK_INTERVAL_MS) return;
        // Native timer and hosted page both check. Coalesce concurrent requests
        // rather than building an unbounded executor backlog on slow networks.
        if (!checkInFlight.compareAndSet(false, true)) return;
        lastCheckAt = now;

        executor.execute(() -> {
            try {
                LatestUpdate update = BuildConfig.DEBUG ? fetchLatest() : fetchPlayLatest();
                if (closed) return;
                latest = update;
                if (update != null && update.build > BuildConfig.VERSION_CODE) {
                    main.post(() -> {
                        if (closed) return;
                        listener.onUpdateAvailable(update.version, update.build);
                        if (installRequested) {
                            installRequested = false;
                            installLatestUpdate();
                        }
                    });
                } else {
                    main.post(() -> {
                        if (closed) return;
                        installRequested = false;
                        listener.onNoUpdate();
                    });
                }
            } catch (Exception e) {
                // A failed explicit request must never install on a later periodic check.
                main.post(() -> {
                    if (closed) return;
                    installRequested = false;
                    listener.onUpdateError(readable(e));
                });
            } finally {
                checkInFlight.set(false);
            }
        });
    }

    void installLatestUpdate() {
        if (closed || installerLaunched || waitingInstallPermission || activeDownloadId >= 0L) return;
        LatestUpdate update = latest;
        if (update == null || update.build <= BuildConfig.VERSION_CODE) {
            installRequested = true;
            listener.onUpdateStatus("กำลังตรวจสอบเวอร์ชันล่าสุด…");
            checkForUpdates(true);
            return;
        }
        installRequested = false;
        if (update.playStore) {
            launchPlayStore();
            return;
        }
        if (!canRequestPackageInstalls()) {
            waitingInstallPermission = true;
            permissionLeftActivity = false;
            listener.onUpdateStatus("อนุญาตให้ X-Stage ติดตั้งแอปจากแหล่งนี้ก่อน แล้วระบบจะอัปเดตต่ออัตโนมัติ");
            try {
                Intent settings = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())
                );
                activity.startActivity(settings);
            } catch (Exception e) {
                waitingInstallPermission = false;
                listener.onUpdateError("เปิดหน้าตั้งค่าอนุญาตติดตั้ง APK ไม่สำเร็จ");
            }
            return;
        }
        download(update);
    }

    void onActivityPaused() {
        if (installerLaunched) installerLeftActivity = true;
        if (waitingInstallPermission) permissionLeftActivity = true;
    }

    void onResume() {
        if (closed) return;
        if (installerLaunched && installerLeftActivity) {
            // A successful in-place replacement normally terminates this
            // process. Returning to the same process must unlock the retry.
            installerLaunched = false;
            installerLeftActivity = false;
            listener.onUpdateError("ยังไม่ได้ติดตั้งรุ่นใหม่ · กดอัปเดตอีกครั้งได้ โดยไม่ต้องถอนแอป");
            checkForUpdates(true);
            return;
        }
        if (waitingInstallPermission) {
            if (!permissionLeftActivity) return;
            permissionLeftActivity = false;
            if (canRequestPackageInstalls()) {
                waitingInstallPermission = false;
                LatestUpdate update = latest;
                if (update != null && update.build > BuildConfig.VERSION_CODE) {
                    main.post(() -> listener.onUpdateStatus("ได้รับสิทธิ์แล้ว · กำลังดาวน์โหลดอัปเดต…"));
                    download(update);
                } else {
                    listener.onUpdateError("ไม่พบรุ่นอัปเดตแล้ว · กรุณาตรวจสอบใหม่");
                }
            } else {
                // Returning without permission cancels this explicit install.
                // Do not leave the UI disabled or install on a future resume.
                waitingInstallPermission = false;
                listener.onUpdateError("ยังไม่ได้อนุญาตติดตั้ง APK · กดอัปเดตอีกครั้งเมื่อพร้อม");
            }
        } else {
            checkForUpdates(true);
        }
    }

    void startMonitoring() {
        if (closed || monitoring) return;
        monitoring = true;
        main.postDelayed(periodicUpdateCheck, CHECK_INTERVAL_MS);
    }

    void stopMonitoring() {
        monitoring = false;
        main.removeCallbacks(periodicUpdateCheck);
    }

    void close() {
        stopMonitoring();
        closed = true;
        executor.shutdownNow();
        main.removeCallbacksAndMessages(null);
    }

    private boolean canRequestPackageInstalls() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        PackageManager pm = activity.getPackageManager();
        return pm.canRequestPackageInstalls();
    }

    // Play builds must never install the public debug APK, whose package and signature differ.
    // Play availability is advertised only after a verified listing is published.
    // Resolve relative to the hosted karaoke document, not by concatenating
    // filenames onto karaoke.html. All update metadata and APKs share /downloads/.
    private static URL updateUrl(String relative) throws Exception {
        return new URL(new URL(BuildConfig.XSTAGE_WEB_URL), relative);
    }

    private LatestUpdate fetchPlayLatest() throws Exception {
        URL url = updateUrl("downloads/android-play-latest.json?t=" + System.currentTimeMillis());
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setConnectTimeout(12000);
        connection.setReadTimeout(12000);
        connection.setUseCaches(false);
        try {
            if (connection.getResponseCode() != 200) throw new IllegalStateException("ตรวจรุ่น Google Play ไม่สำเร็จ");
            StringBuilder payload = new StringBuilder();
            try (InputStream stream = connection.getInputStream();
                 BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    payload.append(line);
                    if (payload.length() > 8192) throw new IllegalStateException("ข้อมูลรุ่น Google Play มีขนาดผิดปกติ");
                }
            }
            JSONObject meta = new JSONObject(payload.toString());
            if (!meta.optBoolean("available", false)) return null;
            if (!activity.getPackageName().equals(meta.optString("package"))) {
                throw new IllegalStateException("ข้อมูล Google Play package ไม่ตรงกับแอป");
            }
            int build = meta.optInt("build", 0);
            String version = meta.optString("version", "");
            if (build <= 0 || !version.matches("[0-9]+(?:[.][0-9]+){1,3}")) {
                throw new IllegalStateException("ข้อมูลเวอร์ชัน Google Play ไม่ถูกต้อง");
            }
            return new LatestUpdate(version, build, "", "", "", true);
        } finally {
            connection.disconnect();
        }
    }

    private void launchPlayStore() {
        String pkg = activity.getPackageName();
        Intent market = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
        try {
            activity.startActivity(market);
        } catch (Exception ignored) {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)));
            } catch (Exception e) {
                listener.onUpdateError("ไม่สามารถเปิด Google Play เพื่ออัปเดตได้");
            }
        }
    }

    private LatestUpdate fetchLatest() throws Exception {
        URL endpoint = BuildConfig.XSTAGE_MOBILE
                ? updateUrl("downloads/android-mobile-latest.json?t=" + System.currentTimeMillis())
                : updateUrl("downloads/android-tv-latest.json?t=" + System.currentTimeMillis());
        HttpURLConnection connection = (HttpURLConnection) endpoint.openConnection();
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(12000);
        connection.setReadTimeout(12000);
        connection.setUseCaches(false);
        connection.setRequestProperty("Cache-Control", "no-cache");
        StringBuilder body = new StringBuilder();
        try {
            int code = connection.getResponseCode();
            if (code != 200) throw new IllegalStateException("ตรวจเวอร์ชันไม่สำเร็จ (HTTP " + code + ")");
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
                char[] chunk = new char[1024];
                int count;
                while ((count = reader.read(chunk)) != -1) {
                    if (body.length() + count > 8192) throw new IllegalStateException("ข้อมูลรุ่น APK มีขนาดผิดปกติ");
                    body.append(chunk, 0, count);
                }
            }
        } finally {
            connection.disconnect();
        }

        JSONObject json = new JSONObject(body.toString());
        int build = json.optInt("build", 0);
        String version = json.optString("version", "");
        String file = json.optString("file", "");
        String sha256 = json.optString("sha256", "").toLowerCase(Locale.ROOT);
        if (build <= 0 || !version.matches("[0-9]+[.][0-9]+[.][0-9]+")) {
            throw new IllegalStateException("ข้อมูลเวอร์ชัน APK ไม่สมบูรณ์");
        }
        String prefix = BuildConfig.XSTAGE_MOBILE ? "X-Stage-Karaoke-Android-Mobile-v" : "X-Stage-Karaoke-Android-v";
        if (!file.equals(prefix + version + "-build" + build + ".apk")) {
            throw new IllegalStateException("ชื่อไฟล์ APK ไม่ตรงกับรุ่นที่ติดตั้ง");
        }
        if (BuildConfig.XSTAGE_MOBILE && !activity.getPackageName().equals(json.optString("package"))) {
            throw new IllegalStateException("ข้อมูล APK Mobile package ไม่ตรงกับแอป");
        }
        if (!sha256.matches("[0-9a-f]{64}")) {
            throw new IllegalStateException("ไม่มี SHA-256 สำหรับตรวจสอบ APK อัปเดต");
        }
        String apkUrl = updateUrl("downloads/" + Uri.encode(file, "/")).toExternalForm();
        return new LatestUpdate(version, build, apkUrl, sha256, file, false);
    }

    private void download(LatestUpdate update) {
        if (activeDownloadId >= 0L || closed) return;
        try {
            File directory = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (directory == null) throw new IllegalStateException("อุปกรณ์ไม่มีพื้นที่ดาวน์โหลดสำหรับอัปเดต");
            if (!directory.exists() && !directory.mkdirs()) {
                throw new IllegalStateException("สร้างโฟลเดอร์อัปเดตไม่สำเร็จ");
            }
            File target = new File(directory, update.fileName);
            if (target.exists() && !target.delete()) {
                throw new IllegalStateException("ลบไฟล์อัปเดตเก่าไม่สำเร็จ");
            }

            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(update.apkUrl + "?build=" + update.build));
            request.setTitle("X-Stage Karaoke " + update.version);
            request.setDescription("กำลังดาวน์โหลดอัปเดต Android TV");
            request.setMimeType(APK_MIME);
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(true);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
            request.setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, target.getName());

            DownloadManager manager = (DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager == null) throw new IllegalStateException("ระบบดาวน์โหลดของ Android ไม่พร้อม");
            activeDownloadId = manager.enqueue(request);
            activeDownloadFile = target;
            lastDownloadedBytes = 0L;
            lastDownloadProgressAt = SystemClock.elapsedRealtime();
            listener.onUpdateStatus("กำลังดาวน์โหลด X-Stage " + update.version + "…");
            pollDownload(manager, update);
        } catch (Exception e) {
            activeDownloadId = -1L;
            activeDownloadFile = null;
            listener.onUpdateError(readable(e));
        }
    }

    private void pollDownload(DownloadManager manager, LatestUpdate update) {
        main.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (closed || activeDownloadId < 0L) return;
                DownloadManager.Query query = new DownloadManager.Query().setFilterById(activeDownloadId);
                try (Cursor cursor = manager.query(query)) {
                    if (cursor == null || !cursor.moveToFirst()) {
                        failDownload(manager, "ไม่พบสถานะไฟล์อัปเดต");
                        return;
                    }
                    int statusIndex = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
                    int reasonIndex = cursor.getColumnIndex(DownloadManager.COLUMN_REASON);
                    long status = statusIndex >= 0 ? cursor.getLong(statusIndex) : DownloadManager.STATUS_FAILED;
                    if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        long id = activeDownloadId;
                        // Keep the download slot reserved during SHA verification
                        // to prevent a second tap deleting the file being checked.
                        verifyAndInstall(manager, id, update);
                        return;
                    }
                    if (status == DownloadManager.STATUS_FAILED) {
                        long reason = reasonIndex >= 0 ? cursor.getLong(reasonIndex) : -1L;
                        failDownload(manager, "ดาวน์โหลดอัปเดตไม่สำเร็จ (" + reason + ")");
                        return;
                    }
                    int bytesIndex = cursor.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
                    long bytes = bytesIndex >= 0 ? cursor.getLong(bytesIndex) : 0L;
                    long now = SystemClock.elapsedRealtime();
                    if (bytes > lastDownloadedBytes) {
                        lastDownloadedBytes = bytes;
                        lastDownloadProgressAt = now;
                    } else if (now - lastDownloadProgressAt >= DOWNLOAD_STALL_MS) {
                        failDownload(manager, "ดาวน์โหลดอัปเดตไม่คืบหน้า · กรุณาตรวจเครือข่ายแล้วลองใหม่");
                        return;
                    }
                } catch (Exception e) {
                    failDownload(manager, readable(e));
                    return;
                }
                main.postDelayed(this, DOWNLOAD_POLL_MS);
            }
        }, DOWNLOAD_POLL_MS);
    }

    private void verifyAndInstall(DownloadManager manager, long id, LatestUpdate update) {
        listener.onUpdateStatus("ดาวน์โหลดเสร็จแล้ว · กำลังตรวจสอบไฟล์…");
        executor.execute(() -> {
            try {
                File file = activeDownloadFile;
                if (file == null || !file.isFile()) throw new IllegalStateException("ไม่พบไฟล์ APK ที่ดาวน์โหลด");
                if (!update.sha256.isEmpty()) {
                    String actual = sha256(file);
                    if (!actual.equalsIgnoreCase(update.sha256)) {
                        file.delete();
                        throw new IllegalStateException("ไฟล์อัปเดตไม่ผ่านการตรวจสอบ SHA-256");
                    }
                }
                verifyInstalledUpdateIdentity(file, update.build);
                Uri uri = manager.getUriForDownloadedFile(id);
                if (uri == null) throw new IllegalStateException("Android ไม่คืน URI ของไฟล์อัปเดต");
                main.post(() -> {
                    if (!closed) launchInstaller(uri, update.version);
                });
            } catch (Exception e) {
                main.post(() -> {
                    if (!closed) failDownload(manager, readable(e));
                });
            } finally {
                main.post(() -> {
                    activeDownloadId = -1L;
                    activeDownloadFile = null;
                });
            }
        });
    }

    private void verifyInstalledUpdateIdentity(File file, int expectedBuild) throws Exception {
        PackageManager pm = activity.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo candidate = pm.getPackageArchiveInfo(file.getAbsolutePath(), flags);
        PackageInfo installed = pm.getPackageInfo(activity.getPackageName(), flags);
        if (candidate == null || !activity.getPackageName().equals(candidate.packageName)) {
            throw new IllegalStateException("APK ไม่ตรงกับรุ่นที่ติดตั้ง");
        }
        long candidateBuild = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? candidate.getLongVersionCode() : candidate.versionCode;
        long installedBuild = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? installed.getLongVersionCode() : installed.versionCode;
        if (candidateBuild != expectedBuild || candidateBuild <= installedBuild) {
            throw new IllegalStateException("เลข Build ใน APK ไม่ตรงหรือไม่ใหม่กว่ารุ่นที่ติดตั้ง");
        }
        Signature[] oldSigners = currentSigners(installed);
        Signature[] newSigners = currentSigners(candidate);
        // Some TV PackageManager implementations omit signingInfo when
        // inspecting an archive. Retry the legacy API only when the modern
        // API returned no certificates, never when certificates disagree.
        if (!hasSigners(oldSigners) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            PackageInfo legacy = pm.getPackageInfo(activity.getPackageName(), PackageManager.GET_SIGNATURES);
            oldSigners = legacy == null ? null : legacy.signatures;
        }
        if (!hasSigners(newSigners) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            PackageInfo legacy = pm.getPackageArchiveInfo(file.getAbsolutePath(), PackageManager.GET_SIGNATURES);
            if (legacy != null && activity.getPackageName().equals(legacy.packageName)
                    && legacy.getLongVersionCode() == expectedBuild) {
                newSigners = legacy.signatures;
            }
        }
        if (!hasSigners(oldSigners) || !hasSigners(newSigners)) {
            throw new IllegalStateException("Android อ่านลายเซ็น " +
                    (!hasSigners(oldSigners) ? "แอปที่ติดตั้ง" : "APK ใหม่") +
                    " ไม่ได้ · ยังไม่ติดตั้ง · ใช้ตัวติดตั้ง Android จากไฟล์ทางการ");
        }
        if (!new HashSet<>(Arrays.asList(oldSigners))
                .equals(new HashSet<>(Arrays.asList(newSigners)))) {
            throw new IllegalStateException("ลายเซ็น APK ไม่ตรงกับรุ่นที่ติดตั้งจริง · ไม่เริ่มติดตั้ง");
        }
    }

    private static boolean hasSigners(Signature[] signatures) {
        if (signatures == null || signatures.length == 0) return false;
        for (Signature signature : signatures) if (signature == null) return false;
        return true;
    }

    private static Signature[] currentSigners(PackageInfo info) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners();
        }
        return info.signatures;
    }

    private void launchInstaller(Uri uri, String version) {
        listener.onUpdateStatus("พร้อมติดตั้ง X-Stage " + version + " · ยืนยันในหน้าติดตั้งของ Android");
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, APK_MIME);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installerLaunched = true;
            installerLeftActivity = false;
            try {
                activity.startActivity(intent);
            } catch (android.content.ActivityNotFoundException noViewer) {
                // Some TV firmware exposes only the package-install action.
                Intent fallback = new Intent(Intent.ACTION_INSTALL_PACKAGE);
                fallback.setData(uri);
                fallback.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(fallback);
            }
        } catch (Exception e) {
            installerLaunched = false;
            installerLeftActivity = false;
            listener.onUpdateError("เปิดตัวติดตั้ง Android ไม่สำเร็จ");
        }
    }

    private void failDownload(DownloadManager manager, String message) {
        long id = activeDownloadId;
        File file = activeDownloadFile;
        activeDownloadId = -1L;
        activeDownloadFile = null;
        // Remove only the download owned by this update attempt, never library data.
        if (id >= 0L) {
            try { manager.remove(id); } catch (Exception ignored) { }
        }
        if (file != null) {
            try { file.delete(); } catch (Exception ignored) { }
        }
        if (!closed) listener.onUpdateError(message);
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) > 0) digest.update(buffer, 0, read);
        }
        StringBuilder out = new StringBuilder();
        for (byte b : digest.digest()) out.append(String.format(Locale.ROOT, "%02x", b));
        return out.toString();
    }

    private static String readable(Exception e) {
        String message = e.getMessage();
        return message == null || message.trim().isEmpty()
                ? "อัปเดต X-Stage ไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่"
                : message;
    }

    private static final class LatestUpdate {
        final String version;
        final int build;
        final String apkUrl;
        final String sha256;
        final String fileName;
        final boolean playStore;

        LatestUpdate(String version, int build, String apkUrl, String sha256, String fileName, boolean playStore) {
            this.version = version;
            this.build = build;
            this.apkUrl = apkUrl;
            this.sha256 = sha256;
            this.fileName = fileName;
            this.playStore = playStore;
        }
    }
}
