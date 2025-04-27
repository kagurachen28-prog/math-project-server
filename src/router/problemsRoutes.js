/**
 * 题目管理模块 - API路由
 * 
 * 实现基于新数据库结构的题目相关API
 */
const express = require('express');
const router = express.Router();
const problemsController = require('../controllers/problemsController');

/**
 * 聚合数据端点 - 一次性获取多种问题数据统计信息
 * 支持多种问题类型: 模拟题(mock)、官方题(official)、AI生成题(ai_generated)
 */
router.get('/problems/aggregate', problemsController.getAggregate);

/**
 * 获取题目数量
 */
router.get('/problems/count', problemsController.getProblemsCount);

/**
 * 获取题目列表（分页）
 */
router.get('/problems', problemsController.getProblems);

/**
 * 获取单个题目详情
 */
router.get('/problems/:id', problemsController.getProblemById);

/**
 * 创建新题目
 */
router.post('/problems', problemsController.createProblem);

/**
 * 更新题目
 */
router.put('/problems/:id', problemsController.updateProblem);

/**
 * 删除题目
 */
router.delete('/problems/:id', problemsController.deleteProblem);

/**
 * 批量获取题目
 */
router.post('/problems/batch', problemsController.getBatchProblems);

/**
 * 获取所有知识点标签
 */
router.get('/problems/tags', problemsController.getProblemTags);

/**
 * 基于旧ID获取题目（向后兼容）
 */
router.get('/problems/legacy/:id', problemsController.getLegacyProblem);

module.exports = router;