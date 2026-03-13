const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/goals', require('./routes/goals'));
app.use('/code', require('./routes/code'));
app.use('/dream', require('./routes/dream'));
app.use('/status', require('./routes/status'));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Upright server running on http://0.0.0.0:${PORT}`);
});
