const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const GOALS_FILE = path.join(DATA_DIR, 'goals.json');
const DREAMS_FILE = path.join(DATA_DIR, 'dreams.json');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJSON(file, data) {
  ensureDataDir();
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// Goals
function getGoals() {
  return readJSON(GOALS_FILE, { goals: [], wakeTime: null, date: null });
}

function saveGoals(goals, wakeTime) {
  writeJSON(GOALS_FILE, {
    goals,
    wakeTime,
    date: new Date().toISOString().split('T')[0]
  });
}

// Dreams
function getDreams() {
  return readJSON(DREAMS_FILE, []);
}

function saveDream(entry) {
  const dreams = getDreams();
  dreams.push({
    ...entry,
    timestamp: new Date().toISOString()
  });
  writeJSON(DREAMS_FILE, dreams);
}

function setDreams(dreams) {
  writeJSON(DREAMS_FILE, dreams);
}

// Alarm state
const DEFAULT_STATE = {
  phase: 'idle',
  alarm1DismissedAt: null,
  alarm2DismissedAt: null,
  alarm3DismissedAt: null,
  challengeCompleted: false
};

function getState() {
  return readJSON(STATE_FILE, { ...DEFAULT_STATE });
}

function updateState(updates) {
  const state = getState();
  Object.assign(state, updates);
  writeJSON(STATE_FILE, state);
  return state;
}

function resetState() {
  writeJSON(STATE_FILE, { ...DEFAULT_STATE });
  return { ...DEFAULT_STATE };
}

module.exports = {
  getGoals, saveGoals,
  getDreams, saveDream, setDreams,
  getState, updateState, resetState
};
