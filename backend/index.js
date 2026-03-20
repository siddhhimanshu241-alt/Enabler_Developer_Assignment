const express = require('express');
const cors = require('cors');
const { initDB } = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/central', require('./routes/central'));
app.use('/api/country', require('./routes/country'));
app.use('/api/pdf', require('./routes/pdf'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', up: true }));

initDB().then(() => {
  app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
}).catch(e => {
  console.error('DB init failed:', e.message);
  process.exit(1);
});
