import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  SERVER_IP: 'serverIP',
  SERVER_PORT: 'serverPort',
  WAKE_TIME: 'wakeTime',
  ALARM_STATE: 'alarmState',
};

export async function getServerIP() {
  return (await AsyncStorage.getItem(KEYS.SERVER_IP)) || '192.168.1.100';
}

export async function setServerIP(ip) {
  await AsyncStorage.setItem(KEYS.SERVER_IP, ip);
}

export async function getServerPort() {
  return (await AsyncStorage.getItem(KEYS.SERVER_PORT)) || '3000';
}

export async function setServerPort(port) {
  await AsyncStorage.setItem(KEYS.SERVER_PORT, String(port));
}

export async function getAlarmState() {
  const raw = await AsyncStorage.getItem(KEYS.ALARM_STATE);
  return raw ? JSON.parse(raw) : null;
}

export async function setAlarmState(state) {
  await AsyncStorage.setItem(KEYS.ALARM_STATE, JSON.stringify(state));
}

export async function clearAlarmState() {
  await AsyncStorage.removeItem(KEYS.ALARM_STATE);
}
