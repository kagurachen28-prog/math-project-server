# Math Project 服务端文档中心

本文档中心包含 Math Project 服务端的核心文档，为开发者和管理员提供必要的参考资料。

## 目录

### API 文档
- [API 文档](/docs/api/index.md) - 详细的API端点说明文档，包含所有可用的API端点、参数和示例
- [考试API文档](/docs/api/sections/exams.md) - 考试系统相关API的详细说明

### 架构文档
- [项目结构](/docs/architecture/project-structure.md) - 项目整体架构和目录结构说明
- [系统概览](/docs/architecture/system-overview.md) - 系统整体架构和组件关系
- [数据流](/docs/architecture/data-flow.md) - 系统数据流图和说明
- [安全架构](/docs/architecture/security.md) - 系统安全设计和实现

### 实现文档
- [国际化知识点实现](/docs/implementation/KNOWLEDGE_POINTS_I18N_IMPLEMENTATION.md) - 知识点国际化功能的实现细节

### 数据库文档
- [数据库模式文档](/docs/schema/db_schema.md) - 数据库结构和关系的详细说明

### 测试文档
- [单元测试计划](/docs/testing/unit_test_plan.md) - 单元测试的详细计划和策略

### Schema验证与版本控制
- [Schema验证计划](/docs/schema/schema-validation-plan.md) - 详细的Schema验证实施计划
- [Schema版本控制](/docs/schema/schema-version-control.md) - Schema版本控制策略和实现方案
- [Schema文档目录](/docs/schema/organization/) - 详细的Schema文档集合
- [Schema表单生成器](/docs/schema/forms/) - Schema驱动的表单生成系统文档
- [Schema客户端与服务端整合指南](/docs/schema/schema-client-server-integration.md) - 前后端Schema同步机制和最佳实践

### 管理员指南
- [入门指南](/docs/admin/getting-started.md) - 管理员入门指南
- [仪表盘使用指南](/docs/admin/dashboard-guide.md) - 管理员仪表盘使用说明
- [Schema验证编辑器指南](/docs/admin/schema-validation-editor-guide.md) - Schema验证编辑器的使用指南
- [验证监控指南](/docs/admin/validation-monitoring-guide.md) - 验证监控系统的使用指南

### 部署指南
- [生产环境配置](/docs/deployment/production-setup.md) - 生产环境配置指南
- [扩展策略](/docs/deployment/scaling.md) - 系统扩展策略和方法

### 贡献指南
- [代码风格](/docs/contributing/code-style.md) - 代码风格和规范
- [Pull Request流程](/docs/contributing/pull-request.md) - PR提交和审核流程

### 开发教程
- [添加新API](/docs/tutorials/adding-new-api.md) - 如何添加新的API端点
- [Schema验证教程](/docs/tutorials/schema-validation.md) - Schema验证开发教程

## 文档导航

- **API文档** - 查看此文档了解如何与系统进行交互，包括认证、用户管理、知识点、问题管理、考试管理等所有可用API
- **架构文档** - 了解项目的整体架构设计和分层结构
- **实现文档** - 了解特定功能模块的实现细节
- **数据库模式文档** - 查看此文档了解数据库的结构设计和表关系
- **测试文档** - 了解项目的测试策略和测试用例设计
- **Schema验证计划** - 了解系统如何实现和应用Schema验证
- **Schema版本控制** - 了解系统如何管理Schema的版本变化
- **Schema文档** - 查看所有Schema的详细文档
- **Schema表单生成器** - 了解基于Schema自动生成表单的系统
- **Schema客户端与服务端整合指南** - 了解如何保持前后端Schema同步
- **管理员指南** - 各种管理功能模块的使用说明
- **部署指南** - 系统部署和环境配置说明
- **贡献指南** - 为项目贡献代码的规范和流程
- **开发教程** - 常见开发场景的步骤指南

## 客户端和服务端Schema同步

服务端作为Schema的单一事实来源，通过以下机制与客户端保持同步：

1. **Schema同步脚本** - 使用项目根目录`scripts/schema-sync`中的工具自动同步服务端和客户端的Schema
2. **版本控制检查** - 在构建过程中验证客户端和服务端使用的Schema版本是否匹配
3. **运行时验证** - 客户端在运行时验证API返回的数据是否符合Schema

详细的同步机制和最佳实践请参阅[Schema客户端与服务端整合指南](/docs/schema/schema-client-server-integration.md)。

## 开发资源

- 服务器端主要实现语言：Node.js
- 主要使用框架：Express
- 数据库：SQLite、Better-SQLite3
- API 设计风格：RESTful
- Schema验证：JSON Schema
- 分层架构：
  - 控制器（Controllers）- `src/controllers/`
  - 服务（Services）- `src/services/`
  - 仓库（Repositories）- `src/data/repositories/`
  - 模型（Models）- `src/models/` 