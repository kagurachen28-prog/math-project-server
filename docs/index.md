# Math Project 服务端文档

欢迎来到 Math Project 服务端文档中心。这里包含了所有相关的技术文档、API 参考和开发指南。

## 🚀 快速开始

- [开发指南](DEVELOPMENT.md) - 设置开发环境
- [API 文档](api/index.md) - API 端点参考
- [管理员入门](admin/getting-started.md) - 管理后台使用

## 📚 核心文档

### API 文档
- [API 主页](api/index.md) - 所有 API 端点的详细说明
  - [认证](api/sections/02-authentication.md) - 用户认证和授权
  - [用户管理](api/sections/03-user-management.md) - 用户相关接口
  - [考试历史](api/sections/04-exam-history.md) - 考试记录管理
  - [知识点](api/sections/05-knowledge-points.md) - 知识点管理
  - [题目](api/sections/06-problems.md) - 题目管理
  - [考试](api/sections/07-exams-api-reference.md) - 考试系统接口

### 架构文档
- [系统概览](architecture/system-overview.md) - 系统架构和组件关系
- [项目结构](architecture/project-structure.md) - 目录结构说明
- [数据流](architecture/data-flow.md) - 系统数据流图
- [安全架构](architecture/security.md) - 安全设计
- [前端架构分析](architecture/FRONTEND_ARCHITECTURE_REVIEW.md) - 前端架构回顾
- [状态管理优化](architecture/STATE_MANAGEMENT_OPTIMIZATION_GUIDE.md) - 状态管理指南

### 开发与测试
- [开发指南](DEVELOPMENT.md) - 开发环境设置和规范
- [测试指南](TESTING_GUIDE.md) - 测试策略和最佳实践
- [代码规范](contributing/code-style.md) - 代码风格指南
- [PR 流程](contributing/pull-request.md) - Pull Request 指南

### 部署与运维
- [生产环境部署](deployment/production-setup.md) - 部署步骤和配置
- [扩展指南](deployment/scaling.md) - 系统扩展策略
- [管理员权限](ADMIN_ACCESS_GUIDE.md) - 管理员权限配置

### 数据库文档
- [数据库结构](DATABASE_STRUCTURE.md) - 数据库表结构概览
- [数据库模式](schema/db_schema.md) - 详细的数据库结构说明
- [Schema 版本控制](schema/schema-version-control.md) - 版本管理策略
- [Schema 集成](schema/schema-client-server-integration.md) - 客户端服务端集成

### 管理后台
- [入门指南](admin/getting-started.md) - 管理员快速入门
- [仪表盘使用](admin/dashboard-guide.md) - 管理面板使用说明
- [Schema 编辑器](admin/schema-validation-editor-guide.md) - Schema 验证编辑器
- [验证监控](admin/validation-monitoring-guide.md) - 数据验证监控

### 教程
- [添加新 API](tutorials/adding-new-api.md) - 如何添加新的 API 端点
- [Schema 验证](tutorials/schema-validation.md) - Schema 验证教程

## 📦 归档文档

- [实现指南](archive/implementation-guides/) - 已完成的功能实现文档
- [导入脚本](archive/import-scripts/) - 数据导入相关文档
- [测试改进](archive/TEST_IMPROVEMENTS_SUMMARY.md) - 测试改进总结

## 🧪 测试数据

- [测试数据集](test-data/) - 各类测试用例数据


## 技术栈

- **语言**: Node.js
- **框架**: Express
- **数据库**: SQLite (Better-SQLite3)
- **认证**: JWT
- **验证**: JSON Schema 