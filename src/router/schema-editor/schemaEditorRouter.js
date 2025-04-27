/**
 * Schema Editor Router
 * 
 * 处理Schema验证规则编辑的路由
 */

const express = require('express');
const schemaEditorController = require('./schemaEditorController');

const router = express.Router();

// 获取所有可用的Schema列表
router.get('/schemas', schemaEditorController.getAllSchemas);

// 获取单个Schema的详细信息
router.get('/schemas/:schemaName', schemaEditorController.getSchemaDetails);

// 更新Schema的验证规则
router.put('/schemas/:schemaName/rules', schemaEditorController.updateSchemaRules);

// 添加新的验证规则
router.post('/schemas/:schemaName/rules', schemaEditorController.addSchemaRule);

// 删除验证规则
router.delete('/schemas/:schemaName/rules/:ruleId', schemaEditorController.deleteSchemaRule);

// 获取可用的规则类型
router.get('/rule-types', schemaEditorController.getRuleTypes);

// 验证数据是否符合Schema
router.post('/validate/:schemaName', schemaEditorController.validateData);

module.exports = router;