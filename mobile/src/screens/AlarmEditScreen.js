import React, {useState, useEffect} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, Keyboard,
} from 'react-native';
import {saveAlarmConfig, deleteAlarmConfig, getAlarmConfigs} from '../services/alarmConfigService';
import {scheduleStandardAlarm, cancelStandardAlarm, scheduleWakeAlarm, cancelAllAlarms} from '../services/alarmService';
import * as api from '../services/api';

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function AlarmEditScreen({navigation, route}) {
  const existing = route.params?.config;
  const [type, setType] = useState(existing?.type || 'standard');
  const [label, setLabel] = useState(existing?.label || '');
  const [time, setTime] = useState(existing?.time || '08:00');
  const [days, setDays] = useState(existing?.days || []);
  const [dismissType, setDismissType] = useState(existing?.dismissType || 'simple');
  const [goals, setGoals] = useState(existing?.goals || ['']);
  const [hasUpright, setHasUpright] = useState(false);
  const [kbHeight, setKbHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => setKbHeight(e.endCoordinates.height));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  useEffect(() => {
    (async () => {
      const configs = await getAlarmConfigs();
      const riseExists = configs.some(c => c.type === 'upright' && c.id !== existing?.id);
      setHasUpright(riseExists);
    })();
  }, []);

  const toggleDay = (d) => {
    setDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort());
  };

  const updateGoal = (i, text) => {
    const next = [...goals];
    next[i] = text;
    setGoals(next);
  };

  const save = async () => {
    if (!time.match(/^\d{1,2}:\d{2}$/)) {
      Alert.alert('Invalid time format (HH:MM)');
      return;
    }

    if (type === 'upright') {
      const filtered = goals.map(g => g.trim()).filter(Boolean);
      if (!filtered.length) {
        Alert.alert('Add at least one goal');
        return;
      }
    }

    const config = {
      id: existing?.id || String(Date.now()),
      type,
      label,
      time,
      days,
      enabled: existing?.enabled !== undefined ? existing.enabled : true,
      dismissType: type === 'standard' ? dismissType : undefined,
      goals: type === 'upright' ? goals.map(g => g.trim()).filter(Boolean) : undefined,
      numId: existing?.numId,
    };

    const saved = await saveAlarmConfig(config);

    if (saved.enabled) {
      if (type === 'standard') {
        await scheduleStandardAlarm(saved).catch(() => {});
      } else {
        // RISE: schedule wake alarm + sync goals to server + update widget
        const goals = saved.goals || [];
        await api.saveGoals(goals, saved.time).catch(() => {});
        await scheduleWakeAlarm(saved.time).catch(() => {});
      }
    }

    navigation.goBack();
  };

  const remove = () => {
    if (!existing) return;
    Alert.alert('Delete alarm?', '', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        if (existing.type === 'standard') {
          await cancelStandardAlarm(existing).catch(() => {});
        } else {
          await cancelAllAlarms().catch(() => {});
          await api.updatePhase('idle').catch(() => {});
        }
        await deleteAlarmConfig(existing.id);
        navigation.goBack();
      }},
    ]);
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={[s.content, kbHeight > 0 && {paddingBottom: kbHeight}]} keyboardShouldPersistTaps="handled">
      {/* Type selector */}
      <Text style={s.label}>Type</Text>
      <View style={s.typeRow}>
        <TouchableOpacity
          style={[s.typeBtn, type === 'standard' && s.typeBtnActive]}
          onPress={() => setType('standard')}>
          <Text style={[s.typeTxt, type === 'standard' && s.typeTxtActive]}>Standard</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.typeBtn, type === 'upright' && s.typeBtnActiveUpright, (hasUpright && type !== 'upright') && {opacity: 0.3}]}
          onPress={() => !hasUpright && setType('upright')}
          disabled={hasUpright && type !== 'upright'}>
          <Text style={[s.typeTxt, type === 'upright' && s.typeTxtActive]}>Upright</Text>
        </TouchableOpacity>
      </View>
      {hasUpright && type !== 'upright' && (
        <Text style={s.hint}>Only 1 Upright alarm allowed</Text>
      )}

      {/* Time */}
      <Text style={s.label}>Time</Text>
      <TextInput
        style={s.input} value={time}
        onChangeText={(t) => {
          // Strip non-digits, auto-insert colon after 2 digits
          const digits = t.replace(/[^0-9]/g, '').slice(0, 4);
          if (digits.length <= 2) setTime(digits);
          else setTime(digits.slice(0, 2) + ':' + digits.slice(2));
        }}
        placeholder="08:00" placeholderTextColor="#666"
        keyboardType="number-pad"
        maxLength={5}
      />

      {/* Label */}
      <Text style={s.label}>Label (optional)</Text>
      <TextInput
        style={s.input} value={label} onChangeText={setLabel}
        placeholder="e.g. Work alarm" placeholderTextColor="#666"
      />

      {/* Days */}
      <Text style={s.label}>Repeat</Text>
      <View style={s.daysRow}>
        {DAY_LABELS.map((d, i) => (
          <TouchableOpacity
            key={i}
            style={[s.dayBtn, days.includes(i) && s.dayBtnActive]}
            onPress={() => toggleDay(i)}>
            <Text style={[s.dayTxt, days.includes(i) && s.dayTxtActive]}>{d}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {days.length === 0 && <Text style={s.hint}>One-shot (no repeat)</Text>}

      {/* Standard: dismiss type */}
      {type === 'standard' && (
        <>
          <Text style={s.label}>Dismiss Method</Text>
          <View style={s.typeRow}>
            <TouchableOpacity
              style={[s.typeBtn, dismissType === 'simple' && s.typeBtnActive]}
              onPress={() => setDismissType('simple')}>
              <Text style={[s.typeTxt, dismissType === 'simple' && s.typeTxtActive]}>Simple</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.typeBtn, dismissType === 'game' && s.typeBtnActive]}
              onPress={() => setDismissType('game')}>
              <Text style={[s.typeTxt, dismissType === 'game' && s.typeTxtActive]}>Game</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* RISE: goals */}
      {type === 'upright' && (
        <>
          <Text style={s.label}>Goals</Text>
          {goals.map((g, i) => (
            <View key={i} style={s.goalRow}>
              <TextInput
                style={[s.input, {flex: 1, marginBottom: 0}]}
                value={g} onChangeText={t => updateGoal(i, t)}
                placeholder="Enter a goal..." placeholderTextColor="#666"
              />
              {goals.length > 1 && (
                <TouchableOpacity onPress={() => setGoals(goals.filter((_, idx) => idx !== i))} style={s.removeBtn}>
                  <Text style={s.removeTxt}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
          <TouchableOpacity onPress={() => setGoals([...goals, ''])} style={s.addBtn}>
            <Text style={s.addTxt}>+ Add Goal</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity onPress={save} style={s.saveBtn}>
        <Text style={s.saveBtnTxt}>Save</Text>
      </TouchableOpacity>

      {existing && (
        <TouchableOpacity onPress={remove} style={s.deleteBtn}>
          <Text style={s.deleteTxt}>Delete Alarm</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#0f0f1a'},
  content: {padding: 24, paddingBottom: 60},
  label: {fontSize: 16, color: '#aaa', marginBottom: 8, fontWeight: '600', marginTop: 16},
  input: {
    backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 8, padding: 12, color: '#e0e0e0', fontSize: 16, marginBottom: 12,
  },
  typeRow: {flexDirection: 'row', gap: 8, marginBottom: 8},
  typeBtn: {
    flex: 1, backgroundColor: '#1a1a2e', borderWidth: 1, borderColor: '#2a2a4a',
    borderRadius: 8, padding: 14, alignItems: 'center',
  },
  typeBtnActive: {backgroundColor: '#2a4a2a', borderColor: '#4caf50'},
  typeBtnActiveUpright: {backgroundColor: '#3a2a4a', borderColor: '#9c27b0'},
  typeTxt: {color: '#888', fontSize: 16, fontWeight: '600'},
  typeTxtActive: {color: '#fff'},
  hint: {color: '#666', fontSize: 13, marginBottom: 8},
  daysRow: {flexDirection: 'row', gap: 6, marginBottom: 8},
  dayBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#1a1a2e',
    borderWidth: 1, borderColor: '#2a2a4a', justifyContent: 'center', alignItems: 'center',
  },
  dayBtnActive: {backgroundColor: '#2a4a2a', borderColor: '#4caf50'},
  dayTxt: {color: '#888', fontSize: 14, fontWeight: '700'},
  dayTxtActive: {color: '#fff'},
  goalRow: {flexDirection: 'row', gap: 8, marginBottom: 8, alignItems: 'center'},
  removeBtn: {backgroundColor: '#e74c3c', borderRadius: 8, padding: 12},
  removeTxt: {color: '#fff', fontWeight: '700'},
  addBtn: {
    backgroundColor: '#2a2a4a', borderRadius: 8, padding: 12,
    alignItems: 'center', marginTop: 4, marginBottom: 16,
  },
  addTxt: {color: '#aaa', fontWeight: '600'},
  saveBtn: {backgroundColor: '#4caf50', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 16},
  saveBtnTxt: {color: '#fff', fontSize: 18, fontWeight: '700'},
  deleteBtn: {alignItems: 'center', padding: 16, marginTop: 12},
  deleteTxt: {color: '#e74c3c', fontSize: 16, fontWeight: '600'},
});
