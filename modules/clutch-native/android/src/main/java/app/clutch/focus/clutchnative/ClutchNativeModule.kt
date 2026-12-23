package app.clutch.focus.clutchnative

import android.Manifest
import android.app.AppOpsManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.nfc.NfcAdapter
import android.os.Build
import android.os.Process
import android.provider.Settings
import android.util.Base64
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import org.json.JSONObject
import java.io.ByteArrayOutputStream

class SessionRecord : Record {
  @Field val id: String = ""
  @Field val dragonId: String = ""
  @Field val plannedMinutes: Int = 25
  @Field val startedAt: Double = 0.0
  @Field val endsAt: Double = 0.0
}

class BlockScreenRecord : Record {
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val button: String = "Back to work"
  @Field val spriteUri: String? = null
}

class NoticeRecord : Record {
  @Field val title: String = ""
  @Field val body: String = ""
}

class StartRequestRecord : Record {
  @Field val session: SessionRecord = SessionRecord()
  @Field val blockListId: String = "default"
  @Field val blockedPackages: List<String> = emptyList()
  @Field val blockScreen: BlockScreenRecord = BlockScreenRecord()
  @Field val runningNotice: NoticeRecord = NoticeRecord()
  @Field val finishNotice: NoticeRecord = NoticeRecord()
  @Field val pausedNotice: NoticeRecord = NoticeRecord()
  @Field val resumeNotice: NoticeRecord = NoticeRecord()
  @Field val pauseLimitMs: Double = 0.0
}

class AlreadyRunningException : CodedException("A session is already running")

class ClutchNativeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  private val store by lazy { SessionStore(context) }

  override fun definition() = ModuleDefinition {
    Name("ClutchNative")

    Events("onEggTapped", "onSessionFinished")

    OnCreate {
      Bridge.listener = object : Bridge.Listener {
        override fun onEggTapped() {
          sendEvent("onEggTapped", mapOf("at" to System.currentTimeMillis().toDouble()))
        }

        override fun onSessionFinished(id: String) {
          sendEvent("onSessionFinished", mapOf("id" to id))
        }
      }
    }

    OnDestroy {
      Bridge.listener = null
    }

    Function("hello") {
      "Clutch native is here (Android ${Build.VERSION.RELEASE})"
    }

    // ---------- permissions ----------

    AsyncFunction("getPermissions") {
      val nfc = NfcAdapter.getDefaultAdapter(context)
      mapOf(
        "platform" to "android",
        "nfcAvailable" to (nfc != null),
        "nfcOn" to (nfc?.isEnabled == true),
        "tagLaunch" to tagIntentAllowed(nfc),
        "usageAccess" to hasUsageAccess(),
        "overlay" to Settings.canDrawOverlays(context),
        "screenTime" to true,
        "notifications" to notificationsEnabled(),
      )
    }

    Function("openPermissionSettings") { which: String ->
      val pkg = context.packageName
      val intent = when (which) {
        "nfc" -> Intent(Settings.ACTION_NFC_SETTINGS)
        // Android 16: per-app "open by tags" switch.
        "tagLaunch" -> Intent(ACTION_CHANGE_TAG_INTENT_PREFERENCE)
        "usageAccess" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$pkg"))
        "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
        else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg"))
      }
      openSettings(intent)
    }

    AsyncFunction("requestPermission") { which: String, promise: Promise ->
      if (which != "notifications") {
        promise.resolve(true)
        return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
        promise.resolve(notificationsEnabled())
        return@AsyncFunction
      }
      val permissions = appContext.permissions
      if (permissions == null) {
        promise.resolve(notificationsEnabled())
        return@AsyncFunction
      }
      permissions.askForPermissions(
        PermissionsResponseListener { result ->
          promise.resolve(result[Manifest.permission.POST_NOTIFICATIONS]?.status == PermissionsStatus.GRANTED)
        },
        Manifest.permission.POST_NOTIFICATIONS,
      )
    }

    // ---------- apps ----------

    AsyncFunction("listLaunchableApps") {
      val pm = context.packageManager
      val never = NeverBlock.packages(context)
      val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      pm.queryIntentActivities(launcher, PackageManager.MATCH_ALL)
        .distinctBy { it.activityInfo.packageName }
        .filter { it.activityInfo.packageName !in never }
        .map { info ->
          mapOf(
            "packageName" to info.activityInfo.packageName,
            "label" to info.loadLabel(pm).toString(),
            "icon" to runCatching { iconDataUri(info.loadIcon(pm)) }.getOrNull(),
          )
        }
        .sortedBy { (it["label"] as String).lowercase() }
    }

    AsyncFunction("pickApps") { _: String -> 0 }

    Function("pickedCount") { _: String -> 0 }

    // ---------- eggs ----------

    Function("takePendingEgg") {
      store.takePendingEgg()
    }

    // ---------- sessions ----------

    AsyncFunction("startSession") { request: StartRequestRecord ->
      val current = store.reconcile()
      if (current != null && current.id != request.session.id) throw AlreadyRunningException()
      val s = request.session
      store.start(
        SessionStore.Active(
          id = s.id,
          dragonId = s.dragonId,
          plannedMinutes = s.plannedMinutes,
          startedAt = s.startedAt.toLong(),
          startElapsed = android.os.SystemClock.elapsedRealtime(),
          bootCount = store.bootCount(),
          heartbeatElapsedMs = 0L,
          pausedAtElapsed = null,
          pausedTotalMs = 0L,
          pauseLimitMs = request.pauseLimitMs.toLong(),
          blockedPackages = request.blockedPackages,
          blockTitle = request.blockScreen.title,
          blockBody = request.blockScreen.body,
          blockButton = request.blockScreen.button,
          spriteUri = request.blockScreen.spriteUri,
          runningTitle = request.runningNotice.title,
          runningBody = request.runningNotice.body,
          pausedTitle = request.pausedNotice.title,
          pausedBody = request.pausedNotice.body,
          resumeTitle = request.resumeNotice.title,
          resumeBody = request.resumeNotice.body,
          finishTitle = request.finishNotice.title,
          finishBody = request.finishNotice.body,
        )
      )
      FocusService.start(context)
    }

    AsyncFunction("endSessionEarly") {
      val a = store.active() ?: return@AsyncFunction
      val elapsed = store.elapsedMs(a) ?: a.heartbeatElapsedMs
      store.finish(a, "ended_early", elapsed)
      FocusService.stop(context)
      sendEvent("onSessionFinished", mapOf("id" to a.id))
    }

    // Only iPhone has a build with less in it, for a free Apple account.
    Function("isFreeBuild") { false }

    Function("getActiveSession") {
      val a = store.reconcile() ?: return@Function null
      // The system killed the service but the session is still on: bring it back.
      if (!FocusService.running) runCatching { FocusService.start(context) }
      mapOf(
        "id" to a.id,
        "dragonId" to a.dragonId,
        "plannedMinutes" to a.plannedMinutes,
        "startedAt" to a.startedAt.toDouble(),
        "endsAt" to store.endsAt(a).toDouble(),
        "pausedUntil" to
          if (store.isPaused(a)) (System.currentTimeMillis() + store.pauseLeftMs(a)).toDouble() else null,
        "pauseLeftMs" to store.pauseLeftMs(a).toDouble(),
      )
    }

    // Starting the running service again makes it read the new state.
    AsyncFunction("pauseSession") {
      val done = store.pause()
      if (done) FocusService.start(context)
      done
    }

    AsyncFunction("resumeSession") {
      val done = store.resume()
      if (done) FocusService.start(context)
      done
    }

    Function("takeFinishedSessions") {
      store.reconcile()
      val queue = store.finishedArray()
      (0 until queue.length()).map { toMap(queue.getJSONObject(it)) }
    }

    Function("confirmSaved") { id: String ->
      store.confirmSaved(id)
    }

    Function("debugFinish") { outcome: String ->
      if (!BuildConfig.DEBUG) return@Function
      val a = store.active() ?: return@Function
      val completed = outcome == "completed"
      store.finish(a, outcome, if (completed) a.plannedMs else store.elapsedMs(a) ?: a.heartbeatElapsedMs)
      FocusService.stop(context)
      if (completed) FocusService.notifyFinished(context, a)
      sendEvent("onSessionFinished", mapOf("id" to a.id))
    }

    // The service reads the new time in onStartCommand, so `reschedule` is not needed here.
    Function("debugSkip") { ms: Double, _: Boolean ->
      if (BuildConfig.DEBUG && store.skip(ms.toLong())) runCatching { FocusService.start(context) }
      Unit
    }
  }

  // ---------- helpers ----------

  private fun toMap(o: JSONObject): Map<String, Any?> = mapOf(
    "id" to o.getString("id"),
    "dragonId" to o.getString("dragonId"),
    "plannedMinutes" to o.getInt("plannedMinutes"),
    "startedAt" to o.getLong("startedAt").toDouble(),
    "endsAt" to o.getLong("endsAt").toDouble(),
    "endedAt" to o.getLong("endedAt").toDouble(),
    "elapsedMs" to o.getLong("elapsedMs").toDouble(),
    "pausedMs" to o.optLong("pausedMs", 0L).toDouble(),
    "outcome" to o.getString("outcome"),
  )

  /** App icon as a small PNG data URI for the block list. */
  private fun iconDataUri(drawable: Drawable): String {
    val size = 96
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    drawable.setBounds(0, 0, size, size)
    drawable.draw(canvas)
    val out = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
    bitmap.recycle()
    return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
  }

  private fun tagIntentAllowed(nfc: NfcAdapter?): Boolean {
    if (nfc == null || Build.VERSION.SDK_INT < 36) return true
    // NfcAdapter.isTagIntentAllowed() (Android 16). Reflection keeps older compile SDKs building.
    return runCatching {
      nfc.javaClass.getMethod("isTagIntentAllowed").invoke(nfc) as Boolean
    }.getOrDefault(true)
  }

  private fun hasUsageAccess(): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return if (mode == AppOpsManager.MODE_DEFAULT) {
      context.checkCallingOrSelfPermission(Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED
    } else {
      mode == AppOpsManager.MODE_ALLOWED
    }
  }

  private fun notificationsEnabled(): Boolean =
    (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).areNotificationsEnabled()

  private fun openSettings(intent: Intent) {
    val activity = appContext.currentActivity
    val target = activity ?: context
    if (activity == null) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val ok = runCatching { target.startActivity(intent) }.isSuccess
    if (!ok) {
      val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
      if (activity == null) fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      runCatching { target.startActivity(fallback) }
    }
  }

  companion object {
    private const val ACTION_CHANGE_TAG_INTENT_PREFERENCE = "android.nfc.action.CHANGE_TAG_INTENT_PREFERENCE"
  }
}
