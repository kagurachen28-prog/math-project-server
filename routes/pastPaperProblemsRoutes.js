const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

// 1. Get all problems for a specific past paper
router.get('/api/past-paper-problems/list', (req, res) => {
  const { paperId } = req.query;
  if (!paperId) {
    return res.status(400).json({ error: 'Paper ID parameter is required' });
  }

  db.all(
    `SELECT * FROM past_paper_problems
     WHERE paper_id = ?
     ORDER BY question_number ASC`,
    [paperId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      const parsedRows = rows.map(row => ({
        ...row,
        options: row.options ? JSON.parse(row.options) : null,
        solution: JSON.parse(row.solution)
      }));
      res.json(parsedRows);
    }
  );
});

// 2. Get details of a specific past paper problem
router.get('/api/past-paper-problems/detail/:id', (req, res) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ error: 'Problem ID is required' });
  }

  db.get(
    `SELECT * FROM past_paper_problems WHERE id = ?`,
    [id],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      if (!row) {
        return res.status(404).json({ error: 'Problem not found' });
      }
      // Parse JSON strings
      const parsedRow = {
        ...row,
        options: row.options ? JSON.parse(row.options) : null,
        solution: JSON.parse(row.solution)
      };
      res.json(parsedRow);
    }
  );
});

// 3. Create a new past paper problem
router.post('/api/past-paper-problems', (req, res) => {
  const {
    paper_id,
    question_number,
    question,
    options,
    answer,
    solution,
    points = 1,
    image_1,
    image_2,
    image_3
  } = req.body;

  // Validate required fields
  if (!paper_id || !question_number || !question || !answer || !solution) {
    return res.status(400).json({ 
      error: 'Required fields missing: paper_id, question_number, question, answer, solution' 
    });
  }

  // Parse options if it's a string
  const optionsJson = typeof options === 'string' ? options : JSON.stringify(options);
  // Parse solution if it's an object
  const solutionJson = typeof solution === 'object' ? JSON.stringify(solution) : solution;

  db.run(
    `INSERT INTO past_paper_problems
     (paper_id, question_number, question, options, answer, solution, points, image_1, image_2, image_3)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [paper_id, question_number, question, optionsJson, answer, solutionJson, points, image_1, image_2, image_3],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.status(201).json({
        id: this.lastID,
        message: 'Past paper problem created successfully'
      });
    }
  );
});

// 4. Update a past paper problem
router.put('/api/past-paper-problems/:id', (req, res) => {
  const { id } = req.params;
  const {
    question_number,
    question,
    options,
    answer,
    solution,
    points,
    image_1,
    image_2,
    image_3
  } = req.body;

  // Prepare update fields
  const updateFields = [];
  const params = [];

  if (question_number !== undefined) {
    updateFields.push('question_number = ?');
    params.push(question_number);
  }
  if (question !== undefined) {
    updateFields.push('question = ?');
    params.push(question);
  }
  if (options !== undefined) {
    updateFields.push('options = ?');
    params.push(typeof options === 'string' ? options : JSON.stringify(options));
  }
  if (answer !== undefined) {
    updateFields.push('answer = ?');
    params.push(answer);
  }
  if (solution !== undefined) {
    updateFields.push('solution = ?');
    params.push(typeof solution === 'object' ? JSON.stringify(solution) : solution);
  }
  if (points !== undefined) {
    updateFields.push('points = ?');
    params.push(points);
  }
  if (image_1 !== undefined) {
    updateFields.push('image_1 = ?');
    params.push(image_1);
  }
  if (image_2 !== undefined) {
    updateFields.push('image_2 = ?');
    params.push(image_2);
  }
  if (image_3 !== undefined) {
    updateFields.push('image_3 = ?');
    params.push(image_3);
  }

  // Add id parameter
  params.push(id);

  if (updateFields.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  db.run(
    `UPDATE past_paper_problems
     SET ${updateFields.join(', ')}
     WHERE id = ?`,
    params,
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Problem not found' });
      }
      
      res.json({
        id: parseInt(id),
        message: 'Past paper problem updated successfully'
      });
    }
  );
});

// 5. Delete a past paper problem
router.delete('/api/past-paper-problems/:id', (req, res) => {
  const { id } = req.params;

  db.run(
    'DELETE FROM past_paper_problems WHERE id = ?',
    [id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Problem not found' });
      }
      
      res.json({ message: 'Past paper problem deleted successfully' });
    }
  );
});

module.exports = router; 