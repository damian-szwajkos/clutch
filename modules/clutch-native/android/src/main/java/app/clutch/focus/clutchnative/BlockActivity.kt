package app.clutch.focus.clutchnative

import android.app.Activity
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.window.OnBackInvokedDispatcher

/**
 * Shown over a blocked app. One button, "Back to work", which goes to the
 * phone's home screen. No break link in version 1.
 */
class BlockActivity : Activity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val store = SessionStore(this)
    val active = store.reconcile()
    if (active == null || store.isPaused(active)) {
      finish()
      return
    }
    window.statusBarColor = TEAL
    window.navigationBarColor = TEAL
    setContentView(buildView(active, store))

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { goHome() }
    }
  }

  override fun onResume() {
    super.onResume()
    isShowing = true
    // The session may have ended or paused while this screen was in the background.
    val store = SessionStore(this)
    val active = store.reconcile()
    if (active == null || store.isPaused(active)) finish()
  }

  override fun onPause() {
    super.onPause()
    isShowing = false
  }

  @Deprecated("Back goes home, like the button.")
  override fun onBackPressed() {
    goHome()
  }

  private fun goHome() {
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    startActivity(home)
    finish()
  }

  private fun dp(v: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  private fun buildView(a: SessionStore.Active, store: SessionStore): View {
    val minutesLeft = ((store.remainingMs(a) + 59_999L) / 60_000L).coerceAtLeast(1L)

    val column = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(32), dp(96), dp(32), dp(48))
    }

    // The dragon on a round tile.
    val box = FrameLayout(this).apply {
      background = GradientDrawable().apply {
        setColor(APRICOT)
        cornerRadius = dp(28).toFloat()
      }
      setPadding(dp(16), dp(16), dp(16), dp(16))
    }
    val image = ImageView(this).apply {
      scaleType = ImageView.ScaleType.FIT_CENTER
      a.spriteUri?.let { uri ->
        runCatching {
          val path = Uri.parse(uri).path ?: uri
          BitmapFactory.decodeFile(path)?.let { bmp ->
            // The art is smooth, so let Android smooth it when it scales.
            setImageDrawable(BitmapDrawable(resources, bmp).apply { isFilterBitmap = true })
          }
        }
      }
    }
    box.addView(image, FrameLayout.LayoutParams(dp(128), dp(128)))
    column.addView(box, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    column.addView(TextView(this).apply {
      text = a.blockTitle
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 28f)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      setPadding(0, dp(28), 0, dp(12))
    })

    column.addView(TextView(this).apply {
      text = a.blockBody.replace("{minutes}", minutesLeft.toString())
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      gravity = Gravity.CENTER
    })

    column.addView(View(this), LinearLayout.LayoutParams(0, 0, 1f))

    column.addView(Button(this).apply {
      text = a.blockButton
      isAllCaps = false
      setTextColor(INK)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
      typeface = Typeface.DEFAULT_BOLD
      minHeight = dp(60)
      background = pillButton()
      stateListAnimator = null
      setOnClickListener { goHome() }
    }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    return FrameLayout(this).apply {
      setBackgroundColor(TEAL)
      addView(column, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
    }
  }

  /** An orange pill. */
  private fun pillButton() = GradientDrawable().apply {
    setColor(ORANGE)
    cornerRadius = dp(30).toFloat()
  }

  companion object {
    const val EXTRA_BLOCKED_PACKAGE = "blockedPackage"
    @Volatile
    var isShowing = false

    private val INK = Color.parseColor("#0c2f33")
    private val TEAL = Color.parseColor("#0b6f66")
    private val APRICOT = Color.parseColor("#ffc79a")
    private val ORANGE = Color.parseColor("#ff7a1f")
  }
}
