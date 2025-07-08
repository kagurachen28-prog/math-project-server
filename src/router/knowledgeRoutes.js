const express = require('express');
const router = express.Router();
const knowledgeController = require('../controllers/knowledgeController');

// 1. 获取分类数量
router.get('/knowledge/category/count', knowledgeController.getCategoryCount);

// 2. 获取分类列表
router.get('/knowledge/category/list', knowledgeController.getCategoryList);

// 3. 获取特定分类的子分类数量
router.get('/knowledge/category/subcategory/count', knowledgeController.getSubcategoryCount);

// 4. 获取特定分类的子分类列表
router.get('/knowledge/category/subcategory/list', knowledgeController.getSubcategoryList);

// 5. 获取特定分类的知识点（带分页）
router.get('/knowledge/points', knowledgeController.getKnowledgePoints);

// 6. 获取特定分类的公式数量
router.get('/knowledge/category/formula/count', knowledgeController.getFormulaCount);

// 7. 获取特定分类和子分类的知识点数量
router.get('/knowledge/points/count', knowledgeController.getKnowledgePointsCount);

// 8. 获取特定分类的公式列表（带分页）- 使用查询参数方式
router.get('/knowledge/category/formula/list', knowledgeController.getFormulaList);

// 9. 获取特定分类的公式列表（带分页）- 使用路径参数方式，匹配客户端调用
router.get('/knowledge/category/:category/formula/list', knowledgeController.getFormulaList);

// 新的聚合端点，一次调用返回所有分类数量和列表
router.get('/knowledge/aggregate', knowledgeController.getAggregateData);

// 10. 获取随机知识点用于测试公式渲染
router.get('/knowledge/random-test', knowledgeController.getRandomKnowledgePointsForTesting);

// 11. 获取随机问题用于测试公式渲染
router.get('/knowledge/random-problems-test', knowledgeController.getRandomProblemsForTesting);

module.exports = router;
