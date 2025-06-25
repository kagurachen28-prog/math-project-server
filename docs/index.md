# Math Project 服务端文档

## 核心文档

### API 文档
- [API 文档](api/index.md) - 所有 API 端点的详细说明

### 架构文档
- [系统概览](architecture/system-overview.md) - 系统架构和组件关系
- [项目结构](architecture/project-structure.md) - 目录结构说明
- [数据流](architecture/data-flow.md) - 系统数据流图
- [安全架构](architecture/security.md) - 安全设计

### 部署指南
- [生产环境部署](deployment/production-setup.md) - 部署步骤和配置

### Schema 文档
- [数据库模式](schema/db_schema.md) - 数据库结构说明
- [Schema 验证](schema/schema-validation-plan.md) - Schema 验证计划
- [Schema 版本控制](schema/schema-version-control.md) - 版本管理策略

### 管理员指南
- [入门指南](admin/getting-started.md) - 管理员快速入门
- [仪表盘使用](admin/dashboard-guide.md) - 管理面板使用说明

### 测试文档
- [单元测试计划](testing/unit_test_plan.md) - 测试策略和计划


## 技术栈

- **语言**: Node.js
- **框架**: Express
- **数据库**: SQLite (Better-SQLite3)
- **认证**: JWT
- **验证**: JSON Schema 