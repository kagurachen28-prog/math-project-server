# 代码风格指南

本文档定义了 Math Project 服务端的代码风格规范和最佳实践，确保代码库的一致性和可维护性。

## 基本原则

1. **可读性优先**：代码是写给人看的，其次才是给计算机执行
2. **一致性**：保持整个代码库风格的一致性
3. **简洁性**：代码应尽可能简洁，但不要以牺牲可读性为代价
4. **可测试性**：代码应易于测试

## JavaScript/TypeScript 风格指南

### 命名约定

#### 变量和函数

- 使用驼峰命名法（camelCase）
- 名称应该清晰表达其用途
- 避免使用单字母变量名（循环迭代器除外）

```javascript
// 良好的命名
const userCount = 10;
function calculateTotalScore(scores) { ... }

// 避免的命名
const u = 10;
function calc(s) { ... }
```

#### 类和构造函数

- 使用帕斯卡命名法（PascalCase）

```javascript
class UserService { ... }
class DatabaseConnection { ... }
```

#### 常量

- 使用全大写，单词间用下划线分隔

```javascript
const MAX_RETRY_COUNT = 3;
const DEFAULT_TIMEOUT = 1000;
```

#### 文件和目录

- 使用小写，单词间用连字符分隔
- 文件名应反映其主要内容

```
user-service.js
knowledge-point-repository.js
```

### 代码结构

#### 导入顺序

按以下顺序组织导入语句：

1. 内置模块
2. 第三方模块
3. 本地模块

```javascript
// 内置模块
const path = require('path');
const fs = require('fs');

// 第三方模块
const express = require('express');
const jwt = require('jsonwebtoken');

// 本地模块
const { User } = require('../models/user');
const logger = require('../utils/logger');
```

#### 函数结构

- 每个函数应只做一件事
- 函数长度不应超过 30 行（有特殊情况除外）
- 参数数量不应超过 3 个，如需更多参数应使用对象

```javascript
// 良好的函数设计
function getUserById(id) {
    return db.query('SELECT * FROM users WHERE id = ?', [id]);
}

// 使用对象传递多个参数
function searchUsers({ name, email, role, limit = 10, offset = 0 }) {
    // ...实现搜索逻辑
}
```

### 注释规范

#### 文件头注释

每个文件应包含简短的描述：

```javascript
/**
 * 用户服务模块
 * 
 * 提供用户相关的业务逻辑实现，包括用户认证、用户信息管理等功能。
 */
```

#### 函数注释

使用 JSDoc 风格注释：

```javascript
/**
 * 根据给定条件搜索用户
 * 
 * @param {Object} options - 搜索选项
 * @param {string} [options.name] - 用户名（支持模糊搜索）
 * @param {string} [options.email] - 用户邮箱
 * @param {string} [options.role] - 用户角色
 * @param {number} [options.limit=10] - 结果数量限制
 * @param {number} [options.offset=0] - 结果偏移量
 * @returns {Promise<Array>} 用户列表
 * @throws {DatabaseError} 数据库错误
 */
async function searchUsers(options) {
    // 实现搜索逻辑
}
```

#### 代码内注释

- 仅为复杂逻辑添加注释
- 使用单行注释说明代码的目的，而非重述代码行为

```javascript
// 良好的注释
// 使用二分查找算法查找已排序的知识点列表
const index = binarySearch(sortedKnowledgePoints, targetId);

// 避免的注释
// 将 i 赋值为 0
let i = 0;
```

### 代码格式

#### 缩进和空格

- 使用 2 个空格进行缩进
- 操作符两侧使用空格
- 逗号后使用空格
- 函数参数括号前不加空格

```javascript
function calculate(x, y) {
  const sum = x + y;
  return sum * 2;
}
```

#### 行长度

- 每行代码不超过 100 个字符
- 超长行应适当换行

```javascript
// 长函数调用的换行
someFunction(
  longArgument1,
  longArgument2,
  longArgument3
);

// 长条件语句的换行
if (
  condition1 &&
  condition2 &&
  condition3
) {
  // 代码块
}
```

### Error 处理

#### 异步错误处理

使用 async/await 和 try/catch 处理异步错误：

```javascript
async function getUserData(userId) {
  try {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError(`User with ID ${userId} not found`);
    }
    return user;
  } catch (error) {
    logger.error(`Failed to get user data: ${error.message}`, { userId, error });
    throw error; // 重新抛出或转换为应用错误
  }
}
```

#### 自定义错误类

定义和使用自定义错误类：

```javascript
class ApplicationError extends Error {
  constructor(message, status = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

class NotFoundError extends ApplicationError {
  constructor(message) {
    super(message, 404, 'NOT_FOUND');
  }
}
```

### 测试规范

#### 测试文件组织

- 测试文件应放在 `__tests__` 目录下
- 测试文件名应与被测试文件对应，并以 `.test.js` 结尾

```
src/
  services/
    user-service.js
  __tests__/
    services/
      user-service.test.js
```

#### 测试命名

测试名称应清晰描述测试内容：

```javascript
describe('UserService', () => {
  describe('getUserById', () => {
    it('should return user when valid ID is provided', () => {
      // 测试实现
    });
    
    it('should throw NotFoundError when user does not exist', () => {
      // 测试实现
    });
  });
});
```

## SQL 查询风格

### 格式化

- SQL 关键字使用大写
- 表名和列名使用小写，单词间用下划线分隔
- 复杂查询使用适当的缩进和换行

```sql
SELECT
  u.id,
  u.username,
  u.email,
  r.name AS role_name
FROM
  users u
JOIN
  roles r ON u.role_id = r.id
WHERE
  u.is_active = 1
  AND u.created_at > ?
ORDER BY
  u.username ASC
LIMIT 10;
```

### 查询参数

- 始终使用参数化查询，避免 SQL 注入
- 不要直接拼接用户输入的 SQL

```javascript
// 良好的实践
db.query('SELECT * FROM users WHERE email = ?', [email]);

// 避免的实践
db.query(`SELECT * FROM users WHERE email = '${email}'`); // SQL 注入风险
```

## 工具和配置

### ESLint

项目使用 ESLint 进行代码质量检查。配置文件位于项目根目录的 `.eslintrc.js`：

```javascript
module.exports = {
  extends: [
    'eslint:recommended',
    'plugin:node/recommended'
  ],
  rules: {
    // 项目特定规则
  }
};
```

### Prettier

使用 Prettier 自动格式化代码。配置文件位于 `.prettierrc.js`：

```javascript
module.exports = {
  semi: true,
  trailingComma: 'all',
  singleQuote: true,
  printWidth: 100,
  tabWidth: 2,
};
```

### Git Hooks

项目使用 Husky 在提交前运行代码检查和测试：

```json
// package.json 片段
{
  "husky": {
    "hooks": {
      "pre-commit": "lint-staged",
      "pre-push": "npm test"
    }
  },
  "lint-staged": {
    "*.js": ["eslint --fix", "prettier --write", "git add"]
  }
}
```

## 最佳实践

### 代码就是文档

- 代码本身应当是最好的文档
- 使用清晰的命名和结构，减少对注释的依赖
- 复杂逻辑需要添加适当注释

### 简单优先

- 选择简单明了的实现而非复杂精巧的解决方案
- 宁可多写几行代码，也要保证可读性和可维护性
- 不为了抽象而抽象，抽象应有明确的价值

### 重复代码管理

- 同样的代码出现三次以上时，考虑抽取为函数或类
- 抽取时确保新的抽象确实带来价值，而不是徒增复杂性
- 抽取的函数应有明确的单一职责

### 变量作用域

- 尽可能减小变量作用域
- 避免使用全局变量
- 优先使用 const，其次是 let，避免使用 var

### 错误处理和日志

- 错误信息应具体且有帮助
- 关键操作应记录日志
- 敏感信息（如密码、令牌）不应出现在日志中

## 代码审查

### 审查清单

在提交代码审查前，检查以下项目：

1. 代码是否遵循项目风格指南
2. 是否添加了适当的测试
3. 错误处理是否完善
4. 代码是否简洁明了
5. 命名是否清晰表达意图
6. 是否存在潜在的安全问题
7. 是否添加了必要的文档

### 审查流程

1. 提交 Pull Request 前，确保代码通过所有检查和测试
2. 在 PR 描述中清晰说明变更的目的和内容
3. 回应审查者的反馈并进行必要的修改
4. 获得至少一位核心开发者的批准后才能合并

## 相关文档

- [Pull Request 流程](./pull-request.md)：PR 提交和审核流程
- [项目结构](../architecture/project-structure.md)：项目目录组织说明 