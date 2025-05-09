# Math Project API 文档

## 文档目录

这份API文档已被拆分为多个部分，以便于阅读和维护。每个文件专注于特定的API功能领域。

### 基础内容

- [介绍与概述](sections/01-introduction.md) - API文档概述和数据验证架构
- [认证系统](sections/02-authentication.md) - JWT、Google和Apple认证端点

### 用户功能

- [用户管理](sections/03-user-management.md) - 用户资料和密码管理
- [考试历史](sections/04-exam-history.md) - 用户考试历史记录管理

### 内容管理

- [知识点系统](sections/05-knowledge-points.md) - 知识点分类和内容管理
- [题目系统](sections/06-problems.md) - 数学题目的CRUD操作

### 考试系统

- [考试管理](sections/07-exam-management.md) - 官方考试、模拟考试和AI生成考试
- [考试系统详细说明](README_EXAMS.md) - 考试系统的详细文档（完整版）

### 系统功能

- [国际化支持](sections/08-i18n.md) - 多语言支持和资源

### 原始文档

- [完整API文档](API_DOCS.md) - 原始单一文件API文档（保留仅供参考）
- [文档拆分说明](sections/README.md) - 关于文档拆分的目的和维护指南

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