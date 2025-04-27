const express = require('express');
const router = express.Router();
const competitionController = require('../controllers/competitionController');

/**
 * 获取竞赛数量
 */
router.get('/competitions/count', competitionController.getCompetitionsCount);

/**
 * 获取竞赛列表 (带描述信息)
 */
router.get('/competitions/list', competitionController.getCompetitionsList);

/**
 * 根据abbreviation获取竞赛详情
 */
router.get('/competitions/detail', competitionController.getCompetitionDetail);

/**
 * 创建新竞赛
 */
router.post('/competitions', competitionController.createCompetition);

/**
 * 更新竞赛信息
 */
router.put('/competitions/:id', competitionController.updateCompetition);

/**
 * 删除竞赛
 */
router.delete('/competitions/:id', competitionController.deleteCompetition);

/**
 * 添加竞赛评分规则
 */
router.post('/competitions/:id/rules', competitionController.addCompetitionRule);

/**
 * 获取竞赛评分规则
 */
router.get('/competitions/:id/rules', competitionController.getCompetitionRules);

/**
 * 更新竞赛评分规则
 */
router.put('/competitions/:competitionId/rules/:ruleId', competitionController.updateCompetitionRule);

/**
 * 删除竞赛评分规则
 */
router.delete('/competitions/:competitionId/rules/:ruleId', competitionController.deleteCompetitionRule);

module.exports = router;
