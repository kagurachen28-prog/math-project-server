# 数学项目服务端

这是一个基于 Express.js 和 SQLite 的数学学习平台后端服务。

## 功能特点

- 用户认证（本地账户、Google、Apple、微信）
- 知识点管理
- 数学问题库
- 竞赛信息
- 考试系统
- 支付集成
- Schema验证规则编辑系统（支持技术和非技术用户）

## 安装步骤

1. 克隆仓库
```bash
git clone <repository-url>
cd math-project-server
```

2. 安装依赖
```bash
npm install
```

3. 配置环境变量
```bash
# 复制示例配置文件
cp .env.example .env

# 编辑.env文件，填入您的配置
```

4. 初始化数据库
```bash
# 初始化所有表
node seed/seed_main.js --drop all

# 或者只初始化部分表
node seed/seed_main.js knowledge,problems
```

5. 启动服务器
```bash
npm start
```

## 用户管理

使用 `admin-tools.js` 脚本可以管理用户账户：

```bash
# 显示帮助信息
node admin-tools.js help

# 列出所有用户
node admin-tools.js list

# 创建管理员账户（交互式）
node admin-tools.js create-admin

# 创建管理员账户（直接提供参数）
node admin-tools.js create-admin user@example.com secure_password

# 重置用户密码
node admin-tools.js reset-password 1

# 更新用户信息
node admin-tools.js update-user 1 name "新名称"
```

## 默认管理员账户

系统预设了以下管理员账户：

| 用户名 | 密码 |
|--------|------|
| admin | password |
| touchskyer | qwert_12345 |
| suri | pi3.1415 |

首次安装后可以使用这些账户登录系统。出于安全考虑，建议在生产环境中更改这些默认密码。

## API文档

主要API端点：

- `POST /api/login`: 用户登录
- `GET /api/knowledge`: 获取知识点列表
- `GET /api/problems`: 获取问题列表
- `POST /api/exam/submit`: 提交考试答案
- `GET /api/exam/history`: 获取考试历史

更多API文档请参考 [API_DOCS.md](API_DOCS.md)

## 数据库模式

系统使用SQLite数据库，主要表结构：

- `users`: 用户信息
- `knowledge_points`: 知识点
- `problems`: 问题库
- `exams`: 考试记录
- `competitions`: 竞赛信息

## 环境变量配置

重要的环境变量：

- `JWT_SECRET`: JWT签名密钥
- `SESSION_SECRET`: 会话密钥
- `ADMIN_USERNAME`/`ADMIN_PASSWORD`: 初始管理员凭据
- `ALLOWED_ORIGINS`: CORS允许的源

## 开发指南

### 代码结构

- `/routes`: API路由
- `/seed`: 数据库初始化脚本
- `/images`: 存储上传的图片

### 运行测试

```bash
npm test
```

## 安全说明

- 所有密码都使用bcrypt加密存储
- 认证使用JWT令牌
- 实现了速率限制防止暴力攻击
- 使用helmet中间件增强安全性