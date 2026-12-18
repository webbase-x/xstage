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
    private var cleanupRetryPending = false
    private var cleanupAttempt = 0
    private var multicastLock: WifiManager.MulticastLock? = null
    private val requested = mutableSetOf<MdnsService>()
    private val listeners = mutableSetOf<NsdManager.RegistrationListener>()
    private val unregistering = mutableSetOf<NsdManager.RegistrationListener>()
    private val registrationWatchdogs = mutableMapOf<NsdManager.RegistrationListener, Runnable>()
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
                if (e !is SecurityException) {
                    multicastRetryPending = handler.postDelayed({
                        synchronized(stateLock) {
                            multicastRetryPending = false
                            acquireMulticastLock((attempt + 1).coerceAtMost(RETRY_DELAYS_MS.lastIndex))
                        }
                    }, RETRY_DELAYS_MS[attempt.coerceAtMost(RETRY_DELAYS_MS.lastIndex)])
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
                synchronized(stateLock) {
                    registrationWatchdogs.remove(this)?.let { handler.removeCallbacks(it) }
                    if (released) {
                        if (listeners.contains(this)) unregisterAttempt(this)
                        return
                    }
                }
                Log.i(TAG, "${service.type} ready as '${actual.serviceName}' (attempt ${attempt + 1})")
                if (actual.serviceName != service.name) {
                    Log.w(TAG, "Android renamed colliding service '${service.name}' -> '${actual.serviceName}'")
                }
            }
            override fun onRegistrationFailed(info: NsdServiceInfo, code: Int) {
                val wasPending = synchronized(stateLock) {
                    registrationWatchdogs.remove(this)?.let { handler.removeCallbacks(it) }
                    unregistering.remove(this)
                    listeners.remove(this)
                }
                if (!wasPending || released) return
                Log.w(TAG, "${service.type} registration failed: $code")
                scheduleRetry(service, attempt)
            }
            override fun onServiceUnregistered(info: NsdServiceInfo) {
                synchronized(stateLock) {
                    unregistering.remove(this)
                    listeners.remove(this)
                }
                Log.i(TAG, "${service.type} unregistered")
            }
            override fun onUnregistrationFailed(info: NsdServiceInfo, code: Int) {
                synchronized(stateLock) {
                    unregistering.remove(this)
                    // Retain the listener so a subsequent release can retry cleanup.
                }
                Log.w(TAG, "${service.type} unregister failed: $code")
                synchronized(stateLock) { scheduleCleanupRetry() }
            }
        }
        synchronized(stateLock) {
            if (released) return
            listeners.add(listener)
            try {
                val watchdog = Runnable {
                    synchronized(stateLock) {
                        if (registrationWatchdogs.remove(listener) != null && !released) {
                            Log.w(TAG, "${service.type} registration callback timed out; retaining listener ownership")
                        }
                    }
                }
                registrationWatchdogs[listener] = watchdog
                if (!handler.postDelayed(watchdog, 15_000L)) registrationWatchdogs.remove(listener)
                manager.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
            } catch (e: RuntimeException) {
                registrationWatchdogs.remove(listener)?.let { handler.removeCallbacks(it) }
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
            val next = (attempt + 1).coerceAtMost(RETRY_DELAYS_MS.lastIndex)
            if (!handler.postDelayed({
                if (!released) registerAttempt(service, next)
            }, RETRY_DELAYS_MS[attempt.coerceAtMost(RETRY_DELAYS_MS.lastIndex)])) {
                requested.remove(service)
                Log.w(TAG, "${service.type} retry rejected by handler")
            }
        }
    }

    // Called under stateLock. Keep ownership until Android confirms cleanup.
    private fun unregisterAttempt(listener: NsdManager.RegistrationListener) {
        if (!listeners.contains(listener) || !unregistering.add(listener)) return
        try {
            manager.unregisterService(listener)
        } catch (e: RuntimeException) {
            unregistering.remove(listener)
            Log.w(TAG, "Unable to unregister mDNS service during teardown", e)
            scheduleCleanupRetry()
        }
    }

    // Retry explicit failures only; an outstanding Android callback retains ownership.
    // Do not issue overlapping unregister requests when a callback is delayed.
    private fun scheduleCleanupRetry() {
        if (!released || cleanupRetryPending || cleanupAttempt >= RETRY_DELAYS_MS.size) return
        val delay = RETRY_DELAYS_MS[cleanupAttempt++]
        cleanupRetryPending = handler.postDelayed({
            synchronized(stateLock) {
                cleanupRetryPending = false
                release()
            }
        }, delay)
        if (!cleanupRetryPending) Log.w(TAG, "Cleanup retry rejected by handler")
    }

    fun release() {
        synchronized(stateLock) {
            if (!released) {
                released = true
                multicastRetryPending = false
                requested.clear()
                registrationWatchdogs.clear()
                handler.removeCallbacksAndMessages(null)
            }
            listeners.toList().forEach { unregisterAttempt(it) }
            try {
                if (multicastLock?.isHeld == true) multicastLock?.release()
                multicastLock = null
            } catch (e: RuntimeException) {
                // Preserve the reference for a later release() attempt.
                Log.w(TAG, "Unable to release multicast lock", e)
                scheduleCleanupRetry()
            }
        }
    }

    private companion object {
        const val TAG = "XStageMirrorDiscovery"
        val RETRY_DELAYS_MS = longArrayOf(700L, 1_800L, 4_000L, 8_000L, 30_000L)
    }
}
