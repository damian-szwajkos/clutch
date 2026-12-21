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
    val blockedPackages: List<String>,
    val blockTitle: String,
    val blockBody: String,
    val blockButton: String,
    val spriteUri: String?,
    val runningTitle: String,
    val runningBody: String,
    val finishTitle: String,
    val finishBody: String,
  ) {
    val plannedMs: Long get() = plannedMinutes * 60_000L

    fun toJson(): JSONObject = JSONObject().apply {
      put("id", id); put("dragonId", dragonId); put("plannedMinutes", plannedMinutes)
      put("startedAt", startedAt); put("startElapsed", startElapsed); put("bootCount", bootCount)
      put("heartbeatElapsedMs", heartbeatElapsedMs)
      put("blockedPackages", JSONArray(blockedPackages))
      put("blockTitle", blockTitle); put("blockBody", blockBody); put("blockButton", blockButton)
      put("spriteUri", spriteUri ?: JSONObject.NULL)
      put("runningTitle", runningTitle); put("runningBody", runningBody)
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
          blockedPackages = (0 until pkgs.length()).map { pkgs.getString(it) },
          blockTitle = o.optString("blockTitle"),
          blockBody = o.optString("blockBody"),
          blockButton = o.optString("blockButton", "Back to work"),
          spriteUri = if (o.isNull("spriteUri")) null else o.optString("spriteUri"),
          runningTitle = o.optString("runningTitle"),
          runningBody = o.optString("runningBody"),
          finishTitle = o.optString("finishTitle"),
          finishBody = o.optString("finishBody"),
        )
      }
    }
  }

  // ---------- clock ----------

  fun bootCount(): Int =
    Settings.Global.getInt(appContext.contentResolver, Settings.Global.BOOT_COUNT, -1)

  /** Monotonic elapsed time, or null after a reboot. */
  fun elapsedMs(a: Active): Long? {
    if (a.bootCount != bootCount()) return null
    return (SystemClock.elapsedRealtime() - a.startElapsed).coerceAtLeast(0L)
  }

  fun remainingMs(a: Active): Long = (a.plannedMs - (elapsedMs(a) ?: a.plannedMs)).coerceAtLeast(0L)

  /** End time for display, worked out from the monotonic clock. */
  fun endsAt(a: Active): Long = System.currentTimeMillis() + remainingMs(a)

  // ---------- active session ----------

  @Synchronized
  fun active(): Active? = prefs.getString(KEY_ACTIVE, null)?.let {
    runCatching { Active.fromJson(JSONObject(it)) }.getOrNull()
  }

  @Synchronized
  fun start(a: Active) {
    prefs.edit().putString(KEY_ACTIVE, a.toJson().toString()).commit()
  }

  @Synchronized
  fun heartbeat() {
    val a = active() ?: return
    val elapsed = elapsedMs(a) ?: return
    start(a.copy(heartbeatElapsedMs = elapsed))
  }

  /**
   * Bring the stored state up to date. Returns the active session if it is
   * still running, else null (and moves it to the finished queue).
   */
  @Synchronized
  fun reconcile(): Active? {
    val a = active() ?: return null
    val elapsed = elapsedMs(a)
    return when {
      elapsed == null -> { finish(a, "interrupted", a.heartbeatElapsedMs); null }
      elapsed >= a.plannedMs -> { finish(a, "completed", a.plannedMs); null }
      else -> a
    }
  }

  /** Move the active session to the finished queue. Idempotent per session id. */
  @Synchronized
  fun finish(a: Active, outcome: String, elapsedMs: Long): JSONObject? {
    val current = active()
    if (current == null || current.id != a.id) return null
    val done = JSONObject().apply {
      put("id", a.id); put("dragonId", a.dragonId); put("plannedMinutes", a.plannedMinutes)
      put("startedAt", a.startedAt); put("endsAt", a.startedAt + a.plannedMs)
      put("endedAt", System.currentTimeMillis())
      put("elapsedMs", elapsedMs.coerceIn(0L, a.plannedMs))
      put("outcome", outcome)
    }
    val queue = finishedArray()
    queue.put(done)
    prefs.edit().putString(KEY_FINISHED, queue.toString()).remove(KEY_ACTIVE).commit()
    return done
  }

  // ---------- finished queue ----------

  @Synchronized
  fun finishedArray(): JSONArray =
    prefs.getString(KEY_FINISHED, null)?.let { runCatching { JSONArray(it) }.getOrNull() } ?: JSONArray()

  /** Remove a finished session once JavaScript has saved it. */
  @Synchronized
  fun confirmSaved(id: String) {
    val queue = finishedArray()
    val kept = JSONArray()
    for (i in 0 until queue.length()) {
      val item = queue.getJSONObject(i)
      if (item.optString("id") != id) kept.put(item)
    }
    prefs.edit().putString(KEY_FINISHED, kept.toString()).commit()
  }

  // ---------- pending egg ----------

  @Synchronized
  fun setPendingEgg(payload: String) {
    prefs.edit().putString(KEY_PENDING_EGG, payload).putLong(KEY_PENDING_AT, System.currentTimeMillis()).commit()
  }

  /** The last egg read by the system, consumed once. Old reads (over a minute) are dropped. */
  @Synchronized
  fun takePendingEgg(): String? {
    val payload = prefs.getString(KEY_PENDING_EGG, null) ?: return null
    val at = prefs.getLong(KEY_PENDING_AT, 0L)
    prefs.edit().remove(KEY_PENDING_EGG).remove(KEY_PENDING_AT).commit()
    return if (System.currentTimeMillis() - at < 60_000L) payload else null
  }

  companion object {
    private const val KEY_ACTIVE = "active"
    private const val KEY_FINISHED = "finished"
    private const val KEY_PENDING_EGG = "pending_egg"
    private const val KEY_PENDING_AT = "pending_egg_at"
  }
}
