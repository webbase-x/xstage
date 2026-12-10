package app.airshow.tv.discovery

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import android.util.Log

data class MdnsService(val name: String, val type: String, val port: Int, val txt: Map<String, String>)

/**
 * NsdManager registration is asynchronous. A transient failure previously only
 * logged a warning and left iPhones unable to discover this device until restart.
 * Retry transient failures with bounded backoff; never retry a live service.
 * release() cancels pending retries and unregisters all active listeners.
 */
class NsdServiceManager(private val ctx: Context) {
    private val manager = ctx.getSystemService(Context.NSD_SERVICE) as NsdManager
    private val handler = Handler(Looper.getMainLooper())
    private val stateLock = Any()
    private var multicastRetryPending = false
    private var multicastLock: WifiManager.MulticastLock? = null
    private val requested = mutableSetOf<MdnsService>()
    private val listeners = mutableSetOf<NsdManager.RegistrationListener>()
    @Volatile private var released = false

    fun acquireMulticastLock() = acquireMulticastLock(0)

    private fun acquireMulticastLock(attempt: Int) {
        synchronized(stateLock) {
            if (released || multicastRetryPending) return
            try {
                if (multicastLock?.isHeld == true) return
                val wifi = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                    ?: throw IllegalStateException("Wi-Fi service unavailable")
                val lock = multicastLock ?: wifi.createMulticastLock("xstage_mirror_mdns").apply {
                    setReferenceCounted(false)
                }.also { multicastLock = it }
                lock.acquire()
            } catch (e: RuntimeException) {
                Log.w(TAG, "Unable to acquire multicast lock", e)
                if (attempt < RETRY_DELAYS_MS.size && e !is SecurityException) {
                    multicastRetryPending = handler.postDelayed({
                        synchronized(stateLock) {
                            multicastRetryPending = false
                            acquireMulticastLock(attempt + 1)
                        }
                    }, RETRY_DELAYS_MS[attempt])
                    if (!multicastRetryPending) Log.w(TAG, "Multicast retry rejected by handler")
                }
            }
        }
    }

    fun register(services: List<MdnsService>) {
        synchronized(stateLock) {
            if (released) return
            services.forEach { service ->
                val snapshot = service.copy(txt = service.txt.toMap())
                if (requested.add(snapshot)) registerAttempt(snapshot, 0)
            }
        }
    }

    private fun registerAttempt(service: MdnsService, attempt: Int) {
        if (released) return
        val info = try {
            NsdServiceInfo().apply {
                serviceName = service.name
                serviceType = service.type
                port = service.port
                service.txt.forEach { (k, v) -> setAttribute(k, v) }
            }
        } catch (e: RuntimeException) {
            synchronized(stateLock) { requested.remove(service) }
            Log.w(TAG, "Invalid mDNS service metadata", e)
            return
        }
        val listener = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(actual: NsdServiceInfo) {
                if (released) {
                    try { manager.unregisterService(this) } catch (e: RuntimeException) { Log.w(TAG, "Late registration cleanup failed", e) }
                    return
                }
                Log.i(TAG, "${service.type} ready as '${actual.serviceName}' (attempt ${attempt + 1})")
                if (actual.serviceName != service.name) {
                    Log.w(TAG, "Android renamed colliding service '${service.name}' -> '${actual.serviceName}'")
                }
            }
            override fun onRegistrationFailed(info: NsdServiceInfo, code: Int) {
                val wasPending = synchronized(stateLock) { listeners.remove(this) }
                if (!wasPending || released) return
                Log.w(TAG, "${service.type} registration failed: $code")
                scheduleRetry(service, attempt)
            }
            override fun onServiceUnregistered(info: NsdServiceInfo) {
                synchronized(stateLock) { listeners.remove(this) }
                Log.i(TAG, "${service.type} unregistered")
            }
            override fun onUnregistrationFailed(info: NsdServiceInfo, code: Int) {
                synchronized(stateLock) { listeners.remove(this) }
                Log.w(TAG, "${service.type} unregister failed: $code")
            }
        }
        synchronized(stateLock) {
            if (released) return
            listeners.add(listener)
            try {
                manager.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
            } catch (e: RuntimeException) {
                listeners.remove(listener)
                Log.w(TAG, "${service.type} registerService threw", e)
                if (e is SecurityException) requested.remove(service)
                else scheduleRetry(service, attempt)
            }
        }
    }

    private fun scheduleRetry(service: MdnsService, attempt: Int) {
        synchronized(stateLock) {
            if (released) return
            if (attempt >= RETRY_DELAYS_MS.size) {
                requested.remove(service)
                Log.w(TAG, "${service.type} registration retry limit reached")
                return
            }
            val next = attempt + 1
            if (!handler.postDelayed({
                if (!released) registerAttempt(service, next)
            }, RETRY_DELAYS_MS[attempt])) {
                requested.remove(service)
                Log.w(TAG, "${service.type} retry rejected by handler")
            }
        }
    }

    fun release() {
        val existing: List<NsdManager.RegistrationListener>
        val lock: WifiManager.MulticastLock?
        synchronized(stateLock) {
            if (released) return
            released = true
            multicastRetryPending = false
            existing = listeners.toList()
            listeners.clear()
            requested.clear()
            lock = multicastLock
            multicastLock = null
        }
        handler.removeCallbacksAndMessages(null)
        existing.forEach { listener ->
            try { manager.unregisterService(listener) } catch (e: RuntimeException) { Log.w(TAG, "Unable to unregister mDNS service during teardown", e) }
        }
        try {
            if (lock?.isHeld == true) lock.release()
        } catch (e: RuntimeException) {
            Log.w(TAG, "Unable to release multicast lock", e)
        }
    }

    private companion object {
        const val TAG = "XStageMirrorDiscovery"
        val RETRY_DELAYS_MS = longArrayOf(700L, 1_800L, 4_000L, 8_000L, 30_000L)
    }
}
