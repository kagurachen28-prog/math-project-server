# Math Project API 文档 - 介绍

## 概述

这份文档描述了Math Project应用的RESTful API端点。完整的API文档已拆分为多个部分以便于阅读和维护。

## 数据验证架构

所有API端点都使用JSON Schema进行请求和响应数据验证。我们的Schema系统采用以下分层结构：

- **基础Schema (Base)**: 定义基本数据类型，如用户、问题、考试等
- **复合Schema (Composite)**: 组合多个基础Schema，例如考试结果、竞赛规则等
- **请求/响应Schema (Request/Response)**: 专门用于验证API的输入和输出数据

所有Schema文件存储在 `src/data/schema/current/` 目录下，按用途分类存放。我们使用Ajv库实现验证逻辑，配置为返回所有错误并提供详细错误信息。

示例错误响应：
```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Data validation failed",
  "details": [
    {
      "field": "email",
      "message": "Invalid format for field 'email'. Expected email format",
      "code": "FORMAT"
    },
    {
      "field": "password",
      "message": "String too short for field 'password'. Minimum length: 8",
      "code": "MINLENGTH"
    }
  ],
  "path": "/api/login"
}
``` 