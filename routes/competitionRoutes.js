const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

// 1. Get competition count
router.get('/api/competitions/count', (req, res) => {
  db.get('SELECT COUNT(*) as count FROM competitions', 
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get competition list (abbreviation, title_en, title_cn)
router.get('/api/competitions/list', (req, res) => {
  db.all('SELECT abbreviation, country, title_en, title_cn FROM competitions',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
  });
});

// 3. Get competition details by abbreviation
router.get('/api/competitions/detail', (req, res) => {
  const { abbr } = req.query;
  if (!abbr) {
    return res.status(400).json({ error: 'abbr parameter is required' });
  }

  db.get('SELECT * FROM competitions WHERE abbreviation = ?', 
    [abbr],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      if (!row) {
        return res.status(404).json({ error: 'Competition not found' });
      }
      res.json(row);
  });
});

module.exports = router;
