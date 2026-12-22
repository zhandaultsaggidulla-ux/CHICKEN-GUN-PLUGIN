package com.chickengun.plugin

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.view.Gravity
import android.widget.*

class MainActivity : Activity() {

    private val bg = Color.rgb(17, 19, 28)
    private val accent = Color.rgb(155, 90, 255)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        showLogin()
    }

    private fun showLogin() {
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(28, 28, 28, 28)
            setBackgroundColor(bg)
        }

        val title = TextView(this).apply {
            text = "🐔 CHICKEN GUN"
            textSize = 29f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }

        val subtitle = TextView(this).apply {
            text = "PLUGIN • ANDROID 10+"
            textSize = 13f
            setTextColor(accent)
            gravity = Gravity.CENTER
        }

        val key = EditText(this).apply {
            hint = "Введите ключ доступа"
            setSingleLine()
            setTextColor(Color.WHITE)
            setHintTextColor(Color.GRAY)
        }

        val button = Button(this).apply {
            text = "АКТИВИРОВАТЬ"
            setOnClickListener {
                if (key.text.toString() == "CHICKEN-2027") {
                    showMenu()
                } else {
                    Toast.makeText(
                        this@MainActivity,
                        "Неверный ключ",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }

        layout.addView(title)
        layout.addView(subtitle)
        layout.addView(key)
        layout.addView(button)

        setContentView(layout)
    }

    private fun showMenu() {
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(22, 22, 22, 22)
            setBackgroundColor(bg)
        }

        val title = TextView(this).apply {
            text = "🐔 CHICKEN GUN MENU"
            textSize = 23f
            setTextColor(accent)
            gravity = Gravity.CENTER
        }

        layout.addView(title)

        val features = listOf(
            "ESP (DEMO)",
            "AIM ASSIST (DEMO)",
            "TRIGGER ASSIST (DEMO)",
            "SPEED (DEMO)",
            "BUNNY HOP (DEMO)",
            "GOD MODE (DEMO)",
            "MONEY COUNTER (DEMO)"
        )

        for (feature in features) {
            val toggle = Switch(this).apply {
                text = feature
                textSize = 14f
                setTextColor(Color.WHITE)
                setPadding(8, 14, 8, 14)
                setOnCheckedChangeListener { _, enabled ->
                    Toast.makeText(
                        this@MainActivity,
                        "$feature: ${if (enabled) "ON" else "OFF"}",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
            layout.addView(toggle)
        }

        setContentView(layout)
    }
}
