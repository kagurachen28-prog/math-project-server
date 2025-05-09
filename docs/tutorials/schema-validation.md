# Schema 验证开发教程

本教程将指导您完成在 Math Project 项目中实现和使用 Schema 验证的步骤。

## 什么是 Schema 验证

Schema 验证是确保数据结构和内容符合预定义规则的过程。在 Math Project 中，我们使用 JSON Schema 作为验证工具，它可以：

- 验证 API 请求和响应的数据结构
- 确保数据库中存储的数据符合预期
- 提供自动生成的表单界面
- 支持前后端数据一致性

## 准备工作

在开始之前，请确保您已经：

1. 克隆了项目代码库并安装了依赖
2. 熟悉基本的 JSON Schema 语法
3. 了解项目架构和目录结构

## 步骤 1：定义 Schema

所有 Schema 文件都存放在 `src/schema` 目录中，按功能模块分类：

```
src/schema/
├── users/
├── knowledge/
├── problems/
├── exams/
└── ...
```

### 创建新 Schema

1. 确定 Schema 所属模块
2. 在相应目录创建新的 Schema 文件，例如 `src/schema/problems/problem_type.json`
3. 编写符合 JSON Schema 规范的定义

基本 Schema 示例：

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "problem_type.json",
  "title": "问题类型",
  "description": "数学问题的类型定义",
  "type": "object",
  "required": ["id", "name", "description"],
  "properties": {
    "id": {
      "type": "string",
      "description": "问题类型唯一标识符"
    },
    "name": {
      "type": "string",
      "description": "问题类型名称",
      "minLength": 1,
      "maxLength": 50
    },
    "description": {
      "type": "string",
      "description": "问题类型描述",
      "minLength": 1
    },
    "icon": {
      "type": "string",
      "description": "问题类型图标"
    },
    "active": {
      "type": "boolean",
      "description": "是否激活",
      "default": true
    }
  },
  "additionalProperties": false
}
```

## 步骤 2：注册 Schema

创建 Schema 后，需要将其注册到系统中：

1. 打开 `src/schema/registry.js` 文件
2. 导入新创建的 Schema 文件
3. 将 Schema 添加到注册表中

```js
// src/schema/registry.js
const userSchema = require('./users/user.json');
const problemTypeSchema = require('./problems/problem_type.json'); // 导入新 Schema

const schemaRegistry = {
  'user.json': userSchema,
  'problem_type.json': problemTypeSchema, // 注册新 Schema
  // 其他 Schema...
};

module.exports = schemaRegistry;
```

## 步骤 3：使用 Schema 进行验证

### 路由层验证

在路由中使用 Schema 验证请求数据：

```js
// src/routes/problems.js
const express = require('express');
const router = express.Router();
const { validateSchema } = require('../middleware/schema-validator');
const problemController = require('../controllers/problem-controller');

// 使用 Schema 验证中间件
router.post(
  '/types',
  validateSchema('problem_type.json'), // 指定要使用的 Schema
  problemController.createProblemType
);

module.exports = router;
```

### 服务层验证

在服务层使用 Schema 验证数据：

```js
// src/services/problem-service.js
const { validateData } = require('../utils/schema-validator');
const schemaRegistry = require('../schema/registry');

async function createProblemType(typeData) {
  // 验证数据
  const validationResult = validateData(
    typeData,
    schemaRegistry['problem_type.json']
  );
  
  if (!validationResult.valid) {
    throw new Error(`数据验证失败: ${validationResult.errors.join(', ')}`);
  }
  
  // 继续处理有效数据...
}
```

## 步骤 4：添加自定义格式和验证规则

对于复杂验证需求，可以扩展基本的 Schema 验证：

### 自定义格式

```js
// src/utils/schema-validator.js
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

// 添加自定义格式
ajv.addFormat('chinese-mobile', /^1[3-9]\d{9}$/);

// 使用自定义格式
// 在 Schema 中:
// "phone": {
//   "type": "string",
//   "format": "chinese-mobile"
// }
```

### 自定义关键词

```js
// src/utils/schema-validator.js
ajv.addKeyword('uniqueInDatabase', {
  async: true,
  validate: async function(schema, data, parentSchema, dataPath, parentData, propertyName) {
    // 检查数据库中值是否唯一
    const exists = await checkValueExists(schema.collection, propertyName, data);
    return !exists;
  },
  errors: true
});

// 在 Schema 中使用:
// "username": {
//   "type": "string",
//   "uniqueInDatabase": {
//     "collection": "users",
//     "property": "username"
//   }
// }
```

## 步骤 5：创建表单配置

Math Project 支持通过 Schema 自动生成表单界面。添加表单配置：

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "problem_type.json",
  // ... 基本 Schema 定义 ...
  
  "formConfig": {
    "order": ["name", "description", "icon", "active"],
    "uiSchema": {
      "name": {
        "ui:title": "类型名称",
        "ui:placeholder": "请输入问题类型名称"
      },
      "description": {
        "ui:widget": "textarea",
        "ui:title": "类型描述",
        "ui:placeholder": "请输入问题类型描述"
      },
      "icon": {
        "ui:widget": "iconPicker",
        "ui:title": "选择图标"
      },
      "active": {
        "ui:widget": "checkbox",
        "ui:title": "是否激活"
      }
    }
  }
}
```

## 步骤 6：验证和测试

添加自动化测试确保 Schema 按预期工作：

```js
// tests/schema/problem-type.test.js
const { expect } = require('chai');
const { validateData } = require('../../src/utils/schema-validator');
const problemTypeSchema = require('../../src/schema/problems/problem_type.json');

describe('Problem Type Schema Tests', () => {
  it('should validate valid problem type', () => {
    const validType = {
      id: 'mult-choice',
      name: '选择题',
      description: '从给定选项中选择正确答案的题目'
    };
    
    const result = validateData(validType, problemTypeSchema);
    expect(result.valid).to.be.true;
  });
  
  it('should reject invalid problem type', () => {
    const invalidType = {
      id: 'mult-choice',
      // 缺少必填字段 name 和 description
    };
    
    const result = validateData(invalidType, problemTypeSchema);
    expect(result.valid).to.be.false;
    expect(result.errors.length).to.be.greaterThan(0);
  });
});
```

## 步骤 7：版本控制

Schema 变更需要遵循版本控制策略：

1. 对于向后兼容的变更（如添加可选字段），增加次版本号
2. 对于破坏性变更（如修改必填字段），增加主版本号
3. 更新 Schema 后，同步修改客户端，确保前后端一致

详情请参考 [Schema版本控制](/docs/schema/schema-version-control.md) 文档。

## 最佳实践

- **渐进式实施**：从最关键的数据结构开始实施 Schema 验证
- **边界情况**：编写测试覆盖关键边界情况
- **明确错误信息**：自定义错误信息，便于调试
- **常见数据格式复用**：抽取通用格式定义，确保一致性
- **适度验证**：找到验证严格性和灵活性的平衡

## 常见问题解答

### Q: Schema 验证失败，但没有明确错误信息

检查 Schema 定义和验证配置，确保传递了 `{ allErrors: true }` 选项给验证器。

### Q: 如何处理嵌套对象验证

通过引用其他 Schema 或在当前 Schema 中定义子对象：

```json
{
  "properties": {
    "metadata": {
      "type": "object",
      "properties": {
        "createdAt": { "type": "string", "format": "date-time" },
        "updatedAt": { "type": "string", "format": "date-time" }
      }
    }
  }
}
```

### Q: 如何在运行时动态修改 Schema

使用服务层方法动态生成或修改 Schema：

```js
function getSchemaForContext(context) {
  const baseSchema = { ...schemaRegistry['base.json'] };
  
  if (context === 'admin') {
    baseSchema.properties.adminFields = {
      type: 'object',
      properties: { /* 管理员专用字段 */ }
    };
  }
  
  return baseSchema;
}
```

## 相关资源

- [JSON Schema 官方文档](https://json-schema.org/understanding-json-schema/)
- [Schema验证编辑器指南](/docs/admin/schema-validation-editor-guide.md)
- [Schema客户端与服务端整合指南](/docs/schema/schema-client-server-integration.md)
- [添加新API教程](./adding-new-api.md)

## 下一步学习

- 实现复杂的自定义验证器
- 构建基于 Schema 的高级表单
- 集成 Schema 和数据库迁移 