import React, {useState, useEffect, useCallback} from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, Switch,
  StyleSheet, Alert,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {getAlarmConfigs, toggleAlarmEnabled} from '../services/alarmConfigService';
import {scheduleStandardAlarm, cancelStandardAlarm, scheduleWakeAlarm, cancelAllAlarms, canScheduleExactAlarms, openExactAlarmSettings} from '../services/alarmService';
import * as api from '../services/api';

const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function SetupScreen({navigation}) {
  const [configs, setConfigs] = useState([]);
  const [showTest, setShowTest] = useState(false);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{flexDirection: 'row', gap: 16}}>
          <TouchableOpacity onPress={() => navigation.navigate('DreamJournal')}>
            <Text style={{color: '#aaa', fontSize: 20}}>📖</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
            <Text style={{color: '#aaa', fontSize: 20}}>⚙</Text>
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation]);

  const loadConfigs = async () => {
    const data = await getAlarmConfigs();
    setConfigs(data);
  };

  useFocusEffect(useCallback(() => { loadConfigs(); }, []));

  const handleToggle = async (config, val) => {
    const canSchedule = await canScheduleExactAlarms();
    if (val && !canSchedule) {
      Alert.alert('Permission needed', 'Exact alarm permission required.', [
        {text: 'Open Settings', onPress: () => openExactAlarmSettings()},
        {text: 'Cancel', style: 'cancel'},
      ]);
      return;
    }

    await toggleAlarmEnabled(config.id, val);
    if (val) {
      if (config.type === 'standard') {
        await scheduleStandardAlarm(config).catch(() => {});
      } else {
        // Upright alarm — schedule wake + notify server
        try {
          const goals = config.goals || [];
          await api.saveGoals(goals, config.time);
          await scheduleWakeAlarm(config.time);
        } catch {}
      }
    } else {
      if (config.type === 'standard') {
        await cancelStandardAlarm(config).catch(() => {});
      } else {
        await cancelAllAlarms().catch(() => {});
        await api.updatePhase('idle').catch(() => {});
      }
    }
    loadConfigs();
  };

  const formatDays = (days) => {
    if (!days || !days.length) return 'One-shot';
    if (days.length === 7) return 'Every day';
    if (JSON.stringify(days) === JSON.stringify([1,2,3,4,5])) return 'Weekdays';
    if (JSON.stringify(days) === JSON.stringify([0,6])) return 'Weekends';
    return days.map(d => DAY_SHORT[d]).join(' ');
  };

  const getFilteredGoals = () => {
    const rise = configs.find(c => c.type === 'upright');
    const goals = rise?.goals?.filter(Boolean);
    return goals?.length ? goals : ['Test goal'];
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {configs.length === 0 ? (
        <View style={s.emptyBox}>
          <Text style={s.emptyText}>No alarms set</Text>
          <Text style={s.emptyHint}>Tap + to add an alarm</Text>
        </View>
      ) : (
        configs.map(config => (
          <TouchableOpacity
            key={config.id}
            style={s.card}
            onPress={() => navigation.navigate('AlarmEdit', {config})}>
            <View style={s.cardTop}>
              <View style={s.cardLeft}>
                <Text style={s.cardTime}>{config.time}</Text>
                <View style={[s.badge, config.type === 'upright' ? s.badgeUpright : s.badgeStd]}>
                  <Text style={s.badgeTxt}>{config.type === 'upright' ? 'Upright' : 'Standard'}</Text>
                </View>
              </View>
              <Switch
                value={config.enabled}
                onValueChange={(val) => handleToggle(config, val)}
                trackColor={{false: '#2a2a4a', true: '#2a5a2a'}}
                thumbColor={config.enabled ? '#4caf50' : '#666'}
              />
            </View>
            {config.label ? <Text style={s.cardLabel}>{config.label}</Text> : null}
            <Text style={s.cardDays}>{formatDays(config.days)}</Text>
            {config.type === 'standard' && config.dismissType === 'game' && (
              <Text style={s.cardExtra}>Dismiss: Game</Text>
            )}
          </TouchableOpacity>
        ))
      )}

      <TouchableOpacity
        style={s.addBtn}
        onPress={() => navigation.navigate('AlarmEdit', {})}>
        <Text style={s.addTxt}>+ Add Alarm</Text>
      </TouchableOpacity>

      {/* Collapsible test section */}
      <TouchableOpacity onPress={() => setShowTest(!showTest)} style={s.testToggle}>
        <Text style={s.testToggleTxt}>{showTest ? '▾ Hide Testing' : '▸ Testing'}</Text>
      </TouchableOpacity>
      {showTest && (
        <View>
          <TouchableOpacity
            onPress={() => navigation.navigate('Alarm', {goals: getFilteredGoals(), alarmType: 'upright'})}
            style={[s.testBtn, {backgroundColor: '#e74c3c'}]}>
            <Text style={s.testBtnTxt}>Test Alarm (Upright)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Alarm', {goals: getFilteredGoals(), alarmType: 'standard', dismissType: 'game'})}
            style={[s.testBtn, {backgroundColor: '#e67e22', marginTop: 8}]}>
            <Text style={s.testBtnTxt}>Test Alarm (Standard+Game)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Alarm', {goals: [], alarmType: 'standard', dismissType: 'simple'})}
            style={[s.testBtn, {backgroundColor: '#9b59b6', marginTop: 8}]}>
            <Text style={s.testBtnTxt}>Test Alarm (Standard+Simple)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={async () => {
              try { await api.updatePhase('alarm2_fired'); } catch {}
              navigation.navigate('CheckIn', {goals: getFilteredGoals(), alarmNum: 2});
            }}
            style={[s.testBtn, {backgroundColor: '#3498db', marginTop: 8}]}>
            <Text style={s.testBtnTxt}>Test Check-In</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#0f0f1a'},
  content: {padding: 24, paddingBottom: 60},
  emptyBox: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 32,
    alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#2a2a4a',
  },
  emptyText: {color: '#666', fontSize: 18, fontWeight: '600'},
  emptyHint: {color: '#444', fontSize: 14, marginTop: 8},
  card: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 16,
    marginBottom: 12, borderWidth: 1, borderColor: '#2a2a4a',
  },
  cardTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  cardLeft: {flexDirection: 'row', alignItems: 'center', gap: 12},
  cardTime: {fontSize: 32, fontWeight: '700', color: '#fff'},
  badge: {borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3},
  badgeStd: {backgroundColor: '#2a4a2a'},
  badgeUpright: {backgroundColor: '#3a2a4a'},
  badgeTxt: {color: '#fff', fontSize: 12, fontWeight: '700'},
  cardLabel: {color: '#aaa', fontSize: 14, marginTop: 4},
  cardDays: {color: '#666', fontSize: 13, marginTop: 4},
  cardExtra: {color: '#555', fontSize: 12, marginTop: 2},
  addBtn: {
    backgroundColor: '#2a2a4a', borderRadius: 12, padding: 16,
    alignItems: 'center', marginTop: 8, marginBottom: 16,
  },
  addTxt: {color: '#aaa', fontSize: 16, fontWeight: '600'},
  testToggle: {padding: 12, alignItems: 'center'},
  testToggleTxt: {color: '#666', fontSize: 14, fontWeight: '600'},
  testBtn: {borderRadius: 8, padding: 14, alignItems: 'center'},
  testBtnTxt: {color: '#fff', fontSize: 16, fontWeight: '700'},
});
