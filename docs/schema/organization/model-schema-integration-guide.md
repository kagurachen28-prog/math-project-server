# 模型-Schema集成升级指南

## 概述

本文档提供了如何从旧版模型系统迁移到新的增强版模型系统的指南。增强版模型系统直接使用schema对象进行验证，并提供标准化的CRUD操作。

## 主要改进

1. **直接使用Schema对象进行验证**：不再使用字符串引用，而是直接导入和使用schema对象
2. **统一的模型API**：所有模型提供标准化的CRUD操作
3. **模型工厂**：确保每个schema都有对应的模型，无需手动创建
4. **更好的类型安全性**：直接使用schema对象提供更好的类型提示和验证

## 使用指南

### 1. 导入增强版模型

```javascript
// 旧方式
const UserModel = require('../models/UserModel');
const ProblemModel = require('../models/PastPaperProblemModel');

// 新方式
const { User, Problem } = require('../models/enhanced');
```

### 2. 使用ModelFactory获取其他模型

```javascript
const { modelFor } = require('../models/enhanced');

// 获取任意表的模型
const competitionModel = modelFor('competitions');
const examModel = modelFor('exams');
```

### 3. 执行CRUD操作

```javascript
// 创建记录（带验证）
const newUser = await User.createUser({
  provider: 'local',
  email: 'test@example.com',
  plainPassword: 'secure123', // 会自动哈希处理
  name: '张三',
  role: 'student'
});

// 查询记录
const user = await User.findByEmail('test@example.com');
const allProblems = await Problem.findAll();
const hardProblems = await Problem.findByDifficulty(5);

// 更新记录（带验证）
await User.updateUser(userId, {
  name: '张三(已更新)'
});

// 删除记录
await User.delete(userId);
```

### 4. 使用领域特定的方法

增强版模型除了标准的CRUD操作外，还提供了领域特定的方法：

```javascript
// 用户特定方法
await User.verifyPassword(plainPassword, hashedPassword);
const safeUserData = await User.findByIdSafe(userId); // 排除敏感字段

// 问题特定方法
const problemsWithKnowledgePoint = await Problem.findByKnowledgePoint(knowledgePointId);
await Problem.createWithKnowledgePoints(problemData, knowledgePointIds);

// 考试结果特定方法
await ExamResult.completeExam(resultId, score, problemResults);
const rankings = await ExamResult.getExamRankings(examId);
```

## 迁移步骤

要将现有代码迁移到增强版模型，请按照以下步骤操作：

1. 将引用替换为增强版模型：
   ```javascript
   // 将
   const UserModel = require('../models/UserModel');
   // 替换为
   const { User } = require('../models/enhanced');
   ```

2. 更新方法调用：
   ```javascript
   // 将
   const user = await UserModel.getUserByEmail(email);
   // 替换为
   const user = await User.findByEmail(email);
   ```

3. 如果需要为其他schema创建特定模型，可以参考`src/models/enhanced`目录中的示例。

## 常见问题

### Q: 是否需要立即迁移所有代码？
A: 不需要，增强版模型系统与旧系统可以并存。您可以逐步迁移代码。

### Q: 如何扩展增强版模型？
A: 您可以创建新的模型类继承BaseModel，并添加特定的业务逻辑。参考`EnhancedUserModel.js`中的示例。

### Q: 如何添加新的schema和对应的模型？
A: 只需在schema目录中添加新的schema文件，ModelFactory会自动为其创建模型。如果需要特定实现，可以创建自定义模型类。

## 实施Todo清单

以下是完成模型-Schema集成的详细任务清单，按阶段划分，每个阶段都可以独立完成并测试。

### 阶段一：基础设施建设 (预计工期：3天)

- [ ] **1.1 实现ModelFactory类** (1.5天)
  - [ ] 1.1.1 创建`src/models/enhanced/ModelFactory.js`文件
  - [ ] 1.1.2 实现模型实例缓存机制
  - [ ] 1.1.3 实现`getModel(tableName)`方法，根据表名自动创建或返回缓存的模型
  - [ ] 1.1.4 实现`registerModel(tableName, ModelClass)`方法，允许注册自定义模型
  - [ ] 1.1.5 实现`clearCache()`方法，用于测试环境

- [ ] **1.2 完善BaseModel实现** (1天)
  - [ ] 1.2.1 增强`_getSchema()`方法，支持更灵活的schema查找规则
  - [ ] 1.2.2 实现事务支持方法`withTransaction(trx, callback)`
  - [ ] 1.2.3 添加分页支持`findAllPaginated(page, pageSize, whereClause, params)`
  - [ ] 1.2.4 添加批量更新方法`bulkUpdate(records, keyField = 'id')`
  - [ ] 1.2.5 优化错误处理机制，提供更详细的验证错误信息

- [ ] **1.3 编写基础测试** (0.5天)
  - [ ] 1.3.1 完善`__tests__/schema/enhancedModels.test.js`
  - [ ] 1.3.2 为ModelFactory创建单元测试
  - [ ] 1.3.3 测试BaseModel的新增功能

### 阶段二：核心模型实现 (预计工期：5天)

- [ ] **2.1 实现核心领域模型** (3天)
  - [ ] 2.1.1 完成`EnhancedUserModel.js`
  - [ ] 2.1.2 完成`EnhancedProblemModel.js`
  - [ ] 2.1.3 完成`EnhancedExamModel.js` (集成exam-official、exam-mock和exam-ai-generated)
  - [ ] 2.1.4 完成`EnhancedExamResultModel.js`
  - [ ] 2.1.5 完成`EnhancedCompetitionModel.js` (集成competition-rule、competition-details)
  - [ ] 2.1.6 完成`EnhancedKnowledgePointModel.js`

- [ ] **2.2 实现关系模型** (1.5天)
  - [ ] 2.2.1 实现`EnhancedProblemKnowledgePointsModel.js` (多对多关系)
  - [ ] 2.2.2 实现`EnhancedExamProblemsModel.js` (多对多关系)
  - [ ] 2.2.3 实现`EnhancedUserKnowledgeProgressModel.js` (用户进度追踪)

- [ ] **2.3 创建功能测试** (0.5天)
  - [ ] 2.3.1 为每个领域模型创建功能测试
  - [ ] 2.3.2 测试多对多关系和复杂查询
  - [ ] 2.3.3 测试数据验证和错误处理

### 阶段三：集成与迁移 (预计工期：4天)

- [ ] **3.1 创建模型适配器** (1.5天)
  - [ ] 3.1.1 为每个旧模型创建适配器，使其API与新模型兼容
  - [ ] 3.1.2 在适配器中实现兼容性方法
  - [ ] 3.1.3 编写适配器测试，确保行为一致

- [ ] **3.2 迁移控制器** (1.5天)
  - [ ] 3.2.1 选择1-2个非核心控制器进行试点迁移
  - [ ] 3.2.2 更新依赖注入和方法调用
  - [ ] 3.2.3 进行功能测试，确保API行为一致

- [ ] **3.3 编写自动迁移脚本** (1天)
  - [ ] 3.3.1 创建脚本检测使用旧模型的代码位置
  - [ ] 3.3.2 实现辅助迁移功能，提供迁移建议
  - [ ] 3.3.3 添加迁移前后的行为验证测试

### 阶段四：性能与安全优化 (预计工期：3天)

- [ ] **4.1 性能优化** (1.5天)
  - [ ] 4.1.1 实现schema和模型的懒加载机制
  - [ ] 4.1.2 优化查询性能，添加索引支持
  - [ ] 4.1.3 添加结果缓存机制，减少重复验证
  - [ ] 4.1.4 进行性能基准测试，与旧模型比较

- [ ] **4.2 安全增强** (1天)
  - [ ] 4.2.1 实现字段级权限控制
  - [ ] 4.2.2 添加数据过滤和脱敏机制
  - [ ] 4.2.3 实现操作审计日志
  - [ ] 4.2.4 进行安全测试，确保没有数据泄露

- [ ] **4.3 文档与示例** (0.5天)
  - [ ] 4.3.1 更新API文档，反映新模型系统
  - [ ] 4.3.2 创建常见使用场景的代码示例
  - [ ] 4.3.3 编写性能优化和安全最佳实践指南

### 阶段五：全面推广与完善 (预计工期：5天)

- [ ] **5.1 全面迁移** (3天)
  - [ ] 5.1.1 按模块逐步迁移所有控制器和服务
  - [ ] 5.1.2 迁移所有单元测试和集成测试
  - [ ] 5.1.3 进行全面的回归测试

- [ ] **5.2 监控与反馈** (1天)
  - [ ] 5.2.1 添加模型操作性能监控
  - [ ] 5.2.2 实现验证错误统计和分析
  - [ ] 5.2.3 设置自动报警机制，及时发现问题

- [ ] **5.3 持续改进计划** (1天)
  - [ ] 5.3.1 制定模型系统演进计划
  - [ ] 5.3.2 建立常规审查和优化流程
  - [ ] 5.3.3 培训团队成员，掌握新模型系统

## 优先级与依赖关系

- **最高优先级**：ModelFactory和BaseModel的完善（阶段一）
- **关键依赖**：核心模型必须在适配器和迁移前完成（阶段二→阶段三）
- **并行任务**：性能优化可与迁移同步进行
- **低风险先行**：从非核心模块开始迁移，降低风险

## 风险与缓解策略

1. **数据不一致风险**：
   - 实施前后的行为验证测试
   - 使用事务确保操作原子性
   - 保留回滚机制

2. **性能退化风险**：
   - 提前进行性能基准测试
   - 实现懒加载和缓存机制
   - 定期监控性能指标

3. **API兼容性风险**：
   - 使用适配器确保平滑过渡
   - 全面的单元测试和集成测试
   - 逐步迁移，而非一次性替换

按照以上计划执行，可以确保每个阶段都能独立完成并交付功能，同时保持系统的稳定性和可用性。