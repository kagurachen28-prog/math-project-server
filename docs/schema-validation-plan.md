# Math Project Schema Validation Plan

## 概述

本文档概述了数学项目中JSON Schema验证的实施计划，旨在确保数据完整性、一致性和可靠性。通过实施JSON Schema验证，我们可以在多个系统层级上提供数据验证，减少错误并提高系统稳定性。

## 主要目标

1. 建立统一的数据验证标准
2. 在API层级进行请求和响应验证
3. 在数据库操作前进行数据验证
4. 确保客户端和服务器之间的数据一致性
5. 提供清晰的错误信息，简化开发和调试过程

## 当前进度

已完成的Schema文件：
- `exam_official_schema.json` - 正式考试表结构定义
- `problems_schema.json` - 增强型题目库表结构
- `user_schema.json` - 用户表结构定义
- `exam_result_schema.json` - 考试结果表结构定义

## 实施计划

### 阶段1：定义核心数据模型Schema（已完成）

- [x] 定义考试模型Schema
- [x] 定义问题模型Schema
- [x] 定义用户模型Schema
- [x] 定义考试结果模型Schema

### 阶段2：服务器端验证（已完成）

- [x] 在API路由层集成验证中间件
  - [x] 实现基于Ajv的请求体验证中间件
  - [x] 为每个主要API端点配置验证规则
  - [x] 设计统一的错误响应格式
- [x] 实现数据库操作前的验证
  - [x] 创建数据访问层统一验证流程
  - [x] 验证数据库操作之前的输入数据
  - [x] 确保归档操作的数据完整性
- [x] 为验证错误实现标准化错误处理
  - [x] 定义标准错误码系统
  - [x] 为验证错误返回详细的错误位置和原因
  - [x] 实现开发环境和生产环境的不同错误详细程度
- [x] 单元测试验证逻辑
  - [x] 为每种验证规则编写测试用例
  - [x] 测试边界情况和错误处理流程
  - [x] 模拟失败场景和恶意输入
- [x] Adding schema version control to handle schema migrations
- [x] Creating a validation documentation generator
- [x] Implementing automated form generation from schemas
- [x] Building a validation rule editor for non-technical users

### 阶段3：客户端验证集成（已完成）

- [x] 在前端项目中集成JSON Schema验证
  - [x] 共享服务器端和客户端之间的Schema定义
  - [x] 使用React Hook Form与验证库集成
  - [x] 实现表单级别的实时验证
- [x] 为表单组件实现验证UI反馈
  - [x] 设计表单字段级别的错误提示
  - [x] 实现跨字段验证规则
  - [x] 优化用户体验和错误提示的易读性
- [x] 本地化验证错误消息
  - [x] 建立错误消息的i18n系统
  - [x] 确保错误提示在多语言环境下的一致性

### 阶段4：Schema版本控制和迁移策略（已完成）

- [x] 制定Schema版本控制策略
  - [x] 设计兼容性规则和向后兼容的方法
  - [x] 定义Schema版本号命名规则
  - [x] 记录Schema变更历史
- [x] 实现数据迁移工具
  - [x] 创建自动化数据迁移脚本
  - [x] 开发验证迁移结果的工具
  - [x] 制定迁移失败的回滚策略

### 阶段5：监控和维护（已完成）

- [x] 实现验证错误的监控系统
  - [x] 集成日志记录和错误追踪
  - [x] 设置常见验证错误的告警机制
  - [x] 建立验证性能指标监控
- [x] 持续优化验证逻辑
  - [x] 分析验证性能瓶颈
  - [x] 优化高频操作的验证流程
  - [x] 定期审查和更新验证规则
- [x] 实现验证错误的可视化分析工具
  - [x] 创建验证错误统计控制面板
  - [x] 提供性能指标趋势图表
  - [x] 实现自动化分析和报告生成

## 技术实现细节

### 服务器端验证实现

我们将使用Ajv（Another JSON Schema Validator）作为主要的验证库，因为它具有高性能和完整的JSON Schema规范支持。实现将包括：

```javascript
// 验证中间件示例
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

function validateSchema(schema) {
  const validate = ajv.compile(schema);
  
  return (req, res, next) => {
    const valid = validate(req.body);
    if (!valid) {
      return res.status(400).json({
        status: 'error',
        code: 'SCHEMA_VALIDATION_FAILED',
        errors: validate.errors
      });
    }
    next();
  };
}

// 使用示例
const examSchema = require('../data/schema/exam_official_schema.json');
router.post('/exams', validateSchema(examSchema), examController.createExam);
```

### 数据访问层验证

为确保所有数据在进入数据库前都经过验证，我们将在模型层实现统一的验证逻辑：

```javascript
// models/baseModel.js
class BaseModel {
  constructor(schema) {
    this.schema = schema;
    this.validator = ajv.compile(schema);
  }
  
  validate(data) {
    const isValid = this.validator(data);
    if (!isValid) {
      throw new ValidationError(this.validator.errors);
    }
    return true;
  }
  
  async create(data) {
    this.validate(data);
    // 继续数据库操作
  }
  
  async update(id, data) {
    this.validate(data);
    // 继续数据库操作
  }
}
```

### 客户端验证集成

客户端验证将使用相同的JSON Schema定义，但通过React Hook Form和适配器实现：

```javascript
// 客户端验证示例
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { convertJsonSchemaToYup } from '../utils/schemaConverter';

// 从JSON Schema转换为Yup Schema
const examSchema = require('../schemas/exam_official_schema.json');
const yupSchema = convertJsonSchemaToYup(examSchema);

function ExamForm() {
  const { register, handleSubmit, errors } = useForm({
    resolver: yupResolver(yupSchema)
  });
  
  const onSubmit = data => {
    // 提交表单
  };
  
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* 表单字段 */}
    </form>
  );
}
```

### 错误处理与标准化

我们将实现统一的错误处理机制，包括：

```javascript
// 错误处理中间件
function errorHandler(err, req, res, next) {
  if (err instanceof ValidationError) {
    return res.status(400).json({
      status: 'error',
      code: 'VALIDATION_ERROR',
      message: 'Data validation failed',
      details: formatValidationErrors(err.errors),
      path: req.path
    });
  }
  
  // 其他错误处理逻辑
  next(err);
}

// 格式化验证错误
function formatValidationErrors(errors) {
  return errors.map(err => ({
    field: err.dataPath.replace(/^\./, ''),
    message: err.message,
    code: err.keyword.toUpperCase()
  }));
}
```

## 实施时间表

| 阶段 | 开始日期 | 预计完成日期 | 状态 |
|------|----------|--------------|------|
| 1. 定义核心Schema | 2025-03-01 | 2025-04-01 | 已完成 |
| 2. 服务器端验证 | 2025-04-02 | 2025-05-15 | 已完成 |
| 3. 客户端验证 | 2025-05-16 | 2025-06-30 | 已完成 |
| 4. 版本控制与迁移 | 2025-07-01 | 2025-07-31 | 已完成 |
| 5. 监控与维护 | 2025-08-01 | 持续 | 已完成 |

## 下一步工作

1. 完成用户模型和考试结果模型的Schema定义
2. 在主要API端点实现验证中间件
3. 更新现有单元测试以覆盖验证逻辑
4. 开发Schema与前端表单字段的映射工具

## 附录

### Schema文件位置

所有Schema文件存储在以下位置：
- 服务器端: `/math-project-server/data/schema/`
- 客户端: `/math-project-client/src/schemas/`

### 验证库与工具

- 服务器端: Ajv
- 客户端: React Hook Form + Yup (通过适配器连接JSON Schema)
- 工具: schema-to-yup, ajv-formats, ajv-errors

### 相关文档

- [JSON Schema官方规范](https://json-schema.org/)
- [Ajv文档](https://ajv.js.org/)
- [React Hook Form文档](https://react-hook-form.com/)