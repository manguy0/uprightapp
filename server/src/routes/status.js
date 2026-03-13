const express = require('express');
const router = express.Router();
const store = require('../store');

router.get('/', (req, res) => {
  const state = store.getState();
  const goals = store.getGoals();
  res.json({ ...state, ...goals });
});

router.post('/challenge-complete', (req, res) => {
  store.updateState({ challengeCompleted: true });
  res.json({ ok: true });
});

router.post('/phase', (req, res) => {
  const { phase } = req.body;
  if (!phase) return res.status(400).json({ error: 'phase required' });
  const state = store.updateState({ phase });
  res.json(state);
});

router.post('/reset', (req, res) => {
  res.json(store.resetState());
});

module.exports = router;
