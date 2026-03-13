const express = require('express');
const router = express.Router();
const store = require('../store');

router.get('/', (req, res) => {
  res.json(store.getGoals());
});

router.post('/', (req, res) => {
  const { goals, wakeTime } = req.body;
  if (!goals || !Array.isArray(goals)) {
    return res.status(400).json({ error: 'goals must be an array' });
  }
  store.saveGoals(goals, wakeTime || null);
  store.updateState({ phase: 'alarm1_armed' });
  res.json({ ok: true });
});

module.exports = router;
