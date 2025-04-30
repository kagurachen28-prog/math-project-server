/**
 * 历年试卷题目路由
 * 处理与历年试卷题目相关的所有API请求
 */
const express = require('express');
const router = express.Router();
const PastPaperProblemModel = require('../models/PastPaperProblemModel');

// 错误处理函数
const handleError = (res, err, message = 'Database error') => {
  console.error(`${message}:`, err);
  return res.status(500).json({
    error: true,
    message: `${message}: ${err.message}`
  });
};

// 1. Get all problems for a specific past paper
router.get('/api/past-paper-problems/list', async (req, res) => {
  try {
    const { paperId } = req.query;
    if (!paperId) {
      return res.status(400).json({ error: 'Paper ID parameter is required' });
    }

    const problems = await PastPaperProblemModel.getProblemsByPaperId(paperId);
    res.json(problems);
  } catch (err) {
    handleError(res, err, 'Error getting past paper problems');
  }
});

// 2. Get details of a specific past paper problem
router.get('/api/past-paper-problems/detail/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'Problem ID is required' });
    }

    const problem = await PastPaperProblemModel.getProblemById(id);
    if (!problem) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    res.json(problem);
  } catch (err) {
    handleError(res, err, 'Error getting past paper problem details');
  }
});

// 3. Create a new past paper problem
router.post('/api/past-paper-problems', async (req, res) => {
  try {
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

    const result = await PastPaperProblemModel.createProblem({
      paper_id,
      question_number,
      question,
      options,
      answer,
      solution,
      points,
      image_1,
      image_2,
      image_3
    });
    
    res.status(201).json({
      id: result.lastID,
      message: 'Past paper problem created successfully'
    });
  } catch (err) {
    handleError(res, err, 'Error creating past paper problem');
  }
});

// 4. Update a past paper problem
router.put('/api/past-paper-problems/:id', async (req, res) => {
  try {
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

    // Check if there's something to update
    if (!question_number && !question && options === undefined && 
        answer === undefined && solution === undefined && points === undefined && 
        image_1 === undefined && image_2 === undefined && image_3 === undefined) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const result = await PastPaperProblemModel.updateProblem(id, {
      question_number,
      question,
      options,
      answer,
      solution,
      points,
      image_1,
      image_2,
      image_3
    });
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    res.json({
      id: parseInt(id),
      message: 'Past paper problem updated successfully'
    });
  } catch (err) {
    handleError(res, err, 'Error updating past paper problem');
  }
});

// 5. Delete a past paper problem
router.delete('/api/past-paper-problems/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await PastPaperProblemModel.deleteProblem(id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    res.json({ message: 'Past paper problem deleted successfully' });
  } catch (err) {
    handleError(res, err, 'Error deleting past paper problem');
  }
});

module.exports = router;