package app.clutch.focus.clutchnative

import android.app.Activity
import android.content.Intent
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.os.Build
import android.os.Bundle
import android.os.Parcelable

/**
 * NFC entry point. Reads the egg payload, saves it as the pending egg, opens
 * the main activity and finishes. Only NDEF_DISCOVERED with the Clutch MIME
 * type is accepted, so a link in a browser can't start a session.
 *
 * Android 17 note: when targeting API 37, protect this activity with
 * android:permission="android.permission.DISPATCH_NFC_MESSAGE" in the manifest.
 */
class NfcEntryActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    handle(intent)
    finish()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handle(intent)
    finish()
  }

  private fun handle(intent: Intent?) {
    if (intent?.action != NfcAdapter.ACTION_NDEF_DISCOVERED) return
    val payload = readEggPayload(intent) ?: return
    SessionStore(this).setPendingEgg(payload)
    Bridge.listener?.onEggTapped()
    packageManager.getLaunchIntentForPackage(packageName)?.let { launch ->
      launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
      startActivity(launch)
    }
  }

  private fun readEggPayload(intent: Intent): String? {
    val raw: Array<out Parcelable>? =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES, NdefMessage::class.java)
      } else {
        @Suppress("DEPRECATION")
        intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES)
      }
    raw?.forEach { parcel ->
      val message = parcel as? NdefMessage ?: return@forEach
      message.records.forEach { record ->
        if (record.tnf == NdefRecord.TNF_MIME_MEDIA &&
          String(record.type, Charsets.US_ASCII).equals(MIME_TYPE, ignoreCase = true)
        ) {
          return String(record.payload, Charsets.UTF_8)
        }
      }
    }
    return null
  }

  companion object {
    const val MIME_TYPE = "application/vnd.clutch.egg"
  }
}
