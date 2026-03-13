import React, {useEffect} from 'react';
import {View, Text, TouchableOpacity, StyleSheet, NativeModules} from 'react-native';

export default function AwakeScreen({navigation, route}) {
  const goals = route.params?.goals || [];
  const alarmType = route.params?.alarmType || 'upright';
  const isStandard = alarmType === 'standard';

  useEffect(() => {
    // Only clear widget for Upright alarms
    if (!isStandard) {
      NativeModules.AlarmModule.updateWidgetState(false, 0, '').catch(() => {});
    }
  }, []);

  return (
    <View style={s.container}>
      <Text style={s.emoji}>☀️</Text>
      <Text style={s.title}>You're Up!</Text>
      <Text style={s.subtitle}>{isStandard ? 'Alarm dismissed' : 'Check-in alarms will follow. Stay awake.'}</Text>

      <View style={s.goalsBox}>
        <Text style={s.goalsLabel}>Today's Goals</Text>
        {goals.map((g, i) => (
          <Text key={i} style={s.goal}>→ {g}</Text>
        ))}
      </View>

      <TouchableOpacity
        style={s.btn}
        onPress={() => navigation.replace('Setup')}>
        <Text style={s.btnTxt}>Back to Home</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#0f0f1a', padding: 24,
    justifyContent: 'center', alignItems: 'center',
  },
  emoji: {fontSize: 64, marginBottom: 16},
  title: {fontSize: 32, fontWeight: '700', color: '#4caf50', marginBottom: 8},
  subtitle: {fontSize: 16, color: '#888', marginBottom: 32, textAlign: 'center'},
  goalsBox: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 20,
    width: '100%', marginBottom: 32,
  },
  goalsLabel: {fontSize: 14, color: '#666', fontWeight: '600', marginBottom: 12, textTransform: 'uppercase'},
  goal: {color: '#e0e0e0', fontSize: 18, paddingVertical: 6},
  btn: {
    backgroundColor: '#2a2a4a', borderRadius: 8, padding: 14,
    paddingHorizontal: 32,
  },
  btnTxt: {color: '#aaa', fontSize: 16, fontWeight: '600'},
});
