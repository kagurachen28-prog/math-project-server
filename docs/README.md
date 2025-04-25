# Math Project 服务端文档中心

本文档中心包含 Math Project 服务端的核心文档，为开发者和管理员提供必要的参考资料。

## 目录

### API 文档
- [API 文档](/api/API_DOCS.md) - 详细的API端点说明文档，包含所有可用的API端点、参数和示例

### 数据库文档
- [数据库模式文档](/schema/db_schema.md) - 数据库结构和关系的详细说明

### Schema验证与版本控制
- [Schema验证计划](/schema-validation-plan.md) - 详细的Schema验证实施计划
- [Schema版本控制](/schema-version-control.md) - Schema版本控制策略和实现方案
- [Schema文档目录](/schema-docs/) - 详细的Schema文档集合
- [Schema表单生成器](/schema-forms/) - Schema驱动的表单生成系统文档
- [Schema客户端与服务端整合指南](/schema-client-server-integration.md) - 前后端Schema同步机制和最佳实践

### 用户指南
- [Schema验证编辑器指南](/user-guides/schema-validation-editor-guide.md) - Schema验证编辑器的使用指南
- [验证监控指南](/user-guides/validation-monitoring-guide.md) - 验证监控系统的使用指南

## 文档导航

- **API文档** - 查看此文档了解如何与系统进行交互，包括认证、用户管理、知识点、问题管理、考试管理等所有可用API
- **数据库模式文档** - 查看此文档了解数据库的结构设计和表关系
- **Schema验证计划** - 了解系统如何实现和应用Schema验证
- **Schema版本控制** - 了解系统如何管理Schema的版本变化
- **Schema文档** - 查看所有Schema的详细文档
- **Schema表单生成器** - 了解基于Schema自动生成表单的系统
- **Schema客户端与服务端整合指南** - 了解如何保持前后端Schema同步

## 客户端和服务端Schema同步

服务端作为Schema的单一事实来源，通过以下机制与客户端保持同步：

1. **Schema同步脚本** - 使用项目根目录`scripts/schema-sync`中的工具自动同步服务端和客户端的Schema
2. **版本控制检查** - 在构建过程中验证客户端和服务端使用的Schema版本是否匹配
3. **运行时验证** - 客户端在运行时验证API返回的数据是否符合Schema

详细的同步机制和最佳实践请参阅[Schema客户端与服务端整合指南](/schema-client-server-integration.md)。

## 开发资源

- 服务器端主要实现语言：Node.js
- 主要使用框架：Express
- 数据库：SQLite、Better-SQLite3
- API 设计风格：RESTful
- Schema验证：JSON Schema