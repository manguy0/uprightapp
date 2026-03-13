import React, {useState, useEffect} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, NativeModules, Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as api from '../services/api';

const {AlarmModule} = NativeModules;

const DEFAULTS = {
  serverIP: '192.168.1.210',
  serverPort: '3000',
  checkin1Delay: '15',
  checkin1Variance: '5',
  checkin2Delay: '60',
  checkin2Variance: '10',
};

function formatAlarmTime(ms) {
  if (!ms) return null;
  const d = new Date(Number(ms));
  if (isNaN(d.getTime()) || d.getTime() < Date.now() - 86400000) return null;
  return d.toLocaleString([], {weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: true});
}

export default function SettingsScreen() {
  const [ip, setIp] = useState('');
  const [port, setPort] = useState('');
  const [c1Delay, setC1Delay] = useState('');
  const [c1Var, setC1Var] = useState('');
  const [c2Delay, setC2Delay] = useState('');
  const [c2Var, setC2Var] = useState('');
  const [status, setStatus] = useState('');
  const [sounds, setSounds] = useState([]);
  const [selectedSound, setSelectedSound] = useState('default');
  const [showSounds, setShowSounds] = useState(false);
  const [previewing, setPreviewing] = useState(null);
  const [alarmTimes, setAlarmTimes] = useState({wake: null, checkin1: null, checkin2: null});
  const [kbHeight, setKbHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => setKbHeight(e.endCoordinates.height));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  useEffect(() => {
    (async () => {
      setIp(await AsyncStorage.getItem('serverIP') || DEFAULTS.serverIP);
      setPort(await AsyncStorage.getItem('serverPort') || DEFAULTS.serverPort);
      setC1Delay(await AsyncStorage.getItem('checkin1Delay') || DEFAULTS.checkin1Delay);
      setC1Var(await AsyncStorage.getItem('checkin1Variance') || DEFAULTS.checkin1Variance);
      setC2Delay(await AsyncStorage.getItem('checkin2Delay') || DEFAULTS.checkin2Delay);
      setC2Var(await AsyncStorage.getItem('checkin2Variance') || DEFAULTS.checkin2Variance);
      try {
        const uri = await AlarmModule.getSelectedAlarmSound();
        setSelectedSound(uri);
      } catch {}
      setAlarmTimes({
        wake: formatAlarmTime(await AsyncStorage.getItem('nextAlarm_wake')),
        checkin1: formatAlarmTime(await AsyncStorage.getItem('nextAlarm_checkin1')),
        checkin2: formatAlarmTime(await AsyncStorage.getItem('nextAlarm_checkin2')),
      });
    })();
    return () => { AlarmModule.stopAlarmSound().catch(() => {}); };
  }, []);

  const loadSounds = async () => {
    try {
      const list = await AlarmModule.getAlarmSounds();
      setSounds(list);
      setShowSounds(true);
    } catch {}
  };

  const selectSound = async (uri) => {
    setSelectedSound(uri);
    await AlarmModule.setAlarmSound(uri);
    // Preview — stop any current, play new
    setPreviewing(uri);
    await AlarmModule.previewSound(uri);
    // Auto-stop after 4 seconds
    setTimeout(async () => {
      try { await AlarmModule.stopAlarmSound(); } catch {}
      setPreviewing(null);
    }, 4000);
  };

  const stopPreview = async () => {
    try { await AlarmModule.stopAlarmSound(); } catch {}
    setPreviewing(null);
  };

  const save = async () => {
    await stopPreview();
    await AsyncStorage.setItem('serverIP', ip.trim());
    await AsyncStorage.setItem('serverPort', port.trim());
    await AsyncStorage.setItem('checkin1Delay', c1Delay.trim());
    await AsyncStorage.setItem('checkin1Variance', c1Var.trim());
    await AsyncStorage.setItem('checkin2Delay', c2Delay.trim());
    await AsyncStorage.setItem('checkin2Variance', c2Var.trim());
    setStatus('Saved');
  };

  const test = async () => {
    setStatus('Testing...');
    await save();
    const ok = await api.testConnection();
    setStatus(ok ? 'Connected!' : 'Failed to connect');
  };

  const getSelectedTitle = () => {
    if (selectedSound === 'default') return 'Default alarm';
    const found = sounds.find(s => s.uri === selectedSound);
    return found?.title || 'Custom';
  };

  const renderSoundItem = (item, index) => (
    <TouchableOpacity
      key={index}
      style={[s.soundItem, item.uri === selectedSound && s.soundItemActive]}
      onPress={() => selectSound(item.uri)}>
      <Text style={[s.soundItemTxt, item.uri === selectedSound && s.soundItemTxtActive]}>
        {item.title}
      </Text>
      {previewing === item.uri && <Text style={s.playingIcon}>🔊</Text>}
    </TouchableOpacity>
  );

  return (
    <ScrollView style={s.container} contentContainerStyle={[s.content, kbHeight > 0 && {paddingBottom: kbHeight}]} nestedScrollEnabled keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Settings</Text>

      <Text style={s.section}>Scheduled Alarms</Text>
      <View style={s.alarmTimesBox}>
        <View style={s.alarmTimeRow}>
          <Text style={s.alarmTimeLabel}>Wake</Text>
          <Text style={s.alarmTimeValue}>{alarmTimes.wake || 'Not set'}</Text>
        </View>
        <View style={s.alarmTimeRow}>
          <Text style={s.alarmTimeLabel}>Check-in 1</Text>
          <Text style={s.alarmTimeValue}>{alarmTimes.checkin1 || 'Not set'}</Text>
        </View>
        <View style={s.alarmTimeRow}>
          <Text style={s.alarmTimeLabel}>Check-in 2</Text>
          <Text style={s.alarmTimeValue}>{alarmTimes.checkin2 || 'Not set'}</Text>
        </View>
      </View>

      <Text style={s.section}>Server</Text>
      <Text style={s.label}>PC Server IP</Text>
      <TextInput style={s.input} value={ip} onChangeText={setIp} placeholder={DEFAULTS.serverIP} placeholderTextColor="#666" />
      <Text style={s.label}>Port</Text>
      <TextInput style={s.input} value={port} onChangeText={setPort} placeholder={DEFAULTS.serverPort} placeholderTextColor="#666" keyboardType="numeric" />
      <TouchableOpacity onPress={test} style={s.btn}>
        <Text style={s.btnTxt}>Test Connection</Text>
      </TouchableOpacity>

      <Text style={s.section}>Alarm Sound</Text>
      <TouchableOpacity style={s.soundPicker} onPress={() => showSounds ? (setShowSounds(false), stopPreview()) : loadSounds()}>
        <Text style={s.soundLabel}>{getSelectedTitle()}</Text>
        <Text style={s.soundArrow}>{showSounds ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {showSounds && (
        <View style={s.soundListContainer}>
          <ScrollView nestedScrollEnabled style={s.soundFlatList}>
            {sounds.map((item, i) => renderSoundItem(item, i))}
          </ScrollView>
          <TouchableOpacity style={[s.btn, {margin: 8}]} onPress={() => { setShowSounds(false); stopPreview(); }}>
            <Text style={s.btnTxt}>Done</Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={s.section}>Check-in 1 (after wake alarm)</Text>
      <Text style={s.label}>Delay (minutes)</Text>
      <TextInput style={s.input} value={c1Delay} onChangeText={setC1Delay} placeholder={DEFAULTS.checkin1Delay} placeholderTextColor="#666" keyboardType="numeric" />
      <Text style={s.label}>Random variance ± (minutes)</Text>
      <TextInput style={s.input} value={c1Var} onChangeText={setC1Var} placeholder={DEFAULTS.checkin1Variance} placeholderTextColor="#666" keyboardType="numeric" />
      <Text style={s.hint}>Range: {Math.max(0, (parseInt(c1Delay) || 15) - (parseInt(c1Var) || 5))}–{(parseInt(c1Delay) || 15) + (parseInt(c1Var) || 5)} min</Text>

      <Text style={s.section}>Check-in 2 (after check-in 1)</Text>
      <Text style={s.label}>Delay (minutes)</Text>
      <TextInput style={s.input} value={c2Delay} onChangeText={setC2Delay} placeholder={DEFAULTS.checkin2Delay} placeholderTextColor="#666" keyboardType="numeric" />
      <Text style={s.label}>Random variance ± (minutes)</Text>
      <TextInput style={s.input} value={c2Var} onChangeText={setC2Var} placeholder={DEFAULTS.checkin2Variance} placeholderTextColor="#666" keyboardType="numeric" />
      <Text style={s.hint}>Range: {Math.max(0, (parseInt(c2Delay) || 60) - (parseInt(c2Var) || 10))}–{(parseInt(c2Delay) || 60) + (parseInt(c2Var) || 10)} min</Text>

      <TouchableOpacity onPress={save} style={[s.btn, {backgroundColor: '#4caf50'}]}>
        <Text style={s.btnTxt}>Save All</Text>
      </TouchableOpacity>

      {status ? <Text style={s.status}>{status}</Text> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#0f0f1a'},
  content: {padding: 24, paddingBottom: 60},
  title: {fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 24},
  section: {fontSize: 18, fontWeight: '700', color: '#4caf50', marginTop: 20, marginBottom: 12},
  label: {fontSize: 14, color: '#aaa', marginBottom: 6, fontWeight: '600'},
  input: {
    backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 8, padding: 12, color: '#e0e0e0', fontSize: 16, marginBottom: 12,
  },
  hint: {color: '#666', fontSize: 13, marginBottom: 12, marginTop: -8},
  btn: {backgroundColor: '#2a2a4a', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 12},
  btnTxt: {color: '#fff', fontSize: 16, fontWeight: '600'},
  status: {color: '#4caf50', textAlign: 'center', fontSize: 16, marginTop: 8},
  soundPicker: {
    backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 8, padding: 14, flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 12,
  },
  soundLabel: {color: '#e0e0e0', fontSize: 16},
  soundArrow: {color: '#666'},
  soundListContainer: {
    backgroundColor: '#1a1a2e', borderRadius: 8, borderWidth: 1,
    borderColor: '#2a2a4a', marginBottom: 12,
  },
  soundFlatList: {maxHeight: 350},
  soundItem: {
    padding: 14, borderBottomWidth: 1, borderBottomColor: '#2a2a4a',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  soundItemActive: {backgroundColor: '#1a3a1a'},
  soundItemTxt: {color: '#e0e0e0', fontSize: 15, flex: 1},
  soundItemTxtActive: {color: '#4caf50', fontWeight: '600'},
  playingIcon: {fontSize: 16, marginLeft: 8},
  alarmTimesBox: {
    backgroundColor: '#1a1a2e', borderRadius: 8, borderWidth: 1,
    borderColor: '#2a2a4a', padding: 12, marginBottom: 12,
  },
  alarmTimeRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 6,
  },
  alarmTimeLabel: {color: '#aaa', fontSize: 15},
  alarmTimeValue: {color: '#e0e0e0', fontSize: 15, fontWeight: '600'},
});
