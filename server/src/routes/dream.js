const express = require('express');
const router = express.Router();
const store = require('../store');

router.post('/', (req, res) => {
  const { type, content } = req.body;
  if (!type || !['text', 'voice', 'voice_to_text', 'skipped'].includes(type)) {
    return res.status(400).json({ error: 'type must be text|voice|voice_to_text|skipped' });
  }
  store.saveDream({ type, content: content || null });
  res.json({ ok: true });
});

router.get('/', (req, res) => {
  res.json(store.getDreams());
});

router.delete('/:index', (req, res) => {
  const index = parseInt(req.params.index);
  const dreams = store.getDreams();
  if (index < 0 || index >= dreams.length) {
    return res.status(404).json({ error: 'dream not found' });
  }
  dreams.splice(index, 1);
  store.setDreams(dreams);
  res.json({ ok: true });
});

module.exports = router;
