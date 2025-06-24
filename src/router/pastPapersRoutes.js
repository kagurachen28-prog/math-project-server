/**
 * 历年试卷路由 - 重构后的版本，使用控制器和仓库模式
 */
const express = require('express');
const router = express.Router();
const pastPaperController = require('../controllers/pastPaperController');
const { authenticateToken } = require('../middleware/auth');

// 1. 获取所有可用年份的试卷
router.get('/papers/years', pastPaperController.getYears);

// 2. 获取特定年份的所有试卷
router.get('/papers/list', pastPaperController.getPapersList);

// 3. 获取特定试卷的详细信息及其所有题目
router.get('/papers/detail', pastPaperController.getPaperDetail);

// 4. 提交用户的历年试卷答案 (需要认证)
router.post('/papers/submit', authenticateToken, pastPaperController.submitPaperAnswers);

// 5. 获取用户的历年试卷做题历史 (需要认证)
router.get('/papers/history', authenticateToken, pastPaperController.getPaperHistory);

// 6. 获取特定做题记录的详细结果 (需要认证)
router.get('/papers/result/:attemptId', authenticateToken, pastPaperController.getPaperResult);

// 7. 获取特定竞赛和年份的所有试卷
router.get('/papers/by-competition-and-year', pastPaperController.getPapersByCompetitionAndYear);

module.exports = router;