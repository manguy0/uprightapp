import React, {useState, useEffect} from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import TicTacToe from '../components/TicTacToe';
import {playAlarmSound, stopAlarmSound, scheduleCheckIn1, rescheduleNextOccurrence} from '../services/alarmService';
import * as api from '../services/api';

export default function AlarmScreen({navigation, route}) {
  const goals = route.params?.goals || [];
  const alarmType = route.params?.alarmType || 'upright';
  const dismissType = route.params?.dismissType || 'game';
  const alarmConfig = route.params?.alarmConfig;
  const [time, setTime] = useState('');

  const isStandard = alarmType === 'standard';
  const isSimple = isStandard && dismissType === 'simple';

  useEffect(() => {
    playAlarmSound().catch(() => {});

    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const onDismiss = async () => {
    await stopAlarmSound().catch(() => {});

    if (isStandard) {
      // Reschedule next occurrence if recurring
      if (alarmConfig) {
        await rescheduleNextOccurrence(alarmConfig).catch(() => {});
      }
      navigation.replace('Dream', {goals, alarmType: 'standard'});
    } else {
      // Upright flow
      const now = Date.now();
      await scheduleCheckIn1(now).catch(() => {});
      await api.updatePhase('dream_log').catch(() => {});
      navigation.replace('Dream', {goals, alarmType: 'upright'});
    }
  };

  return (
    <View style={s.container}>
      <Text style={s.time}>{time}</Text>
      <Text style={s.label}>WAKE UP</Text>

      {goals.length > 0 && (
        <View style={s.goalsBox}>
          {goals.map((g, i) => (
            <Text key={i} style={s.goal}>→ {g}</Text>
          ))}
        </View>
      )}

      {isSimple ? (
        <>
          <Text style={s.instruction}>Tap to dismiss</Text>
          <TouchableOpacity style={s.dismissBtn} onPress={onDismiss}>
            <Text style={s.dismissTxt}>Dismiss</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={s.instruction}>Win tic-tac-toe to dismiss</Text>
          <TicTacToe onWin={onDismiss} />
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#0f0f1a', padding: 24,
    justifyContent: 'center', alignItems: 'center',
  },
  time: {fontSize: 64, fontWeight: '700', color: '#fff'},
  label: {fontSize: 20, color: '#e74c3c', fontWeight: '700', letterSpacing: 4, marginBottom: 16},
  goalsBox: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 16,
    width: '100%', marginBottom: 20,
  },
  goal: {color: '#e0e0e0', fontSize: 16, paddingVertical: 4},
  instruction: {color: '#888', fontSize: 14, marginBottom: 12},
  dismissBtn: {
    backgroundColor: '#4caf50', borderRadius: 12, padding: 20,
    paddingHorizontal: 60, marginTop: 12,
  },
  dismissTxt: {color: '#fff', fontSize: 22, fontWeight: '700'},
});
