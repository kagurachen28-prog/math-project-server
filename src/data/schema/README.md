# Schema 结构说明

## 目录结构

```
src/data/schema/
├── current/                 # 当前使用的 schema 
│   ├── base/                # 基础数据类型 schema
│   │   ├── user.schema.json   # 用户
│   │   ├── problem.schema.json # 题目
│   │   └── index.js         # 基础 schema 索引
│   ├── composite/           # 组合数据类型 schema
│   │   ├── exam-result.schema.json
│   │   ├── competition-rule.schema.json
│   │   └── index.js         # 组合 schema 索引
│   └── request_response/    # 请求/响应 schema
│       ├── auth/            # 认证相关
│       ├── exams/           # 考试相关
│       ├── problems/        # 题目相关
│       └── competitions/    # 竞赛相关
├── versions/                # 历史版本
│   ├── user/                # 用户 schema 版本
│   │   ├── v1.0.0.json
│   │   └── v1.1.0.json
│   └── ...
├── migrations/              # 迁移脚本
├── archive/                 # 归档的废弃 schema
├── schema-versions.json     # 版本跟踪文件
└── index.js                 # 主索引文件
```

## 命名约定

- 所有 schema 文件使用 kebab-case 命名: `entity-name.schema.json`
- 基础数据类型使用单数形式: `user.schema.json`, `problem.schema.json`
- 组合类型通常用连字符表示关系: `exam-result.schema.json`
- 请求/响应 schema 包含操作类型: `create-problem-request.schema.json`

## 版本控制

- schema 版本使用语义化版本号 (MAJOR.MINOR.PATCH)
- 主版本变更 (MAJOR): 破坏性变更，需要迁移脚本
- 次版本变更 (MINOR): 向后兼容的功能添加
- 补丁版本变更 (PATCH): 文档或非结构性变更

## 如何使用

```javascript
// 使用主索引导入所有 schema
const schemas = require('../data/schema');

// 使用具体 schema
const { userSchema, problemSchema } = schemas;

// 按类别使用
const { examResultSchema } = schemas.composite;
```

## 同步到客户端

使用 schema-sync 脚本同步到客户端:

```bash
npm run schema:sync
```

详见同步文档：`docs/schema-client-server-integration.md`
