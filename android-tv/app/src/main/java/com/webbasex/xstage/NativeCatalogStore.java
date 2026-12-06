package com.webbasex.xstage;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.system.Os;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Locale;

/**
 * Disk-backed read-only shared catalog. No JS array or sql.js heap is required.
 * Network and SQL operations must run off the Activity UI thread.
 * A verified previous revision remains readable until its replacement is complete.
 */
final class NativeCatalogStore implements AutoCloseable {
    private static final int PAGE_SIZE = 5;
    private static final int BUFFER_SIZE = 128 * 1024;
    private static final long DISK_RESERVE = 32L * 1024 * 1024;
    private static final String RETIRED_ROOT = "1RYekUHCC3qs661cUrbxkNauUz_SuqZvy";
    private final File directory;
    private SQLiteDatabase database;
    private String activeScope = "";
    private String activeRevision = "";
    private long activeCount;
    private File activeFile;
    private String countedTerm = "";
    private long countedTotal;
    private boolean warmCache;
    private SQLiteDatabase searchIndex;
    private volatile Thread indexBuilder;
    private static final String INDEX_SUFFIX = ".search-v5.db";
    interface Progress {
        void update(long received, long total);
    }

    NativeCatalogStore(Context context) {
        directory = new File(context.getFilesDir(), "catalog-v1");
    }

    private static void require(boolean condition, String message) throws IOException {
        if (!condition) throw new IOException(message);
    }

    private static String hex(byte[] digest) {
        StringBuilder result = new StringBuilder(digest.length * 2);
        for (byte value : digest) result.append(String.format(Locale.ROOT, "%02x", value & 255));
        return result.toString();
    }

    private static String scope(String sub, String root) throws Exception {
        require(sub != null && sub.length() > 0 && sub.length() <= 256, "Invalid account");
        require(root != null && root.matches("[A-Za-z0-9_-]{5,256}") && !RETIRED_ROOT.equals(root), "Invalid library");
        return hex(MessageDigest.getInstance("SHA-256").digest((sub + "\u0000" + root).getBytes(StandardCharsets.UTF_8)));
    }

    private static String validId(String id) throws IOException {
        require(id != null && id.matches("[A-Za-z0-9_-]{5,256}"), "Invalid Drive file ID");
        return id;
    }

    private static HttpURLConnection connect(String url, String token) throws Exception {
        require(token != null && !token.isEmpty() && token.length() <= 8192 &&
                !token.contains("\n") && !token.contains("\r"), "Invalid access token");
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(30000);
        connection.setInstanceFollowRedirects(false);
        connection.setRequestProperty("Authorization", "Bearer " + token);
        connection.setRequestProperty("Accept-Encoding", "identity");
        return connection;
    }

    private static JSONObject json(String url, String token) throws Exception {
        HttpURLConnection c = connect(url, token);
        try {
            require(c.getResponseCode() == 200, "Google metadata request failed (HTTP " + c.getResponseCode() + ")");
            try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] b = new byte[8192];
                int n;
                while ((n = in.read(b)) != -1) {
                    require(out.size() + n <= 1024 * 1024, "Google metadata too large");
                    out.write(b, 0, n);
                }
                return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally { c.disconnect(); }
    }

    private static JSONObject metadata(String id, String token) throws Exception {
        return json("https://www.googleapis.com/drive/v3/files/" + validId(id) +
                "?fields=id,name,parents,size,md5Checksum,trashed,mimeType&supportsAllDrives=true", token);
    }

    private static void verifyParent(JSONObject file, String parent) throws Exception {
        JSONArray parents = file.optJSONArray("parents");
        require(!file.optBoolean("trashed") && parents != null && parents.length() == 1 &&
                parent.equals(parents.optString(0)), "Drive file is outside the selected library");
    }

    // Strict root -> DB -> songs.sqlite3 verification, including account identity.
    private static JSONObject verifySource(String token, String sub, String root,
                                           String dbId, String fileId) throws Exception {
        java.util.concurrent.ExecutorService checks = java.util.concurrent.Executors.newFixedThreadPool(4);
        try {
        java.util.concurrent.Future<JSONObject> accountTask = checks.submit(() -> json("https://openidconnect.googleapis.com/v1/userinfo", token));
        java.util.concurrent.Future<JSONObject> rootTask = checks.submit(() -> metadata(root, token));
        java.util.concurrent.Future<JSONObject> dbTask = checks.submit(() -> metadata(dbId, token));
        java.util.concurrent.Future<JSONObject> fileTask = checks.submit(() -> metadata(fileId, token));
        JSONObject account = accountTask.get();
        require(account.optBoolean("email_verified") && sub.equals(account.optString("sub")), "Google account changed");
        JSONObject rootMeta = rootTask.get();
        require(!rootMeta.optBoolean("trashed") && root.equals(rootMeta.optString("id")) &&
                "application/vnd.google-apps.folder".equals(rootMeta.optString("mimeType")), "Invalid Drive library");
        JSONObject folder = dbTask.get();
        verifyParent(folder, root);
        require(dbId.equals(folder.optString("id")) && "DB".equals(folder.optString("name")) &&
                "application/vnd.google-apps.folder".equals(folder.optString("mimeType")), "Invalid DB folder");
        JSONObject file = fileTask.get();
        verifyParent(file, dbId);
        require(fileId.equals(file.optString("id")) && "songs.sqlite3".equals(file.optString("name")) &&
                !"application/vnd.google-apps.shortcut".equals(file.optString("mimeType")), "Invalid catalog file");
        return file;
        } catch(java.util.concurrent.ExecutionException error) {
            Throwable cause=error.getCause();
            if(cause instanceof Exception)throw (Exception)cause;
            throw error;
        } finally { checks.shutdownNow(); }
    }

    private static long longHeader(HttpURLConnection c, String name) {
        try { return Long.parseLong(c.getHeaderField(name)); }
        catch (Exception ignored) { return -1; }
    }

    private static void stream(String id, String token, File target, long size,
                               String md5, Progress progress) throws Exception {
        long existing = target.isFile() ? target.length() : 0;
        if (existing > size) {
            require(target.delete(), "Cannot reset invalid partial catalog");
            existing = 0;
        }
        MessageDigest digest = MessageDigest.getInstance("MD5");
        byte[] buffer = new byte[BUFFER_SIZE];
        if (existing > 0) {
            try (InputStream in = new java.io.FileInputStream(target)) {
                int n;
                while ((n = in.read(buffer)) != -1) {
                    if (Thread.currentThread().isInterrupted()) throw new IOException("Catalog download cancelled");
                    digest.update(buffer, 0, n);
                }
            }
        }
        if (existing < size) {
            HttpURLConnection c = connect("https://www.googleapis.com/drive/v3/files/" +
                    validId(id) + "?alt=media&supportsAllDrives=true", token);
            try {
                if (existing > 0) c.setRequestProperty("Range", "bytes=" + existing + "-");
                int status = c.getResponseCode();
                if (existing > 0 && status == 200) {
                    // A server that ignores Range requires a clean restart.
                    existing = 0;
                    digest.reset();
                } else if (existing > 0) {
                    require(status == 206 && ("bytes " + existing + "-" + (size - 1) + "/" + size)
                            .equals(c.getHeaderField("Content-Range")), "Invalid catalog resume range");
                } else {
                    require(status == 200, "Catalog download failed (HTTP " + status + ")");
                }
                long advertised = longHeader(c, "Content-Length");
                require(advertised < 0 || advertised == size - existing, "Catalog size changed");
                long received = existing;
                long reported = existing - BUFFER_SIZE * 8L;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(target, existing > 0)) {
                    int n;
                    while ((n = in.read(buffer)) != -1) {
                        if (Thread.currentThread().isInterrupted()) throw new IOException("Catalog download cancelled");
                        require(n <= size - received, "Catalog exceeded its verified size");
                        out.write(buffer, 0, n);
                        digest.update(buffer, 0, n);
                        received += n;
                        if (progress != null && (received - reported >= BUFFER_SIZE * 8L || received == size)) {
                            progress.update(received, size);
                            reported = received;
                        }
                    }
                    out.getFD().sync();
                    require(received == size, "Catalog download interrupted");
                }
            } finally { c.disconnect(); }
        }
        if (target.length() != size || !md5.equals(hex(digest.digest()))) {
            // An invalid complete transfer cannot be resumed forever.
            if (target.length() >= size) target.delete();
            throw new IOException("Catalog checksum or length mismatch");
        }
    }

    private static String scalar(SQLiteDatabase db, String sql, String[] args) throws Exception {
        try (Cursor cursor = db.rawQuery(sql, args)) {
            require(cursor.moveToFirst(), "SQLite result missing");
            return cursor.getString(0);
        }
    }

    private static SQLiteDatabase openVerified(File file, boolean fullCheck) throws Exception {
        SQLiteDatabase db = SQLiteDatabase.openDatabase(file.getAbsolutePath(), null,
                SQLiteDatabase.OPEN_READONLY | SQLiteDatabase.NO_LOCALIZED_COLLATORS);
        boolean valid = false;
        try {
            if (fullCheck) require("ok".equals(scalar(db, "PRAGMA quick_check(1)", null)), "SQLite integrity check failed");
            require("xstage-sqlite3-v1".equals(scalar(db, "SELECT value FROM catalog_meta WHERE key='format'", null)) &&
                    "1".equals(scalar(db, "SELECT value FROM catalog_meta WHERE key='schemaVersion'", null)) &&
                    "snapshot".equals(scalar(db, "SELECT value FROM catalog_meta WHERE key='kind'", null)) &&
                    "shared-v1".equals(scalar(db, "SELECT value FROM catalog_meta WHERE key='pcSchema'", null)) &&
                    "SONGS".equals(scalar(db, "SELECT value FROM catalog_meta WHERE key='pathBase'", null)), "Unsupported SQLite catalog schema");
            // Verify required tables/columns without materializing all rows.
            try (Cursor ignored = db.rawQuery("SELECT ordinal,id,web_song_id,payload,code,title,artist,playable,path,original_relative_path FROM songs LIMIT 0", null)) {
                ignored.getColumnCount();
            }
            if (fullCheck) require("0".equals(scalar(db,
                    "SELECT EXISTS(SELECT 1 FROM songs WHERE path IS NULL OR original_relative_path IS NULL " +
                    "OR original_relative_path=\'\' OR path<>\'SONGS/\'||original_relative_path " +
                    "OR instr(path,char(0))>0 OR instr(path,char(92))>0 OR instr(path,\':\')>0 " +
                    "OR instr(path,\'//\')>0 OR instr(path||\'/\',\'/./\')>0 " +
                    "OR instr(path||\'/\',\'/../\')>0 OR substr(path,-1)=\'/\')", null)),
                    "Invalid portable song path");
            valid = true;
            return db;
        } finally { if (!valid) db.close(); }
    }

    private static String contentRevision(String md5, long size) {
        return md5 + "-" + size;
    }

    /**
     * Reuse unchanged revision on disk; never replace an active DB before a complete
     * download, digest check and SQLite validation. One canonical DB per account/root.
     * A content-keyed temporary file survives an interrupted transfer for Range resume.
     */
    synchronized JSONObject open(String token, String sub, String root, String dbId,
                                 String fileId, Progress progress) throws Exception {
        String owner = scope(sub, root);
        JSONObject info = verifySource(token, sub, root, dbId, fileId);
        long size = Long.parseLong(info.optString("size", "0"));
        String md5 = info.optString("md5Checksum", "").toLowerCase(Locale.ROOT);
        require(size >= 100 && md5.matches("[a-f0-9]{32}"), "Missing catalog size/checksum");
        // File ID authorizes the source; bytes, not file ID or modifiedTime, identify
        // the local revision. Re-uploading identical bytes must not cause a download.
        String revision = contentRevision(md5, size);
        if (database != null && database.isOpen() && owner.equals(activeScope) &&
                revision.equals(activeRevision) && activeFile != null &&
                activeFile.isFile() && activeFile.length() == size) {
            return summary(true);
        }
        File folder = new File(directory, owner);
        require(folder.isDirectory() || folder.mkdirs(), "Cannot create catalog directory");
        File target = new File(folder, revision + ".sqlite3");
        File temp = new File(folder, revision + ".part");
        SQLiteDatabase candidate = null;
        boolean cached = false;
        try {
            if (target.isFile() && target.length() == size) {
                try {
                    // A private, previously verified immutable file can be reopened
                    // without rereading every byte. Older/unmarked files are hashed once.
                    boolean stamped = verifiedStamp(target);
                    if (!stamped) {
                        MessageDigest digest = MessageDigest.getInstance("MD5");
                        try (InputStream in = new java.io.FileInputStream(target)) {
                            byte[] b = new byte[BUFFER_SIZE]; int n;
                            while ((n = in.read(b)) != -1) digest.update(b, 0, n);
                        }
                        require(md5.equals(hex(digest.digest())), "Cached checksum mismatch");
                    }
                    candidate = openVerified(target, !stamped);
                    cached = true;
                } catch (Exception invalid) {
                    if (candidate != null) candidate.close();
                    candidate = null;
                }
            }
            if (!cached) {
                long partial = temp.isFile() && temp.length() <= size ? temp.length() : 0;
                require(folder.getUsableSpace() >= DISK_RESERVE &&
                        size - partial <= folder.getUsableSpace() - DISK_RESERVE, "Insufficient local storage for catalog");
                stream(fileId, token, temp, size, md5, progress);
                try (SQLiteDatabase checked = openVerified(temp, true)) {
                    scalar(checked, "SELECT COUNT(*) FROM songs WHERE playable=1", null);
                }
                // Metadata may have changed during download. Keep the previous local
                // catalog if Drive now reports a different revision or moved the file.
                JSONObject latest = verifySource(token, sub, root, dbId, fileId);
                require(size == Long.parseLong(latest.optString("size", "0")) &&
                        md5.equalsIgnoreCase(latest.optString("md5Checksum", "")),
                        "Cloud catalog changed during download; retry synchronization");
                // Atomic same-filesystem rename. Old revision is not removed here.
                Os.rename(temp.getAbsolutePath(), target.getAbsolutePath());
                candidate = openVerified(target, false);
            }
            long count = Long.parseLong(scalar(candidate, "SELECT COUNT(*) FROM songs WHERE playable=1", null));
            require(count > 0, "Catalog contains no playable songs");
            SQLiteDatabase previous = database;
            database = candidate;
            candidate = null;
            activeScope = owner;
            activeRevision = revision;
            activeFile = target;
            activeCount = count;
            if (previous != null) previous.close();
            return summary(cached);
        } finally {
            if (candidate != null) candidate.close();
        }
    }

    private static File stampFile(File file) {
        return new File(file.getParentFile(), file.getName() + ".verified");
    }

    private static String fileStamp(File file) {
        return file.getName() + ":" + file.length() + ":" + file.lastModified();
    }

    private static boolean verifiedStamp(File file) {
        try (InputStream in = new java.io.FileInputStream(stampFile(file))) {
            byte[] bytes = new byte[512];
            int n = in.read(bytes);
            return n > 0 && in.read() == -1 &&
                    fileStamp(file).equals(new String(bytes, 0, n, StandardCharsets.UTF_8));
        } catch (Exception ignored) { return false; }
    }

    private static void writeVerifiedStamp(File file) {
        File stamp = stampFile(file);
        File temp = new File(stamp.getParentFile(), stamp.getName() + ".tmp");
        try {
            try (FileOutputStream out = new FileOutputStream(temp)) {
                out.write(fileStamp(file).getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            }
            Os.rename(temp.getAbsolutePath(), stamp.getAbsolutePath());
        } catch (Exception ignored) { temp.delete(); }
    }

    // Only the last activated, validated snapshot is eligible for fast startup.
    // Recheck current Drive file access before exposing any old private data.
    synchronized JSONObject openCached(String token, String sub, String root,
                                      String dbId, String fileId) throws Exception {
        String owner = scope(sub, root);
        File folder = new File(directory, owner);
        File[] files = folder.listFiles();
        if (files == null) throw new IOException("No verified local catalog");
        File chosen = null;
        for (File f : files) {
            if (!f.getName().matches("[a-f0-9]{32}-[0-9]+[.]sqlite3") || !verifiedStamp(f)) continue;
            if (chosen == null || stampFile(f).lastModified() > stampFile(chosen).lastModified()) chosen = f;
        }
        if (chosen == null) throw new IOException("No verified local catalog");
        verifySource(token, sub, root, dbId, fileId);
        SQLiteDatabase db = openVerified(chosen, false);
        try {
            long count = Long.parseLong(scalar(db, "SELECT COUNT(*) FROM songs WHERE playable=1", null));
            require(count > 0, "Catalog contains no playable songs");
            database = db;
            activeScope = owner;
            activeFile = chosen;
            activeRevision = chosen.getName().substring(0, chosen.getName().length() - 8);
            activeCount = count;
            warmCache = true;
            return summary(true);
        } finally { if (database != db) db.close(); }
    }

    private JSONObject summary(boolean cached) throws Exception {
        JSONObject result = new JSONObject();
        result.put("revision", activeRevision);
        result.put("count", activeCount);
        result.put("fromDisk", cached);
        JSONObject sample = firstSong("1=1", new String[0]);
        require(sample != null, "Catalog has no readable song payload");
        result.put("sample", sample);
        return result;
    }

    private void requireScope(String sub, String root, String revision) throws Exception {
        require(database != null && database.isOpen() && scope(sub, root).equals(activeScope) &&
                activeRevision.equals(revision), "Catalog session changed");
    }

    private static final java.util.regex.Pattern INVISIBLE = java.util.regex.Pattern.compile("[\\u200B\\u200C\\u200D\\uFEFF]");
    private static final java.util.regex.Pattern SPACES = java.util.regex.Pattern.compile("[\\s\\p{Z}]+");
    private static String normalize(String value) {
        String text = Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
        return SPACES.matcher(INVISIBLE.matcher(text).replaceAll("")).replaceAll(" ").trim();
    }

    // Shared tolerant alias: ignore Thai tone marks and common separators,
    // but preserve vowels and the original display metadata.
    private static final int[] SEARCH_IGNORED = {32,3656,3657,3658,3659,46,44,95,45,8211,8212,40,41,91,93,123,125,39,8217};
    private static String compact(String value) {
        StringBuilder result = new StringBuilder(value.length());
        for(int i=0;i<value.length();i++){
            char ch=value.charAt(i);boolean ignore=false;
            for(int excluded:SEARCH_IGNORED)if(ch==excluded){ignore=true;break;}
            if(!ignore)result.append(ch);
        }
        return result.toString();
    }
    private static String[] searchWords(String term) {
        ArrayList<String> words = new ArrayList<>();
        for (String word : term.split(" ")) {
            String folded = compact(word);
            if (!folded.isEmpty()) words.add(folded);
        }
        if (words.isEmpty()) words.add(term);
        return words.toArray(new String[0]);
    }
    private static String orderedPattern(String term) {
        StringBuilder pattern = new StringBuilder("%");
        for (String word : searchWords(term))
            pattern.append(word.replace("!", "!!").replace("%", "!%").replace("_", "!_")).append("%");
        return pattern.toString();
    }
    private static String searchOrder(String code, String title, String artist) {
        return "CASE WHEN " + code + "=? THEN 0 WHEN " + title + "=? THEN 10 " +
                "WHEN instr(" + title + ",?)=1 THEN 20 WHEN instr(" + code + ",?)=1 THEN 30 " +
                "WHEN " + artist + "=? THEN 40 WHEN instr(" + artist + ",?)=1 THEN 50 " +
                "WHEN instr(" + title + ",?)>0 THEN 60 WHEN instr(" + artist + ",?)>0 THEN 70 " +
                "WHEN instr(" + code + ",?)>0 THEN 80 WHEN folded_title LIKE ? ESCAPE '!' THEN 90 ELSE 100 END";
    }
    private static void appendSearchOrderArgs(ArrayList<String> args, String term) {
        for (int i=0;i<9;i++) args.add(term);
        args.add(orderedPattern(term));
    }

    /** Bound query arguments, deterministic order, at most five payloads per request. */
    synchronized JSONObject search(String sub, String root, String revision, String raw, long offset) throws Exception {
        requireScope(sub, root, revision);
        require(raw != null && raw.length() <= 256 && offset >= 0, "Invalid catalog query");
        String term = normalize(raw);
        JSONObject result = new JSONObject();
        JSONArray songs = new JSONArray();
        if (term.isEmpty()) return result.put("total", 0).put("songs", songs);
        JSONObject indexed = indexedSearch(term, offset);
        if (indexed != null) return indexed;
        // SQLite on older TVs can reject deeply nested replace() expressions.
        // Read only metadata, never every payload. Scan with a fixed-size
        // rank histogram and retain at most five song IDs, even for one letter.
        return scanSearch(term, offset);
    }

    private static int metadataRank(String code, String title, String artist, String term, String[] words) {
        String foldedTitle = compact(title);
        String combined = code + " " + title + " " + artist + " "
                + compact(code) + " " + foldedTitle + " " + compact(artist);
        for (String word : words) if (!combined.contains(word)) return -1;
        if (code.equals(term)) return 0;
        if (title.equals(term)) return 1;
        if (title.startsWith(term)) return 2;
        if (code.startsWith(term)) return 3;
        if (artist.equals(term)) return 4;
        if (artist.startsWith(term)) return 5;
        if (title.contains(term)) return 6;
        if (artist.contains(term)) return 7;
        if (code.contains(term)) return 8;
        int at=0;
        for (String word : words) {
            int pos=foldedTitle.indexOf(word,at);
            if(pos<0)return 10;
            at=pos+word.length();
        }
        return 9;
    }

    private JSONObject scanSearch(String term, long offset) throws Exception {
        String[] words=searchWords(term);
        String sql="SELECT id,code,title,artist FROM songs WHERE playable=1 ORDER BY ordinal,id";
        long[] counts=new long[11], bases=new long[11], seen=new long[11];
        long total=0;
        try (Cursor cursor=database.rawQuery(sql,null)) {
            while(cursor.moveToNext()){
                int rank=metadataRank(normalize(cursor.getString(1)),normalize(cursor.getString(2)),normalize(cursor.getString(3)),term,words);
                if(rank>=0){counts[rank]++;total++;}
            }
        }
        JSONArray songs=new JSONArray();
        if(offset>=total)return new JSONObject().put("total",total).put("songs",songs);
        long base=0;
        for(int rank=0;rank<counts.length;rank++){bases[rank]=base;base+=counts[rank];}
        long[] ids=new long[PAGE_SIZE]; boolean[] present=new boolean[PAGE_SIZE];int filled=0;
        try (Cursor cursor=database.rawQuery(sql,null)) {
            while(filled<PAGE_SIZE&&cursor.moveToNext()){
                int rank=metadataRank(normalize(cursor.getString(1)),normalize(cursor.getString(2)),normalize(cursor.getString(3)),term,words);
                if(rank<0)continue;
                long position=bases[rank]+seen[rank]++;
                if(position>=offset&&position-offset<PAGE_SIZE){
                    int slot=(int)(position-offset);ids[slot]=cursor.getLong(0);present[slot]=true;filled++;
                }
            }
        }
        for(int k=0;k<PAGE_SIZE;k++)if(present[k]){
            JSONObject song=firstSong("id=?",new String[]{Long.toString(ids[k])});
            require(song!=null,"Catalog song missing");songs.put(song);
        }
        return new JSONObject().put("total",total).put("songs",songs);
    }

    // FTS4 uses ASCII-encoded Unicode trigrams, avoiding reliance on the device's
    // FTS5/trigram support or Thai word segmentation. The shared DB stays read-only.
    private static String grams(String text) {
        int[] cps = new int[text.codePointCount(0, text.length())];
        for (int at = 0, i = 0; at < text.length(); i++) {
            cps[i] = text.codePointAt(at); at += Character.charCount(cps[i]);
        }
        java.util.LinkedHashSet<String> tokens = new java.util.LinkedHashSet<>();
        for (int i = 0; i + 2 < cps.length; i++)
            tokens.add("g" + Integer.toHexString(cps[i]) + "x" +
                    Integer.toHexString(cps[i+1]) + "x" + Integer.toHexString(cps[i+2]));
        return android.text.TextUtils.join(" ", tokens);
    }

    private static String matchExpression(String term) {
        java.util.LinkedHashSet<String> tokens = new java.util.LinkedHashSet<>();
        for (String word : searchWords(term)) {
            String encoded = grams(word);
            if (!encoded.isEmpty()) java.util.Collections.addAll(tokens, encoded.split(" "));
        }
        return android.text.TextUtils.join(" AND ", tokens);
    }

    private File indexFile(File source) {
        return new File(source.getParentFile(), source.getName() + INDEX_SUFFIX);
    }

    // Called after activation; fallback remains immediately available while indexing.
    synchronized void startSearchIndex() {
        if (activeFile == null || indexBuilder != null || searchIndex != null) return;
        final File source = activeFile;
        final File target = indexFile(source);
        if (target.isFile()) {
            try {
                searchIndex = SQLiteDatabase.openDatabase(target.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                require(fileStamp(source).equals(scalar(searchIndex, "SELECT stamp FROM source_stamp", null)), "Stale search index");
                require(Long.toString(activeCount).equals(scalar(searchIndex, "SELECT COUNT(*) FROM meta", null)), "Incomplete search index");
                return;
            } catch (Exception ignored) {
                if (searchIndex != null) searchIndex.close();
                searchIndex = null;
                target.delete();
            }
        }
        Thread worker = new Thread(() -> buildSearchIndex(source, target), "xstage-catalog-index");
        worker.setPriority(Thread.MIN_PRIORITY);
        indexBuilder = worker;
        worker.start();
    }

    private void buildSearchIndex(File source, File target) {
        File temp = new File(target.getParentFile(), target.getName() + "." + java.util.UUID.randomUUID() + ".tmp");
        SQLiteDatabase out = null;
        try {
            temp.delete();
            if (source.getParentFile().getUsableSpace() < DISK_RESERVE + source.length()) return;
            try (SQLiteDatabase input = openVerified(source, false)) {
                out = SQLiteDatabase.openOrCreateDatabase(temp, null);
                out.execSQL("CREATE TABLE source_stamp(stamp TEXT NOT NULL)");
                out.execSQL("CREATE TABLE meta (rowid INTEGER PRIMARY KEY, songid TEXT NOT NULL, code TEXT, title TEXT, artist TEXT, ordinal INTEGER, id INTEGER, combined TEXT, folded_title TEXT)");
                out.execSQL("CREATE VIRTUAL TABLE gram USING fts4(tokens)");
                out.beginTransaction();
                try (Cursor c = input.rawQuery("SELECT web_song_id,lower(code),lower(title),lower(artist),ordinal,id FROM songs WHERE playable=1", null)) {
                    try (android.database.sqlite.SQLiteStatement m = out.compileStatement("INSERT INTO meta(songid,code,title,artist,ordinal,id,combined,folded_title) VALUES(?,?,?,?,?,?,?,?)");
                         android.database.sqlite.SQLiteStatement g = out.compileStatement("INSERT INTO gram(docid,tokens) VALUES(?,?)")) {
                        while (c.moveToNext()) {
                            if (Thread.currentThread().isInterrupted()) throw new IOException("Index cancelled");
                            // Normalize stored metadata exactly like the search term.
                            String code = normalize(c.getString(1)), title = normalize(c.getString(2)), artist = normalize(c.getString(3));
                            String combined = code + " " + title + " " + artist + " "
                                    + compact(code) + " " + compact(title) + " " + compact(artist);
                            m.clearBindings(); m.bindString(1,c.getString(0));
                            if(code!=null)m.bindString(2,code); if(title!=null)m.bindString(3,title); if(artist!=null)m.bindString(4,artist);
                            if(!c.isNull(4))m.bindLong(5,c.getLong(4)); if(!c.isNull(5))m.bindLong(6,c.getLong(5));
                            m.bindString(7,combined);m.bindString(8,compact(title));
                            long row = m.executeInsert();
                            g.clearBindings(); g.bindLong(1,row); g.bindString(2,grams(combined)); g.executeInsert();
                        }
                    }
                    out.execSQL("INSERT INTO source_stamp VALUES(?)", new Object[]{fileStamp(source)});
                    out.setTransactionSuccessful();
                } finally { out.endTransaction(); }
                out.close(); out = null;
            }
            synchronized (this) {
                if (Thread.currentThread().isInterrupted() || !source.equals(activeFile)) return;
                Os.rename(temp.getAbsolutePath(), target.getAbsolutePath());
                searchIndex = SQLiteDatabase.openDatabase(target.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
                countedTerm = "";
            }
        } catch (Exception ignored) {
            // Unsupported FTS, low storage, or an interrupted index never blocks search.
        } finally {
            if (out != null) out.close();
            temp.delete();
            synchronized (this) { if (indexBuilder == Thread.currentThread()) indexBuilder = null; }
        }
    }

    private JSONObject indexedSearch(String term, long offset) throws Exception {
        if (searchIndex == null) return null;
        String match = matchExpression(term);
        // Short queries use the normalized metadata table without FTS.
        try {
            ArrayList<String> args = new ArrayList<>();
            String from = "meta";
            String where = "1=1";
            if (!match.isEmpty()) {
                args.add(match);
                from = "gram JOIN meta ON meta.rowid=gram.docid";
                where = "gram MATCH ?";
            }
            for (String word : searchWords(term)) { where += " AND instr(combined,?)>0"; args.add(word); }
            long total;
            if (term.equals(countedTerm)) total = countedTotal;
            else {
                total = Long.parseLong(scalar(searchIndex, "SELECT COUNT(*) FROM " + from + " WHERE " + where, args.toArray(new String[0])));
                // If the acceleration index reports no rows, check the exact
                // normalized metadata before reporting no match.
                if(total==0&&!match.isEmpty()){
                    from="meta";where="1=1";args.clear();
                    for(String word:searchWords(term)){where+=" AND instr(combined,?)>0";args.add(word);}
                    total=Long.parseLong(scalar(searchIndex,"SELECT COUNT(*) FROM "+from+" WHERE "+where,args.toArray(new String[0])));
                }
                // When using exact metadata rather than the FTS acceleration
                // index, recount on the next page to preserve the same query.
                countedTerm = from.equals("meta")&&!match.isEmpty() ? "" : term;
                countedTotal = total;
            }
            String order = searchOrder("code", "title", "artist");
            appendSearchOrderArgs(args, term);
            args.add(Long.toString(offset));
            JSONArray songs = new JSONArray();
            try (Cursor c = searchIndex.rawQuery("SELECT songid FROM " + from + " WHERE " + where + " ORDER BY " + order + ",ordinal,id LIMIT " + PAGE_SIZE + " OFFSET ?", args.toArray(new String[0]))) {
                while (c.moveToNext()) {
                    JSONObject song = firstSong("web_song_id=?",new String[]{c.getString(0)});
                    require(song != null, "Indexed song missing");
                    songs.put(song);
                }
            }
            return new JSONObject().put("total",total).put("songs",songs);
        } catch (Exception ignored) {
            searchIndex.close(); searchIndex = null; countedTerm = "";
            return null;
        }
    }

    synchronized JSONObject lookup(String sub, String root, String revision, String id,
                                   String code, String title, String artist) throws Exception {
        requireScope(sub, root, revision);
        if (id != null && !id.isEmpty()) {
            JSONObject hit = firstSong("web_song_id=?", new String[]{id});
            if (hit != null) return hit;
        }
        if (code != null && !code.isEmpty()) {
            JSONObject hit = firstSong("code=? COLLATE NOCASE", new String[]{code});
            if (hit != null) return hit;
        }
        if (title != null && !title.isEmpty()) {
            if (artist != null && !artist.isEmpty())
                return firstSong("title=? COLLATE NOCASE AND artist=? COLLATE NOCASE", new String[]{title, artist});
            return firstSong("title=? COLLATE NOCASE", new String[]{title});
        }
        return null;
    }

    private JSONObject firstSong(String condition, String[] args) throws Exception {
        try (Cursor c = database.rawQuery("SELECT web_song_id,payload FROM songs WHERE playable=1 AND (" +
                condition + ") ORDER BY ordinal,id LIMIT 1", args)) {
            if (!c.moveToFirst()) return null;
            JSONObject song = new JSONObject(c.getString(1));
            require(c.getString(0).equals(song.optString("webSongId")), "Catalog song identity mismatch");
            return song;
        }
    }

    synchronized JSONObject randomSong(String sub, String root, String revision) throws Exception {
        requireScope(sub, root, revision);
        if (activeCount == 0) return null;
        long offset = (long) (Math.random() * activeCount);
        try (Cursor c = database.rawQuery("SELECT web_song_id,payload FROM songs WHERE playable=1 ORDER BY ordinal,id LIMIT 1 OFFSET ?",
                new String[]{Long.toString(offset)})) {
            if (!c.moveToFirst()) return null;
            JSONObject song = new JSONObject(c.getString(1));
            require(c.getString(0).equals(song.optString("webSongId")), "Catalog song identity mismatch");
            return song;
        }
    }

    synchronized void cleanupObsolete() {
        if (activeFile == null) return;
        writeVerifiedStamp(activeFile);
        if (warmCache) return; // Preserve a partially downloaded newer revision.
        File[] files = activeFile.getParentFile().listFiles();
        if (files != null) for (File item : files) {
            if (!item.equals(activeFile) && item.isFile() &&
                    (item.getName().endsWith(".sqlite3") || item.getName().endsWith(".part") ||
                     (item.getName().endsWith(".verified") && !item.equals(stampFile(activeFile))) ||
                     (item.getName().matches(".*[.]search-v[0-9]+[.]db") && !item.equals(indexFile(activeFile))))) item.delete();
        }
    }

    @Override public synchronized void close() {
        if (indexBuilder != null) indexBuilder.interrupt();
        if (searchIndex != null) searchIndex.close();
        searchIndex = null;
        countedTerm = "";
        if (database != null) database.close();
        database = null;
        activeScope = "";
        activeRevision = "";
        activeCount = 0;
        activeFile = null;
    }
}
