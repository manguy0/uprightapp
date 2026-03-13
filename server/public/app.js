// --- Clock ---
function updateClock() {
  const now = new Date();
  document.getElementById('clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
setInterval(updateClock, 1000);
updateClock();

// --- State polling ---
let currentPhase = 'idle';

async function pollStatus() {
  try {
    const res = await fetch('/status');
    const data = await res.json();
    currentPhase = data.phase;
    updateStatusBadge(data.phase);
    updateGoals(data.goals);
    updateChallengeVisibility(data.phase, data.challengeCompleted);
  } catch { /* server unreachable */ }
}

function updateStatusBadge(phase) {
  const badge = document.getElementById('statusBadge');
  badge.className = 'status-badge';
  const labels = {
    idle: ['IDLE', 'status-idle'],
    alarm1_armed: ['ARMED', 'status-armed'],
    alarm1_fired: ['ALARM 1 FIRING', 'status-fired'],
    dream_log: ['DREAM LOG', 'status-armed'],
    alarm2_armed: ['CHECK-IN 1 ARMED', 'status-armed'],
    alarm2_fired: ['CHECK-IN 1 FIRING', 'status-fired'],
    alarm3_armed: ['CHECK-IN 2 ARMED', 'status-armed'],
    alarm3_fired: ['CHECK-IN 2 FIRING', 'status-fired'],
    complete: ['COMPLETE', 'status-complete'],
  };
  const [text, cls] = labels[phase] || ['UNKNOWN', 'status-idle'];
  badge.textContent = text;
  badge.classList.add(cls);
}

function updateGoals(goals) {
  const list = document.getElementById('goalsList');
  if (!goals || !goals.length) {
    list.innerHTML = '<li style="color: #666;">No goals set</li>';
    return;
  }
  list.innerHTML = goals.map(g => `<li>${escapeHtml(g)}</li>`).join('');
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function updateChallengeVisibility(phase, challengeCompleted) {
  const challengeCard = document.getElementById('challengeCard');
  const codeCard = document.getElementById('codeCard');
  const needsChallenge = phase === 'alarm2_fired' || phase === 'alarm3_fired';

  if (needsChallenge && challengeCompleted) {
    challengeCard.classList.add('hidden');
    codeCard.classList.remove('hidden');
    pollCode();
  } else if (needsChallenge) {
    challengeCard.classList.remove('hidden');
    codeCard.classList.add('hidden');
    if (!simonActive && !simonReady) showStartButton();
  } else {
    challengeCard.classList.remove('hidden');
    codeCard.classList.add('hidden');
    document.getElementById('simonStatus').textContent =
      phase === 'idle' ? 'Waiting for alarm...' : 'Challenge available during check-ins';
  }
}

setInterval(pollStatus, 2000);
pollStatus();

// --- Code display ---
let codeInterval = null;

async function pollCode() {
  try {
    const res = await fetch('/code');
    const data = await res.json();
    if (data.locked) return;
    document.getElementById('codeDigits').textContent = data.code;
    document.getElementById('codeTimer').textContent = data.remainingSeconds;
  } catch { /* */ }
}

// Poll code every second when visible
setInterval(() => {
  if (!document.getElementById('codeCard').classList.contains('hidden')) {
    pollCode();
  }
}, 1000);

// --- Simon Says Audio ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const SIMON_TONES = {red: 261, green: 329, blue: 415, yellow: 523};

function playTone(color, duration = 0.3) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = SIMON_TONES[color];
  gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// --- Simon Says ---
const COLORS = ['red', 'green', 'blue', 'yellow'];
const SEQUENCE_LENGTH = 5;
const LIGHT_DURATION = 500;
const LIGHT_GAP = 250;

let simonSequence = [];
let playerIndex = 0;
let simonActive = false;
let simonLocked = false; // locked during playback
let simonReady = false; // waiting for user to click Start

function showStartButton() {
  simonReady = true;
  const status = document.getElementById('simonStatus');
  status.innerHTML = '<button id="simonStartBtn" style="padding: 12px 32px; font-size: 1.1rem; background: #4caf50; color: #fff; border: none; border-radius: 8px; cursor: pointer; font-weight: 600;">Start Challenge</button>';
  document.getElementById('simonStartBtn').addEventListener('click', () => {
    startSimon();
  });
}

function startSimon() {
  simonReady = false;
  simonActive = true;
  audioCtx.resume();
  simonSequence = [];
  for (let i = 0; i < SEQUENCE_LENGTH; i++) {
    simonSequence.push(COLORS[Math.floor(Math.random() * 4)]);
  }
  document.getElementById('simonStatus').textContent = 'Watch the pattern...';
  simonLocked = true;
  playSequence();
}

function playSequence() {
  let i = 0;
  const btns = document.querySelectorAll('.simon-btn');

  function lightNext() {
    if (i >= simonSequence.length) {
      simonLocked = false;
      playerIndex = 0;
      document.getElementById('simonStatus').textContent = `Your turn! (0/${simonSequence.length})`;
      return;
    }
    const color = simonSequence[i];
    const btn = document.querySelector(`.simon-btn.${color}`);
    btn.classList.add('lit');
    playTone(color, LIGHT_DURATION / 1000);
    setTimeout(() => {
      btn.classList.remove('lit');
      i++;
      setTimeout(lightNext, LIGHT_GAP);
    }, LIGHT_DURATION);
  }

  setTimeout(lightNext, 600);
}

document.querySelectorAll('.simon-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (!simonActive || simonLocked) return;

    const color = btn.dataset.color;
    btn.classList.add('lit');
    playTone(color, 0.2);
    setTimeout(() => btn.classList.remove('lit'), 200);

    if (color === simonSequence[playerIndex]) {
      playerIndex++;
      document.getElementById('simonStatus').textContent = `Your turn! (${playerIndex}/${simonSequence.length})`;

      if (playerIndex === simonSequence.length) {
        simonActive = false;
        document.getElementById('simonStatus').textContent = 'Challenge complete!';
        fetch('/status/challenge-complete', { method: 'POST' });
      }
    } else {
      document.getElementById('simonStatus').textContent = 'Wrong! Watch again...';
      simonLocked = true;
      playerIndex = 0;
      setTimeout(playSequence, 1000);
    }
  });
});
