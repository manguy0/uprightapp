const express = require('express');
const router = express.Router();
const codeManager = require('../codeManager');
const store = require('../store');

router.get('/', (req, res) => {
  const state = store.getState();
  if (!state.challengeCompleted) {
    return res.json({ locked: true, message: 'Complete the challenge first' });
  }
  res.json(codeManager.getCode());
});

router.post('/verify', (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'code required' });

  const valid = codeManager.verifyCode(code);
  if (valid) {
    const state = store.getState();
    if (state.phase === 'alarm2_fired') {
      store.updateState({ phase: 'alarm3_armed', alarm2DismissedAt: new Date().toISOString() });
    } else if (state.phase === 'alarm3_fired') {
      store.updateState({ phase: 'complete', alarm3DismissedAt: new Date().toISOString() });
    }
    store.updateState({ challengeCompleted: false });
  }
  res.json({ valid });
});

module.exports = router;
