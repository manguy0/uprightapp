import AsyncStorage from '@react-native-async-storage/async-storage';
import defaultConfig from '../config';

async function getBaseUrl() {
  const ip = await AsyncStorage.getItem('serverIP') || defaultConfig.pcServerIP;
  const port = await AsyncStorage.getItem('serverPort') || defaultConfig.pcServerPort;
  return `http://${ip}:${port}`;
}

async function request(path, options = {}) {
  const base = await getBaseUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const res = await fetch(`${base}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    ...options,
  });
  clearTimeout(timeout);
  return res.json();
}

export async function getGoals() {
  return request('/goals');
}

export async function saveGoals(goals, wakeTime) {
  return request('/goals', {
    method: 'POST',
    body: JSON.stringify({ goals, wakeTime }),
  });
}

export async function getStatus() {
  return request('/status');
}

export async function updatePhase(phase) {
  return request('/status/phase', {
    method: 'POST',
    body: JSON.stringify({ phase }),
  });
}

export async function verifyCode(code) {
  return request('/code/verify', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

const LOCAL_DREAMS_KEY = 'localDreams';

async function getLocalDreams() {
  const raw = await AsyncStorage.getItem(LOCAL_DREAMS_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function saveLocalDreams(dreams) {
  await AsyncStorage.setItem(LOCAL_DREAMS_KEY, JSON.stringify(dreams));
}

async function syncLocalDreamsToServer() {
  const local = await getLocalDreams();
  if (!local.length) return;
  try {
    for (const d of local) {
      await request('/dream', {
        method: 'POST',
        body: JSON.stringify({ type: d.type, content: d.content }),
      });
    }
    await AsyncStorage.removeItem(LOCAL_DREAMS_KEY);
  } catch {}
}

export async function saveDream(type, content) {
  // Save locally first
  const local = await getLocalDreams();
  local.push({ type, content, timestamp: Date.now() });
  await saveLocalDreams(local);
  // Fire-and-forget sync attempt
  syncLocalDreamsToServer().catch(() => {});
}

export async function getDreams() {
  // Always return local entries immediately
  return (await getLocalDreams()).map(d => ({ ...d, _local: true }));
}

export async function getDreamsWithSync() {
  try {
    await syncLocalDreamsToServer();
    const serverDreams = await request('/dream');
    return { source: 'server', data: serverDreams };
  } catch {
    return null; // offline, caller keeps local data
  }
}

export async function deleteDream(index) {
  // Only works when online; local-only entries can't be deleted by server index
  return request(`/dream/${index}`, { method: 'DELETE' });
}

export async function deleteLocalDream(timestamp) {
  const local = await getLocalDreams();
  await saveLocalDreams(local.filter(d => d.timestamp !== timestamp));
}

export async function testConnection() {
  try {
    const base = await getBaseUrl();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${base}/status`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}
