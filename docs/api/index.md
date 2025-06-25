# Math Project API 文档

## 概述

Math Project API 是一个 RESTful API，为数学学习平台提供后端服务。

### 基础信息

- **Base URL**: `http://localhost:8888/api`
- **认证方式**: JWT Bearer Token
- **数据格式**: JSON

### 认证

除登录注册外，所有 API 都需要在请求头中包含认证令牌：

```
Authorization: Bearer {your_token}
```

## API 端点

### 认证相关

- [认证系统](sections/02-authentication.md) - 登录、注册、第三方认证

### 用户管理

- [用户管理](sections/03-user-management.md) - 用户资料、密码管理
- [考试历史](sections/04-exam-history.md) - 用户考试记录

### 内容管理

- [知识点系统](sections/05-knowledge-points.md) - 知识点的增删改查
- [题目系统](sections/06-problems.md) - 数学题目管理

### 考试系统

- [考试管理](sections/07-exams-api-reference.md) - 考试的创建和管理

### 系统功能

- [国际化支持](sections/08-i18n.md) - 多语言支持

## 使用指南

### 认证

除了认证相关的端点外，所有API调用都需要包含有效的JWT令牌在Authorization头中：

```
Authorization: Bearer {your_token}
```

### 请求格式

所有包含请求体的POST/PUT请求应使用JSON格式，并设置正确的Content-Type头：

```
Content-Type: application/json
```

### 错误处理

所有API错误响应都遵循统一的格式：

```json
{
  "status": "error",
  "code": "ERROR_CODE",
  "message": "Human readable error message",
  "details": [
    {
      "field": "field_name",
      "message": "Specific error about the field",
      "code": "FIELD_ERROR_CODE"
    }
  ],
  "path": "/api/endpoint"
}
```

### 分页

支持分页的端点接受以下参数：

- `page`: 页码，从1开始
- `limit`: 每页项目数

分页结果包含标准的分页元数据：

```json
{
  "data": [...],
  "pagination": {
    "total": 150,
    "page": 1,
    "limit": 20,
    "pages": 8
  }
}
```

## 测试与开发

### 开发环境

API开发服务器运行在：

```
http://localhost:8888
```

### API文档更新记录

- **2025-05-10**: 初始文档拆分为多个部分
- **2025-04-15**: 添加AI生成考试API
- **2025-03-01**: 添加国际化支持
- **2025-01-15**: 文档初始版本 