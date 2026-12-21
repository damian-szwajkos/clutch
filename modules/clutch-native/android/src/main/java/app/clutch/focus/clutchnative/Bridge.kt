package app.clutch.focus.clutchnative

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Telephony
import android.telecom.TelecomManager

/** Lets activities and the service reach the JS module while it is alive. */
object Bridge {
  interface Listener {
    fun onEggTapped()
    fun onSessionFinished(id: String)
  }

  @Volatile
  var listener: Listener? = null
}

/**
 * Apps Clutch never blocks, even if the user picks them: the dialer, the
 * phone's in-call screen, messages, settings, the launcher and Clutch itself.
 */
object NeverBlock {
  private val FIXED = setOf(
    "com.android.settings",
    "com.android.systemui",
    "com.android.server.telecom",
    "com.android.phone",
    "com.android.dialer",
    "com.google.android.dialer",
    "com.samsung.android.dialer",
    "com.samsung.android.incallui",
    "com.android.incallui",
    "com.android.emergency",
    "com.google.android.apps.messaging",
    "com.samsung.android.messaging",
    "com.android.mms",
    "com.android.permissioncontroller",
    "com.google.android.permissioncontroller",
  )

  fun packages(context: Context): Set<String> {
    val set = FIXED.toMutableSet()
    set += context.packageName
    runCatching {
      (context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager)?.defaultDialerPackage
    }.getOrNull()?.let { set += it }
    runCatching { Telephony.Sms.getDefaultSmsPackage(context) }.getOrNull()?.let { set += it }
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    context.packageManager.queryIntentActivities(home, PackageManager.MATCH_DEFAULT_ONLY)
      .forEach { set += it.activityInfo.packageName }
    return set
  }
}
