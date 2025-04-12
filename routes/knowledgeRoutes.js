const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

// 1. Get number of categories
router.get('/api/knowledge/category/count', (req, res) => {
  db.get('SELECT COUNT(DISTINCT category) as count FROM knowledge_points',
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get category list
router.get('/api/knowledge/category/list', (req, res) => {
  db.all('SELECT DISTINCT category FROM knowledge_points ORDER BY category',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.category));
  });
});

// 3. Get subcategory count for a category
router.get('/api/knowledge/category/subcategory/count', (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.get(
    'SELECT COUNT(DISTINCT subcategory) as count FROM knowledge_points WHERE category = ?',
    [category],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 4. Get subcategory list for a category
router.get('/api/knowledge/category/subcategory/list', (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    'SELECT DISTINCT subcategory FROM knowledge_points WHERE category = ? ORDER BY subcategory',
    [category],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.subcategory));
    }
  );
});

// 5. Get knowledge points for category with pagination
router.get('/api/knowledge/points', (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    `SELECT * FROM knowledge_points
     WHERE category = ?
     ORDER BY id ASC
     LIMIT ? OFFSET ?`,
    [category, to - from, from],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

// 6. Get formula count for a category
router.get('/api/knowledge/category/formula/count', (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.get(
    'SELECT COUNT(*) as count FROM knowledge_points WHERE category = ?',
    [category],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 7. Get number of knowledge points for category and subcategory
router.get('/api/knowledge/points/count', (req, res) => {
  const { category, subcategory } = req.query;
  if (!category || !subcategory) {
    return res.status(400).json({ 
      error: 'Both category and subcategory parameters are required' 
    });
  }

  db.get(
    'SELECT COUNT(*) as count FROM knowledge_points WHERE category = ? AND subcategory = ?',
    [category, subcategory],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 8. Get formula list for a category (with optional pagination)
router.get('/api/knowledge/category/formula/list', (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    `SELECT * FROM knowledge_points
     WHERE category = ?
     ORDER BY id ASC
     LIMIT ? OFFSET ?`,
    [category, to - from, from],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

module.exports = router;
