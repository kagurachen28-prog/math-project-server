/**
 * 历年试卷路由 - 重构后的版本，使用控制器和仓库模式
 */
const express = require('express');
const router = express.Router();
const pastPaperController = require('../controllers/pastPaperController');
const competitionController = require('../controllers/competitionController');
const authMiddleware = require('../middleware/auth');

// 1. 获取所有可用年份的试卷
router.get('/papers/years', pastPaperController.getYears);

// 2. 获取特定年份的所有试卷
router.get('/papers/list', pastPaperController.getPapersList);

// 3. 获取特定试卷的详细信息及其所有题目
router.get('/papers/detail', pastPaperController.getPaperDetail);

// 4. 提交用户的历年试卷答案 (需要认证)
router.post('/papers/submit', authMiddleware.requireAuth, pastPaperController.submitPaperAnswers);

// 5. 获取用户的历年试卷做题历史 (需要认证)
router.get('/papers/history', authMiddleware.requireAuth, pastPaperController.getPaperHistory);

// 6. 获取特定做题记录的详细结果 (需要认证)
router.get('/papers/result/:attemptId', authMiddleware.requireAuth, pastPaperController.getPaperResult);

// 7. 获取特定竞赛的所有试卷，按年份分组
router.get('/papers/by-competition', competitionController.getPapersByCompetition);

// 8. 获取特定竞赛和年份的所有试卷
router.get('/papers/by-competition-and-year', pastPaperController.getPapersByCompetitionAndYear);

// 9. 获取所有竞赛及其试卷计数
router.get('/competitions', competitionController.getAllCompetitions);

// 10. 获取单个竞赛的详细信息
router.get('/competition/:id', competitionController.getCompetitionById);

module.exports = router;