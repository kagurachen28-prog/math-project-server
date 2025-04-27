/**
 * Schema Editor Router
 * 
 * 处理Schema验证规则编辑的路由
 */

const express = require('express');
const router = express.Router();
const schemaEditorController = require('../controllers/schema-editor/schemaEditorController');
const { authenticateToken } = require('../middleware/auth');

// 获取所有Schema列表
router.get('/schemas', authenticateToken, schemaEditorController.getAllSchemas);

// 获取指定Schema的详细信息
router.get('/schemas/:schemaName', authenticateToken, schemaEditorController.getSchemaDetails);

// 获取可用的规则类型列表
router.get('/rule-types', authenticateToken, schemaEditorController.getRuleTypes);

// 更新Schema规则
router.put('/schemas/:schemaName/rules', authenticateToken, schemaEditorController.updateSchemaRules);

// 添加新的规则
router.post('/schemas/:schemaName/rules', authenticateToken, schemaEditorController.addSchemaRule);

// 删除规则
router.delete('/schemas/:schemaName/rules/:ruleId', authenticateToken, schemaEditorController.deleteSchemaRule);

// 验证数据
router.post('/schemas/:schemaName/validate', authenticateToken, schemaEditorController.validateData);

// 验证数据的另一个端点（更简短的路径）
router.post('/validate/:name', authenticateToken, schemaEditorController.validateData);

// 获取所有规则
router.get('/rules', authenticateToken, schemaEditorController.getAllRules);

// 获取特定规则
router.get('/rules/:name', authenticateToken, schemaEditorController.getRuleByName);

// 创建规则
router.post('/rules', authenticateToken, schemaEditorController.createRule);

// 更新规则
router.put('/rules/:name', authenticateToken, schemaEditorController.updateRule);

// 删除规则
router.delete('/rules/:name', authenticateToken, schemaEditorController.deleteRule);

// 获取规则历史记录
router.get('/history/:name', authenticateToken, schemaEditorController.getSchemaHistory);

// 恢复规则历史版本
router.post('/restore/:name', authenticateToken, schemaEditorController.restoreSchema);

module.exports = router;