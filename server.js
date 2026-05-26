const path = require('path');
const fs = require('fs');
const express = require('express');
const Database = require('better-sqlite3');

const app = express();
const rootDir = path.resolve(__dirname);
const dataDir = path.join(rootDir, 'data');
const dbPath = path.join(dataDir, 'wedding.db');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

db.exec(`
CREATE TABLE IF NOT EXISTS app_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

const insertState = db.prepare(`INSERT INTO app_state (id, data, updated_at) VALUES (1, @data, datetime('now'))`);
const updateState = db.prepare(`UPDATE app_state SET data = @data, updated_at = datetime('now') WHERE id = 1`);
const selectState = db.prepare(`SELECT data FROM app_state WHERE id = 1`);

function getState() {
  const row = selectState.get();
  if (!row) return null;
  try {
    return JSON.parse(row.data);
  } catch (err) {
    console.error('Failed to parse saved state:', err);
    return null;
  }
}

function saveState(state) {
  const json = JSON.stringify(state);
  const existing = selectState.get();
  if (existing) {
    updateState.run({ data: json });
  } else {
    insertState.run({ data: json });
  }
}

app.use(express.static(path.join(rootDir, 'public')));
app.use(express.json({ limit: '5mb' }));

app.get('/api/state', (req, res) => {
  const state = getState();
  res.json({ state });
});

app.post('/api/state', (req, res) => {
  const state = req.body;
  if (!state || typeof state !== 'object') {
    return res.status(400).json({ error: 'Invalid state payload' });
  }
  try {
    saveState(state);
    res.json({ success: true });
  } catch (err) {
    console.error('Error saving state:', err);
    res.status(500).json({ error: 'Failed to save state' });
  }
});

const port = process.env.PORT || 8000;
app.listen(port, () => {
  console.log(`Wedding org server is running on http://localhost:${port}`);
});
