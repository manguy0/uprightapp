import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'alarmConfigs';

export async function getAlarmConfigs() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function saveAll(configs) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(configs));
}

export async function saveAlarmConfig(config) {
  const configs = await getAlarmConfigs();
  const idx = configs.findIndex(c => c.id === config.id);
  if (idx >= 0) {
    configs[idx] = config;
  } else {
    // Auto-assign numId
    if (!config.numId) {
      const maxNum = configs.reduce((m, c) => Math.max(m, c.numId || 0), 99);
      config.numId = maxNum + 1;
    }
    configs.push(config);
  }
  await saveAll(configs);
  return config;
}

export async function deleteAlarmConfig(id) {
  const configs = await getAlarmConfigs();
  await saveAll(configs.filter(c => c.id !== id));
}

export async function getConfigByNumId(numId) {
  const configs = await getAlarmConfigs();
  return configs.find(c => c.numId === numId) || null;
}

export async function toggleAlarmEnabled(id, enabled) {
  const configs = await getAlarmConfigs();
  const config = configs.find(c => c.id === id);
  if (config) {
    config.enabled = enabled;
    await saveAll(configs);
  }
  return config;
}
