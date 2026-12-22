package app.clutch.focus.clutchnative

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager

/**
 * Owns the running session. Survives the app being swiped away.
 *
 * While the screen is on it reads UsageStatsManager.queryEvents about once a
 * second over a rolling window and remembers the last app that came to the
 * front. If that app is on the block list, it opens BlockActivity over it.
 * An empty result means "no change", not "no app". With the screen off it
 * stops polling and holds a partial wake lock that times out at the end of
 * the session, so the finish is on time.
 */
class FocusService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var store: SessionStore
  private var session: SessionStore.Active? = null
  private var blocked: Set<String> = emptySet()
  private var wakeLock: PowerManager.WakeLock? = null
  private var lastForeground: String? = null
  private var lastEventTime = 0L
  private var polling = false

  private val screenReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        Intent.ACTION_SCREEN_OFF -> stopPolling()
        Intent.ACTION_USER_PRESENT, Intent.ACTION_SCREEN_ON -> startPolling()
      }
    }
  }

  private val pollRunnable = object : Runnable {
    override fun run() {
      if (!polling) return
      checkForeground()
      handler.postDelayed(this, POLL_MS)
    }
  }

  private val heartbeatRunnable = object : Runnable {
    override fun run() {
      store.heartbeat()
      handler.postDelayed(this, HEARTBEAT_MS)
    }
  }

  private val finishRunnable = Runnable { finishIfDue() }

  /** The pause ran out while nobody touched the egg: guard the apps again and say so. */
  private val pauseOverRunnable = Runnable {
    val a = session
    if (a != null && a.pausedAtElapsed != null) {
      notifyPauseOver(a)
      start(this)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    running = true
    store = SessionStore(this)
    createChannels(this)
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_USER_PRESENT)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      registerReceiver(screenReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      registerReceiver(screenReceiver, filter)
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Started fresh, or restarted by the system after being killed (null intent).
    val active = store.reconcile()
    if (active == null) {
      // startForegroundService() requires startForeground() even when there is nothing to run.
      startForegroundCompat(
        Notification.Builder(this, CHANNEL_RUNNING).setSmallIcon(R.drawable.clutch_notification).build()
      )
      notifyFinishedFromStore()
      stopEverything()
      return START_NOT_STICKY
    }
    val wasPaused = session?.pausedAtElapsed != null
    session = active
    if (wasPaused && active.pausedAtElapsed == null) {
      // An app opened during the pause sends no new event, so look back over the whole pause.
      lastForeground = null
      lastEventTime = System.currentTimeMillis() - active.pauseLimitMs - WINDOW_MS
    }
    blocked = active.blockedPackages.toSet() - NeverBlock.packages(this)
    startForegroundCompat(runningNotification(active))

    val remaining = store.untilEndMs(active)
    acquireWakeLock(remaining + 5_000L)
    handler.removeCallbacks(finishRunnable)
    handler.postDelayed(finishRunnable, remaining)
    handler.removeCallbacks(pauseOverRunnable)
    if (store.isPaused(active)) handler.postDelayed(pauseOverRunnable, store.pauseLeftMs(active) + 50L)
    handler.removeCallbacks(heartbeatRunnable)
    handler.postDelayed(heartbeatRunnable, HEARTBEAT_MS)

    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    if (power.isInteractive) startPolling()
    return START_STICKY
  }

  override fun onDestroy() {
    stopPolling()
    handler.removeCallbacksAndMessages(null)
    runCatching { unregisterReceiver(screenReceiver) }
    releaseWakeLock()
    running = false
    super.onDestroy()
  }

  // ---------- finishing ----------

  private fun finishIfDue() {
    val a = session ?: return stopEverything()
    val remaining = store.untilEndMs(a)
    if (remaining > 0L) {
      handler.postDelayed(finishRunnable, remaining)
      return
    }
    complete(a)
  }

  private fun complete(a: SessionStore.Active) {
    val done = store.finish(a, "completed", a.plannedMs)
    if (done != null) {
      notifyFinished(this, a)
      Bridge.listener?.onSessionFinished(a.id)
    }
    stopEverything()
  }

  private fun notifyPauseOver(a: SessionStore.Active) = notify(this, a.resumeTitle, a.resumeBody)

  /** A restart found the session already over (e.g. after a reboot): tell JS. */
  private fun notifyFinishedFromStore() {
    val queue = store.finishedArray()
    if (queue.length() > 0) {
      Bridge.listener?.onSessionFinished(queue.getJSONObject(queue.length() - 1).optString("id"))
    }
  }

  private fun stopEverything() {
    session = null
    stopPolling()
    handler.removeCallbacksAndMessages(null)
    releaseWakeLock()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
    stopSelf()
  }

  // ---------- blocking ----------

  private fun startPolling() {
    if (polling || session == null) return
    polling = true
    lastEventTime = System.currentTimeMillis() - WINDOW_MS
    handler.post(pollRunnable)
  }

  private fun stopPolling() {
    polling = false
    handler.removeCallbacks(pollRunnable)
  }

  private fun checkForeground() {
    val a = session ?: return
    // Paused: the apps are open.
    if (store.isPaused(a)) return
    val usage = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val now = System.currentTimeMillis()
    // Rolling window: events can arrive late, so look back a little each time.
    val from = minOf(lastEventTime, now - WINDOW_MS)
    val events = runCatching { usage.queryEvents(from, now) }.getOrNull() ?: return
    val event = UsageEvents.Event()
    var newest = lastEventTime
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED && event.timeStamp >= newest) {
        newest = event.timeStamp
        lastForeground = event.packageName
      }
    }
    lastEventTime = maxOf(lastEventTime, newest)
    val front = lastForeground ?: return
    if (front in blocked && !BlockActivity.isShowing) {
      val intent = Intent(this, BlockActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
        putExtra(BlockActivity.EXTRA_BLOCKED_PACKAGE, front)
      }
      runCatching { startActivity(intent) }
      // The block screen is now in front; don't re-open it until another app comes up.
      lastForeground = packageName
    }
    // Ended from the app (early end): nothing left to guard.
    if (store.active()?.id != a.id) stopEverything()
  }

  // ---------- notifications and wake lock ----------

  private fun startForegroundCompat(notification: Notification) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIFICATION_RUNNING, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(NOTIFICATION_RUNNING, notification)
    }
  }

  private fun openAppIntent(): PendingIntent? {
    val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return null
    return PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun runningNotification(a: SessionStore.Active): Notification {
    val paused = store.isPaused(a)
    val builder = Notification.Builder(this, CHANNEL_RUNNING)
      .setSmallIcon(R.drawable.clutch_notification)
      .setContentTitle(if (paused) a.pausedTitle else a.runningTitle)
      .setContentText(if (paused) a.pausedBody else a.runningBody)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_PROGRESS)
      .setContentIntent(openAppIntent())
      .setWhen(if (paused) System.currentTimeMillis() + store.pauseLeftMs(a) else store.endsAt(a))
      .setShowWhen(true)
      .setUsesChronometer(true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) builder.setChronometerCountDown(true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }
    return builder.build()
  }

  private fun acquireWakeLock(timeoutMs: Long) {
    releaseWakeLock()
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "clutch:focus").apply {
      setReferenceCounted(false)
      acquire(timeoutMs.coerceAtLeast(1_000L))
    }
  }

  private fun releaseWakeLock() {
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  companion object {
    /** True while the service exists in this process. */
    @Volatile
    var running = false
    private const val CHANNEL_RUNNING = "clutch_running"
    private const val CHANNEL_FINISHED = "clutch_finished"
    private const val NOTIFICATION_RUNNING = 4201
    private const val NOTIFICATION_FINISHED = 4202
    private const val POLL_MS = 1_000L
    private const val WINDOW_MS = 10_000L
    private const val HEARTBEAT_MS = 60_000L

    fun createChannels(context: Context) {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_RUNNING, "Focus session", NotificationManager.IMPORTANCE_LOW)
      )
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_FINISHED, "Session finished", NotificationManager.IMPORTANCE_HIGH)
      )
    }

    /** Start or resume the service for the stored session. */
    fun start(context: Context) {
      context.startForegroundService(Intent(context, FocusService::class.java))
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, FocusService::class.java))
    }

    /** Post the "finished" notification for a session that ended. */
    fun notifyFinished(context: Context, a: SessionStore.Active) =
      notify(context, a.finishTitle, a.finishBody)

    private fun notify(context: Context, title: String, body: String) {
      createChannels(context)
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      val pending = launch?.let {
        PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      }
      val n = Notification.Builder(context, CHANNEL_FINISHED)
        .setSmallIcon(R.drawable.clutch_notification)
        .setContentTitle(title)
        .setContentText(body)
        .setAutoCancel(true)
        .setContentIntent(pending)
        .build()
      runCatching { manager.notify(NOTIFICATION_FINISHED, n) }
    }
  }
}
