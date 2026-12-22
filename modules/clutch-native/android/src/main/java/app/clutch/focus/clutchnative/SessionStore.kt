package app.clutch.focus.clutchnative

import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

/**
 * The running session and the finished-but-unsaved queue, kept in
 * SharedPreferences so they survive the app and the service being killed.
 *
 * Timing uses SystemClock.elapsedRealtime(), so changing the wall clock can't
 * create XP. A reboot is detected with the boot count; then the session is
 * `interrupted` with the time of the last saved heartbeat.
 */
class SessionStore(context: Context) {
  private val appContext = context.applicationContext
  private val prefs: SharedPreferences =
    appContext.getSharedPreferences("clutch_session", Context.MODE_PRIVATE)

  data class Active(
    val id: String,
    val dragonId: String,
    val plannedMinutes: Int,
    val startedAt: Long,
    val startElapsed: Long,
    val bootCount: Int,
    val heartbeatElapsedMs: Long,
    /** elapsedRealtime() when the current pause began, or null. */
    val pausedAtElapsed: Long?,
    /** Pauses already over, in ms. */
    val pausedTotalMs: Long,
    /** All pauses of one session together, in ms. */
    val pauseLimitMs: Long,
    val blockedPackages: List<String>,
    val blockTitle: String,
    val blockBody: String,
    val blockButton: String,
    val spriteUri: String?,
    val runningTitle: String,
    val runningBody: String,
    val pausedTitle: String,
    val pausedBody: String,
    val resumeTitle: String,
    val resumeBody: String,
    val finishTitle: String,
    val finishBody: String,
  ) {
    val plannedMs: Long get() = plannedMinutes * 60_000L

    fun toJson(): JSONObject = JSONObject().apply {
      put("id", id); put("dragonId", dragonId); put("plannedMinutes", plannedMinutes)
      put("startedAt", startedAt); put("startElapsed", startElapsed); put("bootCount", bootCount)
      put("heartbeatElapsedMs", heartbeatElapsedMs)
      put("pausedAtElapsed", pausedAtElapsed ?: JSONObject.NULL)
      put("pausedTotalMs", pausedTotalMs); put("pauseLimitMs", pauseLimitMs)
      put("blockedPackages", JSONArray(blockedPackages))
      put("blockTitle", blockTitle); put("blockBody", blockBody); put("blockButton", blockButton)
      put("spriteUri", spriteUri ?: JSONObject.NULL)
      put("runningTitle", runningTitle); put("runningBody", runningBody)
      put("pausedTitle", pausedTitle); put("pausedBody", pausedBody)
      put("resumeTitle", resumeTitle); put("resumeBody", resumeBody)
      put("finishTitle", finishTitle); put("finishBody", finishBody)
    }

    companion object {
      fun fromJson(o: JSONObject): Active {
        val pkgs = o.optJSONArray("blockedPackages") ?: JSONArray()
        return Active(
          id = o.getString("id"),
          dragonId = o.getString("dragonId"),
          plannedMinutes = o.getInt("plannedMinutes"),
          startedAt = o.getLong("startedAt"),
          startElapsed = o.getLong("startElapsed"),
          bootCount = o.getInt("bootCount"),
          heartbeatElapsedMs = o.optLong("heartbeatElapsedMs", 0L),
          pausedAtElapsed = if (o.isNull("pausedAtElapsed")) null else o.getLong("pausedAtElapsed"),
          pausedTotalMs = o.optLong("pausedTotalMs", 0L),
          pauseLimitMs = o.optLong("pauseLimitMs", 0L),
          blockedPackages = (0 until pkgs.length()).map { pkgs.getString(it) },
          blockTitle = o.optString("blockTitle"),
          blockBody = o.optString("blockBody"),
          blockButton = o.optString("blockButton", "Back to work"),
          spriteUri = if (o.isNull("spriteUri")) null else o.optString("spriteUri"),
          runningTitle = o.optString("runningTitle"),
          runningBody = o.optString("runningBody"),
          pausedTitle = o.optString("pausedTitle"),
          pausedBody = o.optString("pausedBody"),
          resumeTitle = o.optString("resumeTitle"),
          resumeBody = o.optString("resumeBody"),
          finishTitle = o.optString("finishTitle"),
          finishBody = o.optString("finishBody"),
        )
      }
    }
  }

  // ---------- clock ----------

  fun bootCount(): Int =
    Settings.Global.getInt(appContext.contentResolver, Settings.Global.BOOT_COUNT, -1)

  /** Monotonic focus time without pauses, or null after a reboot. */
  fun elapsedMs(a: Active): Long? {
    if (a.bootCount != bootCount()) return null
    return (SystemClock.elapsedRealtime() - a.startElapsed - a.pausedTotalMs - currentPauseMs(a)).coerceAtLeast(0L)
  }

  /** Length of the current pause. It never passes the limit, so after that focus time counts again. */
  private fun currentPauseMs(a: Active): Long {
    val since = a.pausedAtElapsed ?: return 0L
    return (SystemClock.elapsedRealtime() - since).coerceIn(0L, (a.pauseLimitMs - a.pausedTotalMs).coerceAtLeast(0L))
  }

  /** Pauses so far. After a reboot, a pause that was still going can't be measured and is left out. */
  fun pausedMs(a: Active): Long = a.pausedTotalMs + if (elapsedMs(a) == null) 0L else currentPauseMs(a)

  /** Pause time this session has left. */
  fun pauseLeftMs(a: Active): Long = (a.pauseLimitMs - a.pausedTotalMs - currentPauseMs(a)).coerceAtLeast(0L)

  fun isPaused(a: Active): Boolean = a.pausedAtElapsed != null && pauseLeftMs(a) > 0L

  /** Time on the clock until the session ends: a running pause is used up first. */
  fun untilEndMs(a: Active): Long = remainingMs(a) + if (isPaused(a)) pauseLeftMs(a) else 0L

  fun remainingMs(a: Active): Long = (a.plannedMs - (elapsedMs(a) ?: a.plannedMs)).coerceAtLeast(0L)

  /** End time for display, worked out from the monotonic clock. */
  fun endsAt(a: Active): Long = System.currentTimeMillis() + untilEndMs(a)

  // ---------- active session ----------

  fun active(): Active? = prefs.getString(KEY_ACTIVE, null)?.let {
    runCatching { Active.fromJson(JSONObject(it)) }.getOrNull()
  }

  fun start(a: Active) {
    synchronized(LOCK) {
      prefs.edit().putString(KEY_ACTIVE, a.toJson().toString()).commit()
    }
  }

  fun heartbeat() {
    synchronized(LOCK) {
      val a = active() ?: return
      val elapsed = elapsedMs(a) ?: return
      start(a.copy(heartbeatElapsedMs = elapsed))
    }
  }

  /**
   * Bring the stored state up to date. Returns the active session if it is
   * still running, else null (and moves it to the finished queue).
   */
  fun reconcile(): Active? {
    return synchronized(LOCK) {
      val a = active() ?: return null
      val elapsed = elapsedMs(a)
      when {
        elapsed == null -> { finish(a, "interrupted", a.heartbeatElapsedMs); null }
        elapsed >= a.plannedMs -> { finish(a, "completed", a.plannedMs); null }
        // The pause ran out: the session goes on by itself.
        a.pausedAtElapsed != null && !isPaused(a) -> withoutPause(a).also { start(it) }
        else -> a
      }
    }
  }

  private fun withoutPause(a: Active): Active =
    a.copy(pausedAtElapsed = null, pausedTotalMs = a.pausedTotalMs + currentPauseMs(a))

  /** Stop the clock. False if nothing runs, it is paused already, or the pause time is used up. */
  fun pause(): Boolean {
    return synchronized(LOCK) {
      val a = reconcile() ?: return false
      if (a.pausedAtElapsed != null || pauseLeftMs(a) < MIN_PAUSE_MS) return false
      start(a.copy(pausedAtElapsed = SystemClock.elapsedRealtime()))
      true
    }
  }

  /** Go on after a pause. False if there was no pause. */
  fun resume(): Boolean {
    return synchronized(LOCK) {
      val a = reconcile() ?: return false
      if (a.pausedAtElapsed == null) return false
      start(withoutPause(a))
      true
    }
  }

  /** Test panel: as if `ms` had passed, but leave a second so it ends the normal way. */
  fun skip(ms: Long): Boolean {
    return synchronized(LOCK) {
      val a = active() ?: return false
      if (elapsedMs(a) == null) return false
      val by = ms.coerceAtMost(untilEndMs(a) - 1_000L)
      if (by <= 0L) return false
      start(a.copy(startElapsed = a.startElapsed - by, pausedAtElapsed = a.pausedAtElapsed?.minus(by)))
      true
    }
  }

  /** Move the active session to the finished queue. Idempotent per session id. */
  fun finish(a: Active, outcome: String, elapsedMs: Long): JSONObject? {
    return synchronized(LOCK) {
      val current = active()
      if (current == null || current.id != a.id) return null
      val done = JSONObject().apply {
        put("id", a.id); put("dragonId", a.dragonId); put("plannedMinutes", a.plannedMinutes)
        put("startedAt", a.startedAt); put("endsAt", a.startedAt + a.plannedMs)
        put("endedAt", System.currentTimeMillis())
        put("elapsedMs", elapsedMs.coerceIn(0L, a.plannedMs))
        put("pausedMs", pausedMs(a))
        put("outcome", outcome)
      }
      val queue = finishedArray()
      queue.put(done)
      prefs.edit().putString(KEY_FINISHED, queue.toString()).remove(KEY_ACTIVE).commit()
      done
    }
  }

  // ---------- finished queue ----------

  fun finishedArray(): JSONArray =
    prefs.getString(KEY_FINISHED, null)?.let { runCatching { JSONArray(it) }.getOrNull() } ?: JSONArray()

  /** Remove a finished session once JavaScript has saved it. */
  fun confirmSaved(id: String) {
    synchronized(LOCK) {
      val queue = finishedArray()
      val kept = JSONArray()
      for (i in 0 until queue.length()) {
        val item = queue.getJSONObject(i)
        if (item.optString("id") != id) kept.put(item)
      }
      prefs.edit().putString(KEY_FINISHED, kept.toString()).commit()
    }
  }

  // ---------- pending egg ----------

  fun setPendingEgg(payload: String) {
    synchronized(LOCK) {
      prefs.edit().putString(KEY_PENDING_EGG, payload).putLong(KEY_PENDING_AT, System.currentTimeMillis()).commit()
    }
  }

  /** The last egg read by the system, consumed once. Old reads (over a minute) are dropped. */
  fun takePendingEgg(): String? {
    return synchronized(LOCK) {
      val payload = prefs.getString(KEY_PENDING_EGG, null) ?: return null
      val at = prefs.getLong(KEY_PENDING_AT, 0L)
      prefs.edit().remove(KEY_PENDING_EGG).remove(KEY_PENDING_AT).commit()
      if (System.currentTimeMillis() - at < 60_000L) payload else null
    }
  }

  companion object {
    /** Shorter than this is not worth a pause. */
    private const val MIN_PAUSE_MS = 60_000L
    /** One lock for all instances: the service, the block screen and the module each have one. */
    private val LOCK = Any()
    private const val KEY_ACTIVE = "active"
    private const val KEY_FINISHED = "finished"
    private const val KEY_PENDING_EGG = "pending_egg"
    private const val KEY_PENDING_AT = "pending_egg_at"
  }
}
