import React, {useState, useEffect} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Alert, PermissionsAndroid, Platform, NativeModules, Keyboard,
} from 'react-native';
import * as api from '../services/api';

const {AlarmModule} = NativeModules;

export default function DreamScreen({navigation, route}) {
  const goals = route.params?.goals || [];
  const alarmType = route.params?.alarmType || 'upright';
  const [mode, setMode] = useState(null);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordPath, setRecordPath] = useState(null);
  const [kbVisible, setKbVisible] = useState(false);
  const [kbHeight, setKbHeight] = useState(0);

  useEffect(() => {
    const kbShowSub = Keyboard.addListener('keyboardDidShow', (e) => { setKbVisible(true); setKbHeight(e.endCoordinates.height); });
    const kbHideSub = Keyboard.addListener('keyboardDidHide', () => { setKbVisible(false); setKbHeight(0); });
    return () => {
      kbShowSub.remove();
      kbHideSub.remove();
      if (recording) AlarmModule.stopRecording().catch(() => {});
    };
  }, []);

  // Timer for recording
  useEffect(() => {
    let interval;
    if (recording) {
      interval = setInterval(() => setRecordSeconds(s => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [recording]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const requestMicPermission = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Microphone Permission',
          message: 'Upright needs microphone access for dream recording',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    return true;
  };

  const save = async (type, content) => {
    setSaving(true);
    try { await api.saveDream(type, content); } catch {}
    setSaving(false);
    navigation.replace('Awake', {goals, alarmType});
  };

  const skip = () => save('skipped', null);

  // Voice recording
  const startRecording = async () => {
    const ok = await requestMicPermission();
    if (!ok) { Alert.alert('Permission denied'); return; }
    try {
      const path = await AlarmModule.startRecording();
      setRecordPath(path);
      setRecording(true);
      setRecordSeconds(0);
    } catch (e) {
      Alert.alert('Error', e.message || 'Could not start recording');
    }
  };

  const stopRecording = async () => {
    await AlarmModule.stopRecording().catch(() => {});
    setRecording(false);
  };

  // Mode selection
  if (!mode) {
    return (
      <View style={s.container}>
        <Text style={s.title}>Do you remember your dream?</Text>
        <TouchableOpacity style={s.btn} onPress={() => setMode('text')}>
          <Text style={s.btnTxt}>Type it out</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.btn} onPress={() => setMode('voice')}>
          <Text style={s.btnTxt}>Voice recording</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.skipBtn} onPress={skip}>
          <Text style={s.skipTxt}>Skip</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (mode === 'text') {
    return (
      <ScrollView style={s.scrollContainer} contentContainerStyle={[s.scrollContent, !kbVisible && {justifyContent: 'center', flex: 1}, kbVisible && {paddingBottom: kbHeight}]} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Dream Log</Text>
        <TextInput
          style={s.textArea} value={text} onChangeText={setText}
          placeholder="What did you dream about?" placeholderTextColor="#666"
          multiline autoFocus
        />
        <TouchableOpacity style={[s.saveBtn, saving && {opacity: 0.5}]}
          onPress={() => save('text', text)} disabled={saving}>
          <Text style={s.saveBtnTxt}>Save</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.skipBtn} onPress={skip}>
          <Text style={s.skipTxt}>Skip</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (mode === 'voice') {
    return (
      <View style={s.container}>
        <Text style={s.title}>Voice Recording</Text>
        <Text style={s.timer}>{formatTime(recordSeconds)}</Text>
        {!recording && !recordPath && (
          <TouchableOpacity style={s.recordBtn} onPress={startRecording}>
            <Text style={s.recordBtnTxt}>Start Recording</Text>
          </TouchableOpacity>
        )}
        {recording && (
          <TouchableOpacity style={[s.recordBtn, {backgroundColor: '#e74c3c'}]} onPress={stopRecording}>
            <Text style={s.recordBtnTxt}>Stop Recording</Text>
          </TouchableOpacity>
        )}
        {!recording && recordPath && (
          <>
            <Text style={s.doneText}>Recording saved</Text>
            <TouchableOpacity style={s.saveBtn} onPress={() => save('voice', recordPath)}>
              <Text style={s.saveBtnTxt}>Save & Continue</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.recordBtn} onPress={() => { setRecordPath(null); startRecording(); }}>
              <Text style={s.recordBtnTxt}>Re-record</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity style={s.skipBtn} onPress={skip}>
          <Text style={s.skipTxt}>Skip</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return null;
}

const s = StyleSheet.create({
  scrollContainer: {flex: 1, backgroundColor: '#0f0f1a'},
  scrollContent: {padding: 24, paddingTop: 40},
  container: {flex: 1, backgroundColor: '#0f0f1a', padding: 24, justifyContent: 'center'},
  title: {fontSize: 24, fontWeight: '700', color: '#fff', textAlign: 'center', marginBottom: 32},
  btn: {
    backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12,
  },
  btnTxt: {color: '#e0e0e0', fontSize: 18, fontWeight: '600'},
  skipBtn: {alignItems: 'center', padding: 16, marginTop: 8},
  skipTxt: {color: '#666', fontSize: 16},
  textArea: {
    backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 12, padding: 16, color: '#e0e0e0', fontSize: 16,
    minHeight: 150, textAlignVertical: 'top', marginBottom: 16,
  },
  saveBtn: {backgroundColor: '#4caf50', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12},
  saveBtnTxt: {color: '#fff', fontSize: 18, fontWeight: '700'},
  recordBtn: {backgroundColor: '#2a2a4a', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12},
  recordBtnTxt: {color: '#e0e0e0', fontSize: 18, fontWeight: '600'},
  timer: {fontSize: 48, fontWeight: '700', color: '#4caf50', textAlign: 'center', marginBottom: 24},
  doneText: {color: '#4caf50', fontSize: 16, textAlign: 'center', marginBottom: 16},
});
