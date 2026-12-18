#!/usr/bin/env python3
"""Install a receiver-owned idle exit timer in the pinned Android TV source."""
from pathlib import Path
import sys

package = Path(sys.argv[1]).resolve() / "app/src/main/kotlin/app/airshow/tv"


def replace_once(relative: str, before: str, after: str):
    path = package / relative
    text = path.read_text(encoding="utf-8")
    if text.count(before) != 1:
        raise RuntimeError(f"{path}: expected one idle-exit anchor: {before[:80]!r}")
    path.write_text(text.replace(before, after), encoding="utf-8")


# Use the existing validated, persistent settings API. No receiver restart
# is needed when the duration changes.
replace_once("Prefs.kt",
    '    val RUN_IN_BACKGROUND = bool("run_in_background", true)',
    '''    val RUN_IN_BACKGROUND = bool("run_in_background", true)
    val IDLE_EXIT_MINUTES = str("idle_exit_minutes", "10") {
        it in setOf("5", "10", "15", "30", "60")
    }''')

service = "service/AirPlayService.kt"
replace_once(service, "import kotlinx.coroutines.flow.asStateFlow",
    """import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.update""")
replace_once(service, "    val connectionCount = _connectionCount.asStateFlow()",
    """    val connectionCount = _connectionCount.asStateFlow()

    // Native callbacks can change the count faster than StateFlow collectors
    // run. A revision also records brief connect/disconnect transitions.
    private val _idleStateLock = Any()
    private val _idleConnectionRevision = MutableStateFlow(0L)
    private val _idleExitRequested = MutableStateFlow(false)
    val idleExitRequested = _idleExitRequested.asStateFlow()""")
replace_once(service, "    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {",
    """    // Owned by the Service rather than Compose or an Activity: this also
    // covers an idle receiver launched at boot or left in the background.
    private fun _watchIdleExit() {
        lifecycleScope.launch {
            combine(
                prefs.observe { this[Prefs.IDLE_EXIT_MINUTES] },
                connectionCount,
                videoPlaybackActive,
                _idleConnectionRevision
            ) { minutes, connections, video, revision ->
                Triple(minutes, connections > 0 || video, revision)
            }.collectLatest { (minutes, active, revision) ->
                if (active || _idleExitRequested.value) return@collectLatest
                val timeoutMs = minutes.toLong() * 60_000L
                while (true) {
                    delay(timeoutMs)
                    // A pending AirPlay Video request may not yet have a
                    // player. Give it a new interval instead of interrupting it.
                    if (_lastVideoPollAt != 0L && videoSessionPending()) continue

                    // Reserve expiry atomically with native connection-count
                    // updates. Never hold this lock during nativeStop: native
                    // teardown may synchronously call onConnectionDestroy.
                    synchronized(_idleStateLock) {
                        if (_idleExitRequested.value ||
                            _idleConnectionRevision.value != revision ||
                            connectionCount.value > 0 || videoPlaybackActive.value ||
                            prefs[Prefs.IDLE_EXIT_MINUTES] != minutes
                        ) return@collectLatest
                        _idleExitRequested.value = true
                    }
                    log("Idle timeout ($minutes min): stopping receiver")
                    stopServer()
                    return@collectLatest
                }
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {""")
replace_once(service,
    """                .collect { _restartServer() }
        }
    }""",
    """                .collect { _restartServer() }
        }
        _watchIdleExit()
    }""")
replace_once(service,
    "    private fun _startServer(ensureServiceStarted: Boolean) {",
    """    private fun _startServer(ensureServiceStarted: Boolean) {
        // A pending permission result or restart must not resurrect the
        // receiver while its Activity is being closed after idle expiry.
        if (_idleExitRequested.value) return""")
replace_once(service,
    """        val firstConnection = _connectionCount.value == 0
        if (firstConnection) {
            connectionStartedAtMs = SystemClock.elapsedRealtime()
            firstFrameSeen = false
            firstVideoSizeSeen = false
        }
        _connectionCount.value++""",
    """        val firstConnection = synchronized(_idleStateLock) {
            val first = _connectionCount.value == 0
            if (first) {
                connectionStartedAtMs = SystemClock.elapsedRealtime()
                firstFrameSeen = false
                firstVideoSizeSeen = false
            }
            _connectionCount.value++
            _idleConnectionRevision.update { it + 1 }
            first
        }""")
replace_once(service,
    "        if (firstConnection && shouldLaunchOnConnect()) launchMainActivity()",
    "        if (!_idleExitRequested.value && firstConnection && shouldLaunchOnConnect()) launchMainActivity()")
replace_once(service,
    "        _connectionCount.value = (_connectionCount.value - 1).coerceAtLeast(0)",
    """        synchronized(_idleStateLock) {
            _connectionCount.value = (_connectionCount.value - 1).coerceAtLeast(0)
            _idleConnectionRevision.update { it + 1 }
        }""")

activity = "MainActivity.kt"
replace_once(activity, "import kotlinx.coroutines.delay",
    "import kotlinx.coroutines.Job\nimport kotlinx.coroutines.delay")
replace_once(activity, "    private var service: AirPlayService? = null",
    """    private var service: AirPlayService? = null
    private var idleExitJob: Job? = null""")
replace_once(activity, "            viewModel.bindService(svc)",
    """            viewModel.bindService(svc)
            idleExitJob?.cancel()
            if (svc.idleExitRequested.value) {
                finishAndRemoveTask()
                return
            }
            // Do not restrict this collector to STARTED: a background Activity
            // must also finish on timeout. lifecycleScope cancels it on destroy.
            idleExitJob = lifecycleScope.launch {
                svc.idleExitRequested.collect { requested ->
                    if (requested && !isFinishing) finishAndRemoveTask()
                }
            }""")
replace_once(activity, "        override fun onServiceDisconnected(name: ComponentName?) {",
    """        override fun onServiceDisconnected(name: ComponentName?) {
            idleExitJob?.cancel()
            idleExitJob = null""")

settings = "ui/SettingsScreen.kt"
replace_once(settings,
    "    val runInBackground by viewModel.pref(Prefs.RUN_IN_BACKGROUND).collectAsState()",
    """    val runInBackground by viewModel.pref(Prefs.RUN_IN_BACKGROUND).collectAsState()
    val idleExitMinutes by viewModel.pref(Prefs.IDLE_EXIT_MINUTES).collectAsState()""")
replace_once(settings, "        SectionHeader(stringResource(R.string.section_connection))",
    """        SettingChips(
            title = "ปิดแอปอัตโนมัติเมื่อไม่มีการเชื่อมต่อ",
            description = "เริ่มนับใหม่เมื่ออุปกรณ์ตัดการเชื่อมต่อหรือเปลี่ยนเวลา",
            value = idleExitMinutes,
            options = listOf("5", "10", "15", "30", "60").map { it to "$it นาที" },
            onValueChange = { viewModel.set(Prefs.IDLE_EXIT_MINUTES, it) }
        )

        SectionHeader(stringResource(R.string.section_connection))""")
