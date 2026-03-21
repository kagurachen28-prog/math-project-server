# 数学项目服务端

> ## 🚨 Security Notice — Action Required
>
> Sensitive credentials (`.env` files containing `JWT_SECRET`, `SESSION_SECRET`,
> OAuth secrets, and admin passwords) **remain in this repository's git history**.
> They were removed from tracking but past commits still contain the plaintext values.
>
> **Before deploying or sharing this repo you MUST:**
> 1. Run the git history cleanup script — see [`docs/security/GIT_HISTORY_CLEANUP.md`](docs/security/GIT_HISTORY_CLEANUP.md)
> 2. Force-push the rewritten history
> 3. **Rotate every credential** listed in the cleanup guide — treat them all as compromised
>
> Until these steps are complete, anyone with repo access can retrieve the secrets.

基于 Express.js 和 SQLite 的数学学习平台后端服务。

### 安装步骤

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env

# 3. 初始化数据库
node seed/seed_main.js --drop all

# 4. 启动服务器
npm start
```

服务器默认运行在 http://localhost:8888

## 管理工具

```bash
# 创建管理员账户
node admin-tools.js create-admin

# 查看所有用户
node admin-tools.js list

# 更多命令
node admin-tools.js help
```

## 项目结构

```
src/
├── controllers/     # HTTP请求处理
├── services/        # 业务逻辑
├── data/           # 数据库相关
│   ├── repositories/  # 数据访问层
│   └── schema/       # JSON Schema定义
├── models/          # 数据模型
└── auth/           # 认证相关

docs/
├── api/            # API文档
├── deployment/     # 部署指南
└── architecture/   # 架构文档
```

## 环境变量

必需的环境变量（参见 .env.example）：
- `JWT_SECRET` - JWT签名密钥
- `SESSION_SECRET` - 会话密钥
- `ALLOWED_ORIGINS` - CORS允许的源

## 文档

### 核心文档
- [文档中心](docs/index.md) - 所有文档的入口
- [API文档](docs/api/index.md) - 完整的API参考
- [开发指南](docs/DEVELOPMENT.md) - 开发环境设置和规范
- [测试指南](docs/TESTING_GUIDE.md) - 测试策略和最佳实践

### 架构与设计
- [系统架构](docs/architecture/system-overview.md) - 整体架构设计
- [数据流设计](docs/architecture/data-flow.md) - 系统数据流
- [安全架构](docs/architecture/security.md) - 安全设计和实现
- [前端架构](docs/architecture/FRONTEND_ARCHITECTURE_REVIEW.md) - 前端架构分析
- [状态管理](docs/architecture/STATE_MANAGEMENT_OPTIMIZATION_GUIDE.md) - 状态管理优化

### 部署与运维
- [生产部署](docs/deployment/production-setup.md) - 生产环境部署指南
- [扩展指南](docs/deployment/scaling.md) - 系统扩展策略
- [管理员指南](docs/ADMIN_ACCESS_GUIDE.md) - 管理员权限和操作

### 数据库文档
- [数据库结构](docs/DATABASE_STRUCTURE.md) - 数据库表结构
- [数据库Schema](docs/schema/db_schema.md) - 详细的数据库模式
- [Schema版本控制](docs/schema/schema-version-control.md) - Schema版本管理

### 管理后台
- [管理后台入门](docs/admin/getting-started.md) - 管理后台快速开始
- [管理仪表板](docs/admin/dashboard-guide.md) - 仪表板使用指南
- [Schema验证编辑器](docs/admin/schema-validation-editor-guide.md) - Schema编辑器使用
- [验证监控](docs/admin/validation-monitoring-guide.md) - 数据验证监控

### 贡献指南
- [代码规范](docs/contributing/code-style.md) - 代码风格和规范
- [PR指南](docs/contributing/pull-request.md) - 提交PR的流程

### 教程
- [添加新API](docs/tutorials/adding-new-api.md) - 如何添加新的API端点
- [Schema验证](docs/tutorials/schema-validation.md) - Schema验证教程

### 归档文档
- [实现指南归档](docs/archive/implementation-guides/) - 已完成的功能实现文档
- [导入脚本归档](docs/archive/import-scripts/) - 数据导入相关文档
- [测试数据](docs/test-data/) - 测试用例数据