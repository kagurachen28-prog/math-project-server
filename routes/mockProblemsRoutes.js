const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

// 1. Get number of problem categories
router.get('/mock-problems/category/count', (req, res) => {
  db.get('SELECT COUNT(DISTINCT category) as count FROM mock_problems',
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get problem category list
router.get('/mock-problems/category/list', (req, res) => {
  db.all('SELECT DISTINCT category FROM mock_problems ORDER BY category',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.category));
  });
});

// 3. Get random problems
router.get('/exam/random', (req, res) => {
  const count = parseInt(req.query.count) || 10;
  if (isNaN(count) || count <= 0) {
    return res.status(400).json({ error: 'Invalid count parameter - must be positive integer' });
  }

  db.all(
    `SELECT * FROM mock_problems
     WHERE answer IS NOT NULL
     ORDER BY RANDOM()
     LIMIT ?`,
    [count],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      const parsedRows = rows.map(row => ({
        ...row,
        options: JSON.parse(row.options),
        solution: JSON.parse(row.solution)
      }));
      
      res.json(parsedRows);
    }
  );
});

// 4. Get problem count for a category
router.get('/mock-problems/category/problem/count', (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.get(
    'SELECT COUNT(*) as count FROM mock_problems WHERE category = ?',
    [category],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 5. Get problem list for a category
router.get('/mock-problems/category/problem/list', (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    `SELECT * FROM mock_problems
     WHERE category = ?
     ORDER BY problem_index ASC
     LIMIT ? OFFSET ?`,
    [category, to - from, from],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      const parsedRows = rows.map(row => ({
        ...row,
        options: JSON.parse(row.options),
        solution: JSON.parse(row.solution)
      }));
      res.json(parsedRows);
    }
  );
});

// Add an aggregated endpoint that returns all category data in a single request
router.get('/mock-problems/aggregate', (req, res) => {
  // We'll collect all data in parallel using Promise.all
  const queries = [
    // Get category count
    new Promise((resolve, reject) => {
      db.get('SELECT COUNT(DISTINCT category) as count FROM mock_problems',
        (err, row) => {
          if (err) reject(err);
          else resolve({ totalCategories: row.count });
        });
    }),
    // Get all categories
    new Promise((resolve, reject) => {
      db.all('SELECT DISTINCT category FROM mock_problems ORDER BY category',
        (err, rows) => {
          if (err) reject(err);
          else resolve({ categories: rows.map(row => row.category) });
        });
    }),
    // Get count per category
    new Promise((resolve, reject) => {
      db.all('SELECT category, COUNT(*) as count FROM mock_problems GROUP BY category',
        (err, rows) => {
          if (err) reject(err);
          else {
            const categoryCounts = {};
            rows.forEach(row => {
              categoryCounts[row.category] = row.count;
            });
            resolve({ categoryCounts });
          }
        });
    })
  ];

  Promise.all(queries)
    .then(results => {
      // Combine all results into a single response object
      const aggregatedData = Object.assign({}, ...results);
      res.json(aggregatedData);
    })
    .catch(err => {
      console.error('Error in aggregate query:', err);
      res.status(500).json({ error: err.message });
    });
});

module.exports = router;