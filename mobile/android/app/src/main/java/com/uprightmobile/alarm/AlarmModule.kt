package com.uprightmobile.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File

class AlarmModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        var mediaPlayer: MediaPlayer? = null
        var mediaRecorder: MediaRecorder? = null
        var audioPlayer: MediaPlayer? = null
        var audioFocusRequest: AudioFocusRequest? = null
        const val ALARM_REQUEST_CODE_BASE = 7000
        const val PREF_NAME = "upright_prefs"
        const val PREF_ALARM_URI = "alarm_sound_uri"
    }

    private var speechRecognizer: SpeechRecognizer? = null

    override fun getName(): String = "AlarmModule"

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    @ReactMethod
    fun getLastAlarmIntent(promise: Promise) {
        try {
            val activity = reactApplicationContext.currentActivity
            if (activity != null) {
                val activityIntent = activity.intent
                val alarmFired = activityIntent.getBooleanExtra("alarmFired", false)
                val alarmId = activityIntent.getIntExtra("alarmId", 0)
                val result = Arguments.createMap()
                result.putBoolean("alarmFired", alarmFired)
                result.putInt("alarmId", alarmId)
                activityIntent.removeExtra("alarmFired")
                activityIntent.removeExtra("alarmId")
                promise.resolve(result)
            } else {
                promise.resolve(null)
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    // --- Alarm Sounds ---

    @ReactMethod
    fun getAlarmSounds(promise: Promise) {
        try {
            val rm = RingtoneManager(reactApplicationContext)
            rm.setType(RingtoneManager.TYPE_ALARM)
            val cursor = rm.cursor

            val sounds = Arguments.createArray()

            // Add default option
            val defaultMap = Arguments.createMap()
            defaultMap.putString("title", "Default alarm")
            defaultMap.putString("uri", "default")
            sounds.pushMap(defaultMap)

            while (cursor.moveToNext()) {
                val title = cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX)
                val uri = rm.getRingtoneUri(cursor.position).toString()
                val map = Arguments.createMap()
                map.putString("title", title)
                map.putString("uri", uri)
                sounds.pushMap(map)
            }

            promise.resolve(sounds)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun setAlarmSound(uri: String, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(PREF_ALARM_URI, uri).apply()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun getSelectedAlarmSound(promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            val uri = prefs.getString(PREF_ALARM_URI, "default") ?: "default"
            promise.resolve(uri)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun previewSound(uriString: String, promise: Promise) {
        try {
            stopAlarmSoundInternal()
            val uri = if (uriString == "default") {
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            } else {
                Uri.parse(uriString)
            }

            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                setDataSource(reactApplicationContext, uri)
                isLooping = false
                prepare()
                start()
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    private fun getAlarmUri(): Uri {
        val prefs = reactApplicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(PREF_ALARM_URI, "default") ?: "default"
        return if (saved == "default") {
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        } else {
            Uri.parse(saved)
        }
    }

    // --- Audio Recording ---

    @ReactMethod
    fun startRecording(promise: Promise) {
        try {
            stopRecordingInternal()
            val dir = File(reactApplicationContext.filesDir, "dreams")
            dir.mkdirs()
            val file = File(dir, "dream_${System.currentTimeMillis()}.m4a")

            mediaRecorder = (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(reactApplicationContext)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }).apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setOutputFile(file.absolutePath)
                prepare()
                start()
            }
            promise.resolve(file.absolutePath)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun stopRecording(promise: Promise) {
        try {
            stopRecordingInternal()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    private fun stopRecordingInternal() {
        mediaRecorder?.let {
            try { it.stop(); it.release() } catch (_: Exception) {}
        }
        mediaRecorder = null
    }

    // --- Speech Recognition ---

    @ReactMethod
    fun startSpeechRecognition(promise: Promise) {
        val activity = reactApplicationContext.currentActivity
        if (activity == null) { promise.reject("ERROR", "No activity"); return }

        activity.runOnUiThread {
            try {
                speechRecognizer?.destroy()
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(reactApplicationContext)
                speechRecognizer?.setRecognitionListener(object : RecognitionListener {
                    override fun onResults(results: Bundle?) {
                        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        val params = Arguments.createMap()
                        params.putString("text", matches?.firstOrNull() ?: "")
                        sendEvent("speechResult", params)
                    }
                    override fun onPartialResults(partialResults: Bundle?) {
                        val matches = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        val params = Arguments.createMap()
                        params.putString("text", matches?.firstOrNull() ?: "")
                        params.putBoolean("partial", true)
                        sendEvent("speechResult", params)
                    }
                    override fun onError(error: Int) {
                        val params = Arguments.createMap()
                        params.putInt("error", error)
                        sendEvent("speechError", params)
                    }
                    override fun onReadyForSpeech(params: Bundle?) {}
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() { sendEvent("speechEnd", Arguments.createMap()) }
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })

                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
                    putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                }
                speechRecognizer?.startListening(intent)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("ERROR", e.message)
            }
        }
    }

    @ReactMethod
    fun stopSpeechRecognition(promise: Promise) {
        val activity = reactApplicationContext.currentActivity
        activity?.runOnUiThread {
            try { speechRecognizer?.stopListening(); promise.resolve(true) }
            catch (e: Exception) { promise.reject("ERROR", e.message) }
        } ?: promise.reject("ERROR", "No activity")
    }

    // --- Alarm Scheduling ---

    @ReactMethod
    fun scheduleAlarm(alarmId: Int, triggerAtMs: Double, promise: Promise) {
        try {
            val context = reactApplicationContext
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java).apply { putExtra("alarmId", alarmId) }
            val pendingIntent = PendingIntent.getBroadcast(
                context, ALARM_REQUEST_CODE_BASE + alarmId, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAtMs.toLong(), null), pendingIntent)
                } else {
                    promise.reject("PERMISSION", "Cannot schedule exact alarms.")
                    return
                }
            } else {
                alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAtMs.toLong(), null), pendingIntent)
            }
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("ERROR", e.message) }
    }

    @ReactMethod
    fun cancelAlarm(alarmId: Int, promise: Promise) {
        try {
            val context = reactApplicationContext
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java)
            val pendingIntent = PendingIntent.getBroadcast(
                context, ALARM_REQUEST_CODE_BASE + alarmId, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            alarmManager.cancel(pendingIntent)
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("ERROR", e.message) }
    }

    // --- Alarm Sound ---

    @ReactMethod
    fun playAlarmSound(promise: Promise) {
        try {
            stopAlarmSoundInternal()
            // Request audio focus
            val am = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val focusReq = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                .build()
            am.requestAudioFocus(focusReq)
            audioFocusRequest = focusReq
            val uri = getAlarmUri()
            mediaPlayer = MediaPlayer().apply {
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                setDataSource(reactApplicationContext, uri)
                isLooping = true
                prepare()
                start()
            }
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("ERROR", e.message) }
    }

    @ReactMethod
    fun stopAlarmSound(promise: Promise) {
        try { stopAlarmSoundInternal(); promise.resolve(true) }
        catch (e: Exception) { promise.reject("ERROR", e.message) }
    }

    private fun stopAlarmSoundInternal() {
        mediaPlayer?.let { if (it.isPlaying) it.stop(); it.release() }
        mediaPlayer = null
        // Abandon audio focus
        audioFocusRequest?.let {
            val am = reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            am.abandonAudioFocusRequest(it)
        }
        audioFocusRequest = null
        // Stop foreground service
        try {
            reactApplicationContext.stopService(Intent(reactApplicationContext, AlarmService::class.java))
        } catch (_: Exception) {}
        // Dismiss alarm notification
        try {
            val nm = reactApplicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
            nm.cancel(AlarmReceiver.NOTIFICATION_ID)
            nm.cancel(AlarmService.NOTIFICATION_ID)
        } catch (_: Exception) {}
    }

    // --- Audio Playback (for dream journal) ---

    @ReactMethod
    fun playAudio(filePath: String, promise: Promise) {
        try {
            stopAudioInternal()
            audioPlayer = MediaPlayer().apply {
                setDataSource(filePath)
                prepare()
                start()
                setOnCompletionListener {
                    val params = Arguments.createMap()
                    params.putBoolean("finished", true)
                    sendEvent("audioPlaybackEnd", params)
                }
            }
            val result = Arguments.createMap()
            result.putInt("duration", audioPlayer!!.duration)
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    @ReactMethod
    fun stopAudio(promise: Promise) {
        try { stopAudioInternal(); promise.resolve(true) }
        catch (e: Exception) { promise.reject("ERROR", e.message) }
    }

    @ReactMethod
    fun getAudioProgress(promise: Promise) {
        try {
            val player = audioPlayer
            if (player != null && player.isPlaying) {
                val result = Arguments.createMap()
                result.putInt("position", player.currentPosition)
                result.putInt("duration", player.duration)
                promise.resolve(result)
            } else {
                val result = Arguments.createMap()
                result.putInt("position", 0)
                result.putInt("duration", 0)
                promise.resolve(result)
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    private fun stopAudioInternal() {
        audioPlayer?.let { if (it.isPlaying) it.stop(); it.release() }
        audioPlayer = null
    }

    // --- Widget ---

    @ReactMethod
    fun updateWidgetState(armed: Boolean, wakeTimeMs: Double, alarmType: String, promise: Promise) {
        try {
            val prefs = reactApplicationContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            prefs.edit()
                .putBoolean(AlarmWidgetProvider.PREF_ARMED, armed)
                .putLong(AlarmWidgetProvider.PREF_WAKE_TIME, wakeTimeMs.toLong())
                .putString(AlarmWidgetProvider.PREF_ALARM_TYPE, alarmType)
                .apply()
            AlarmWidgetProvider.updateAllWidgets(reactApplicationContext)
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("ERROR", e.message) }
    }

    // --- Permissions ---

    @ReactMethod
    fun canScheduleExactAlarms(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val alarmManager = reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            promise.resolve(alarmManager.canScheduleExactAlarms())
        } else { promise.resolve(true) }
    }

    @ReactMethod
    fun openExactAlarmSettings(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                reactApplicationContext.startActivity(intent)
            }
            promise.resolve(true)
        } catch (e: Exception) { promise.reject("ERROR", e.message) }
    }
}
