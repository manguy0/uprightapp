package com.uprightmobile.alarm

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import com.uprightmobile.MainActivity
import com.uprightmobile.R
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmWidgetProvider : AppWidgetProvider() {

    companion object {
        const val PREF_ARMED = "widget_armed"
        const val PREF_WAKE_TIME = "widget_wake_time"
        const val PREF_ALARM_TYPE = "widget_alarm_type"

        fun updateAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(
                ComponentName(context, AlarmWidgetProvider::class.java)
            )
            if (ids.isNotEmpty()) {
                val intent = Intent(context, AlarmWidgetProvider::class.java).apply {
                    action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                }
                context.sendBroadcast(intent)
            }
        }
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        val prefs = context.getSharedPreferences(AlarmModule.PREF_NAME, Context.MODE_PRIVATE)
        val armed = prefs.getBoolean(PREF_ARMED, false)
        val wakeTimeMs = prefs.getLong(PREF_WAKE_TIME, 0L)
        val alarmType = prefs.getString(PREF_ALARM_TYPE, "") ?: ""

        for (id in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_alarm)

            if (armed && wakeTimeMs > System.currentTimeMillis()) {
                val typeLabel = if (alarmType.isNotEmpty()) alarmType.uppercase() else "ARMED"
                views.setTextViewText(R.id.widget_status, typeLabel)
                val statusColor = if (alarmType == "upright") "#9C27B0" else "#4CAF50"
                views.setTextColor(R.id.widget_status, Color.parseColor(statusColor))
                val sdf = SimpleDateFormat("h:mm a", Locale.getDefault())
                views.setTextViewText(R.id.widget_time, sdf.format(Date(wakeTimeMs)))
                views.setViewVisibility(R.id.widget_time, View.VISIBLE)
            } else {
                views.setTextViewText(R.id.widget_status, "NO ALARM")
                views.setTextColor(R.id.widget_status, Color.parseColor("#FF5252"))
                views.setViewVisibility(R.id.widget_time, View.GONE)
            }

            // Tap opens app
            val launchIntent = Intent(context, MainActivity::class.java)
            val pending = PendingIntent.getActivity(
                context, 0, launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, pending)

            appWidgetManager.updateAppWidget(id, views)
        }
    }
}
