# Schema客户端与服务端整合指南

本文档解释了服务端Schema验证系统与客户端Schema表单生成系统之间的关系，以及如何保持它们的同步。

## 架构概述

在Math Project中，我们采用了"服务端为主，客户端同步"的Schema管理架构：

1. **服务端Schema** - 作为"单一事实来源"，定义了所有数据模型的结构和验证规则
2. **客户端Schema** - 从服务端自动同步，并添加额外的UI相关扩展

这种架构确保了数据验证规则的一致性，同时允许客户端添加UI特定的扩展。

## 文档位置

- **服务端Schema文档**: `/docs/schema-docs/` - 包含所有Schema的详细说明
- **Schema验证计划**: `/docs/schema-validation-plan.md` - Schema验证系统的实现计划
- **Schema版本控制**: `/docs/schema-version-control.md` - Schema版本管理策略
- **客户端表单生成器文档**: 位于客户端项目的 `/math-project-client/docs/schema-form-generator.md`

## 同步机制

项目使用自动化工具保持客户端和服务端Schema的同步：

### Schema同步脚本

脚本位置: `/scripts/schema-sync/sync-schemas.js`

该脚本的功能:
1. 将服务端Schema同步到客户端
2. 自动为客户端Schema添加UI扩展建议
3. 在更新时保留客户端已有的UI自定义设置
4. 生成一个index.js文件，便于在客户端导入所有Schema

### 使用方法

服务端项目中已添加NPM脚本命令，可以直接使用以下命令进行同步：

```bash
# 在服务端项目目录中运行
npm run schema:sync
```

或者也可以直接运行同步脚本:

```bash
# 在项目根目录下运行
node scripts/schema-sync/sync-schemas.js
```

### 何时同步Schema

建议在以下情况下运行同步脚本:
- 每次修改服务端Schema后
- 在拉取包含Schema更改的代码后
- 在发布新版本前

### 自动同步机制

项目已实现自动同步机制：

1. **Git Hooks**：服务端项目使用pre-commit钩子，当修改Schema文件并提交时会自动运行同步脚本。
   
   钩子会检测是否有Schema文件被修改，如果有则自动同步到客户端，并在提交完成后提醒您在客户端仓库中提交更新的Schema文件。

2. **NPM Scripts**：服务端项目的package.json中有`schema:sync`脚本，可以手动运行同步。

3. **版本检查**：客户端会在启动时检查使用的Schema版本是否与服务端兼容。

## Schema与表单生成

客户端利用同步的Schema自动生成表单UI:

1. Schema定义了数据结构和验证规则
2. UI扩展提供了如何在界面上呈现这些字段的信息
3. 客户端的SchemaFormGenerator组件使用这些信息渲染表单

详细信息请参考客户端文档: `/math-project-client/docs/schema-form-generator.md`

## 最佳实践

1. **服务端Schema优先**:
   - 始终在服务端项目中定义和修改基础Schema
   - 只在客户端添加UI特定的扩展

2. **Schema变更管理**:
   - 遵循`schema-version-control.md`中的版本控制策略
   - 对于重大变更，确保前后端同时更新

3. **提交流程**:
   - 服务端: 修改Schema文件 → Git提交 → 自动同步到客户端
   - 客户端: 单独提交同步过来的Schema文件

4. **测试**:
   - 在同步Schema后，验证生成的表单是否正常工作
   - 使用API模拟工具测试前后端数据交换

## 常见问题

### Q: 如果我需要为客户端Schema添加UI特定的扩展，应该在哪里修改?

A: 您可以直接在客户端的Schema文件中添加UI扩展。这些扩展会在下次同步时被保留，因为同步脚本设计为保留客户端已有的UI扩展。

### Q: 如何处理服务端和客户端Schema的版本不匹配?

A: 系统已实现版本检查逻辑，在客户端启动时验证Schema版本兼容性。如果不兼容，会显示警告并提示用户更新客户端或联系管理员。

### Q: 自动同步失败怎么办?

A: 如果Git钩子触发的自动同步失败，您会收到错误提示。您可以按以下步骤手动解决：
1. 检查错误消息以了解失败原因
2. 确保目录结构正确（math-project-server、math-project-client和scripts在同一父目录）
3. 手动运行`npm run schema:sync`或直接运行同步脚本
4. 如果问题持续，检查schema文件格式是否有效

### Q: 我发现客户端和服务端的Schema不一致，但没有修改过Schema文件，可能是什么原因?

A: 可能原因包括：
1. 拉取代码时，服务端Schema已更新但没有运行同步脚本
2. 同步过程中出现错误
3. 手动修改了客户端Schema但没有在服务端进行相应更改

解决方法是手动运行`npm run schema:sync`将服务端的Schema同步到客户端。
## 迁移指南

客户端开发人员需要:

1. 运行 `npm update` 获取最新的同步脚本
2. 执行 `npm run schema:sync` 同步 schema
3. 更新导入路径，从旧的扁平结构改为新的分层结构
4. 运行测试确保一切正常工作

## 兼容性注意事项

- schema 内容和验证逻辑保持不变，只有组织结构发生变化
- 类型定义会根据新路径自动更新
- 确保更新所有导入路径以避免运行时错误
