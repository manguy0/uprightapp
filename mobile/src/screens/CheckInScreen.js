import React, {useState, useEffect, useRef, useCallback} from 'react';
import {View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Keyboard, AppState} from 'react-native';
import * as api from '../services/api';
import {playAlarmSound, stopAlarmSound, scheduleCheckIn2} from '../services/alarmService';

export default function CheckInScreen({navigation, route}) {
  const goals = route.params?.goals || [];
  const alarmNum = route.params?.alarmNum || 2;
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [keyboardUp, setKeyboardUp] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    playAlarmSound().catch(() => {});
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardUp(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardUp(false));
    // Retry focus — autoFocus can fail from lockscreen
    const timers = [500, 1500, 3000].map(ms =>
      setTimeout(() => inputRef.current?.focus(), ms),
    );
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTimeout(() => inputRef.current?.focus(), 300);
    });
    return () => { showSub.remove(); hideSub.remove(); timers.forEach(clearTimeout); appSub.remove(); };
  }, []);

  const submit = async () => {
    if (code.length !== 6) {
      Alert.alert('Enter the 6-digit code from your PC');
      return;
    }
    setChecking(true);
    try {
      const res = await api.verifyCode(code);
      if (res.valid) {
        await stopAlarmSound().catch(() => {});

        // If this was check-in 1, schedule check-in 2
        if (alarmNum === 2) {
          await scheduleCheckIn2(Date.now()).catch(() => {});
        }

        navigation.replace('Awake', {goals});
      } else {
        Alert.alert('Invalid code', 'Check your PC for the current code');
        setCode('');
      }
    } catch {
      Alert.alert('Error', 'Could not reach server');
    }
    setChecking(false);
  };

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[s.container, keyboardUp && {justifyContent: 'flex-start', paddingTop: 40}]}
      keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Still Awake?</Text>
      <Text style={s.subtitle}>Enter the code from your PC</Text>

      <View style={s.goalsBox}>
        {goals.map((g, i) => (
          <Text key={i} style={s.goal}>→ {g}</Text>
        ))}
      </View>

      <TextInput
        ref={inputRef}
        style={s.codeInput}
        value={code}
        onChangeText={t => setCode(t.replace(/[^0-9]/g, '').slice(0, 6))}
        placeholder="000000"
        placeholderTextColor="#444"
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
        onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({animated: true}), 300)}
      />

      <TouchableOpacity
        style={[s.btn, checking && {opacity: 0.5}]}
        onPress={submit}
        disabled={checking}>
        <Text style={s.btnTxt}>Verify</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {
    flexGrow: 1, backgroundColor: '#0f0f1a', padding: 24,
    justifyContent: 'center', alignItems: 'center',
  },
  title: {fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 8},
  subtitle: {fontSize: 16, color: '#888', marginBottom: 24},
  goalsBox: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 16,
    width: '100%', marginBottom: 24,
  },
  goal: {color: '#e0e0e0', fontSize: 16, paddingVertical: 4},
  codeInput: {
    backgroundColor: '#1a1a2e', borderWidth: 2, borderColor: '#4caf50',
    borderRadius: 12, padding: 16, color: '#4caf50', fontSize: 36,
    fontFamily: 'monospace', fontWeight: '700', textAlign: 'center',
    letterSpacing: 8, width: '100%', marginBottom: 20,
  },
  btn: {
    backgroundColor: '#4caf50', borderRadius: 8, padding: 16,
    width: '100%', alignItems: 'center',
  },
  btnTxt: {color: '#fff', fontSize: 18, fontWeight: '700'},
});
