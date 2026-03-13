import {NativeModules} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getAlarmConfigs, saveAlarmConfig} from './alarmConfigService';

const {AlarmModule} = NativeModules;

const STANDARD_REQUEST_CODE_BASE = 8000;

export const ALARM_IDS = {
  WAKE: 1,
  CHECKIN_1: 2,
  CHECKIN_2: 3,
};

async function getTimingConfig() {
  const c1Delay = parseInt(await AsyncStorage.getItem('checkin1Delay')) || 15;
  const c1Var = parseInt(await AsyncStorage.getItem('checkin1Variance')) || 5;
  const c2Delay = parseInt(await AsyncStorage.getItem('checkin2Delay')) || 60;
  const c2Var = parseInt(await AsyncStorage.getItem('checkin2Variance')) || 10;
  return {c1Delay, c1Var, c2Delay, c2Var};
}

export async function scheduleWakeAlarm(wakeTimeStr) {
  const [hours, minutes] = wakeTimeStr.split(':').map(Number);
  const now = new Date();
  const trigger = new Date();
  trigger.setHours(hours, minutes, 0, 0);
  if (trigger <= now) {
    trigger.setDate(trigger.getDate() + 1);
  }
  await AsyncStorage.setItem('nextAlarm_wake', String(trigger.getTime()));
  await AlarmModule.updateWidgetState(true, trigger.getTime(), 'upright');
  return AlarmModule.scheduleAlarm(ALARM_IDS.WAKE, trigger.getTime());
}

export async function scheduleCheckIn1(baseTime) {
  const {c1Delay, c1Var} = await getTimingConfig();
  const delay = (c1Delay + (Math.random() * 2 - 1) * c1Var) * 60 * 1000;
  const trigger = baseTime + delay;
  await AsyncStorage.setItem('nextAlarm_checkin1', String(trigger));
  return AlarmModule.scheduleAlarm(ALARM_IDS.CHECKIN_1, trigger);
}

export async function scheduleCheckIn2(baseTime) {
  const {c2Delay, c2Var} = await getTimingConfig();
  const delay = (c2Delay + (Math.random() * 2 - 1) * c2Var) * 60 * 1000;
  const trigger = baseTime + delay;
  await AsyncStorage.setItem('nextAlarm_checkin2', String(trigger));
  return AlarmModule.scheduleAlarm(ALARM_IDS.CHECKIN_2, trigger);
}

export async function cancelAlarm(alarmId) {
  return AlarmModule.cancelAlarm(alarmId);
}

export async function cancelAllAlarms() {
  await AlarmModule.cancelAlarm(ALARM_IDS.WAKE);
  await AlarmModule.cancelAlarm(ALARM_IDS.CHECKIN_1);
  await AlarmModule.cancelAlarm(ALARM_IDS.CHECKIN_2);
  await AlarmModule.updateWidgetState(false, 0, '');
  await cancelAllStandardAlarms();
}

export async function playAlarmSound() {
  return AlarmModule.playAlarmSound();
}

export async function stopAlarmSound() {
  return AlarmModule.stopAlarmSound();
}

export async function canScheduleExactAlarms() {
  return AlarmModule.canScheduleExactAlarms();
}

export async function openExactAlarmSettings() {
  return AlarmModule.openExactAlarmSettings();
}

// --- Standard alarm functions ---

export function getNextOccurrence(days, timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  const now = new Date();

  if (!days || days.length === 0) {
    // One-shot: today if future, else tomorrow
    const target = new Date();
    target.setHours(h, m, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    return target.getTime();
  }

  // Find soonest day in days array
  const currentDay = now.getDay();
  const currentTime = now.getHours() * 60 + now.getMinutes();
  const targetTime = h * 60 + m;

  let bestOffset = Infinity;
  for (const day of days) {
    let offset = day - currentDay;
    if (offset < 0) offset += 7;
    if (offset === 0 && currentTime >= targetTime) offset = 7;
    if (offset < bestOffset) bestOffset = offset;
  }

  const target = new Date();
  target.setDate(target.getDate() + bestOffset);
  target.setHours(h, m, 0, 0);
  return target.getTime();
}

export async function scheduleStandardAlarm(config) {
  const triggerMs = getNextOccurrence(config.days, config.time);
  const alarmId = STANDARD_REQUEST_CODE_BASE + config.numId;
  await AlarmModule.scheduleAlarm(alarmId, triggerMs);
  await updateWidgetToNextAlarm();
}

async function updateWidgetToNextAlarm() {
  // Find the nearest enabled alarm across all configs
  const configs = await getAlarmConfigs();
  let nearest = null;
  let nearestType = '';
  for (const c of configs) {
    if (!c.enabled) continue;
    let t;
    if (c.type === 'upright') {
      const stored = await AsyncStorage.getItem('nextAlarm_wake');
      t = stored ? Number(stored) : null;
    } else {
      t = getNextOccurrence(c.days, c.time);
    }
    if (t && t > Date.now() && (!nearest || t < nearest)) {
      nearest = t;
      nearestType = c.type;
    }
  }
  if (nearest) {
    await AlarmModule.updateWidgetState(true, nearest, nearestType);
  } else {
    await AlarmModule.updateWidgetState(false, 0, '');
  }
}

export async function rescheduleNextOccurrence(config) {
  if (!config.days || config.days.length === 0) {
    // One-shot: disable after firing
    config.enabled = false;
    await saveAlarmConfig(config);
    return;
  }
  return scheduleStandardAlarm(config);
}

export async function cancelStandardAlarm(config) {
  const alarmId = STANDARD_REQUEST_CODE_BASE + config.numId;
  return AlarmModule.cancelAlarm(alarmId);
}

export async function cancelAllStandardAlarms() {
  const configs = await getAlarmConfigs();
  for (const c of configs) {
    if (c.type === 'standard' && c.enabled) {
      await cancelStandardAlarm(c).catch(() => {});
    }
  }
}
