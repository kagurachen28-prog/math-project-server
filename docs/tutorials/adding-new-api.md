# 添加新 API 端点教程

本教程详细说明如何在 Math Project 服务端添加新的 API 端点，包括从设计到实现的完整流程。

## 概述

添加新 API 端点的完整流程包括以下步骤：

```
┌─────────────────┐
│ 1. 设计 API     │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 2. 创建模型     │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 3. 实现仓库层   │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 4. 实现服务层   │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 5. 实现控制器   │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 6. 注册路由     │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 7. 编写测试     │
└────────┬────────┘
         ▼
┌─────────────────┐
│ 8. 更新文档     │
└─────────────────┘
```

## 1. 设计 API

### 定义端点信息

首先，明确定义 API 端点的关键信息：

- **URI**：端点的路径（例如：`/api/courses`）
- **HTTP 方法**：GET, POST, PUT, DELETE 等
- **请求参数**：查询参数、URL 参数、请求体
- **响应格式**：返回的数据结构
- **错误处理**：可能的错误状态和响应
- **认证要求**：是否需要认证以及需要什么权限

### 设计 Schema

为请求和响应定义 JSON Schema，确保数据验证和一致性：

```javascript
// 课程请求 Schema 示例
const courseRequestSchema = {
  type: 'object',
  required: ['name', 'description', 'gradeLevel'],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 100 },
    description: { type: 'string', maxLength: 1000 },
    gradeLevel: { type: 'integer', minimum: 1, maximum: 12 },
    subjects: { 
      type: 'array', 
      items: { type: 'string' } 
    }
  }
};

// 课程响应 Schema 示例
const courseResponseSchema = {
  type: 'object',
  required: ['id', 'name', 'description', 'gradeLevel', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'integer' },
    name: { type: 'string' },
    description: { type: 'string' },
    gradeLevel: { type: 'integer' },
    subjects: { 
      type: 'array', 
      items: { type: 'string' } 
    },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
};
```

保存 Schema 到 `src/schemas/courses.js` 文件。

## 2. 创建模型

### 定义模型结构

在 `src/models` 目录下创建模型文件，定义数据结构和验证规则：

```javascript
// src/models/course.js
const Joi = require('joi');

// 模型定义
class Course {
  constructor(data = {}) {
    this.id = data.id;
    this.name = data.name;
    this.description = data.description;
    this.gradeLevel = data.gradeLevel;
    this.subjects = data.subjects || [];
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }
  
  // 模型验证
  static validate(course) {
    const schema = Joi.object({
      id: Joi.number().integer(),
      name: Joi.string().min(1).max(100).required(),
      description: Joi.string().max(1000).required(),
      gradeLevel: Joi.number().integer().min(1).max(12).required(),
      subjects: Joi.array().items(Joi.string()),
      createdAt: Joi.date().iso(),
      updatedAt: Joi.date().iso()
    });
    
    return schema.validate(course);
  }
  
  // 将数据库结果转换为模型实例
  static fromDb(dbRecord) {
    if (!dbRecord) return null;
    
    return new Course({
      id: dbRecord.id,
      name: dbRecord.name,
      description: dbRecord.description,
      gradeLevel: dbRecord.grade_level,
      subjects: dbRecord.subjects ? JSON.parse(dbRecord.subjects) : [],
      createdAt: dbRecord.created_at,
      updatedAt: dbRecord.updated_at
    });
  }
  
  // 将模型实例转换为数据库格式
  toDb() {
    return {
      name: this.name,
      description: this.description,
      grade_level: this.gradeLevel,
      subjects: JSON.stringify(this.subjects)
    };
  }
}

module.exports = Course;
```

## 3. 实现仓库层

### 创建仓库类

在 `src/data/repositories` 目录下创建仓库文件，负责数据库操作：

```javascript
// src/data/repositories/course-repository.js
const db = require('../db');
const Course = require('../../models/course');

class CourseRepository {
  // 获取所有课程
  async getAll() {
    const courses = await db.all('SELECT * FROM courses ORDER BY name ASC');
    return courses.map(Course.fromDb);
  }
  
  // 根据 ID 获取单个课程
  async getById(id) {
    const course = await db.get('SELECT * FROM courses WHERE id = ?', [id]);
    return Course.fromDb(course);
  }
  
  // 创建新课程
  async create(courseData) {
    const course = new Course(courseData);
    const dbRecord = course.toDb();
    
    const result = await db.run(
      'INSERT INTO courses (name, description, grade_level, subjects, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        dbRecord.name,
        dbRecord.description,
        dbRecord.grade_level,
        dbRecord.subjects,
        new Date().toISOString(),
        new Date().toISOString()
      ]
    );
    
    return this.getById(result.lastID);
  }
  
  // 更新课程
  async update(id, courseData) {
    const existingCourse = await this.getById(id);
    if (!existingCourse) return null;
    
    const updatedCourse = new Course({
      ...existingCourse,
      ...courseData,
      updatedAt: new Date().toISOString()
    });
    
    const dbRecord = updatedCourse.toDb();
    
    await db.run(
      'UPDATE courses SET name = ?, description = ?, grade_level = ?, subjects = ?, updated_at = ? WHERE id = ?',
      [
        dbRecord.name,
        dbRecord.description,
        dbRecord.grade_level,
        dbRecord.subjects,
        updatedCourse.updatedAt,
        id
      ]
    );
    
    return this.getById(id);
  }
  
  // 删除课程
  async delete(id) {
    const course = await this.getById(id);
    if (!course) return false;
    
    await db.run('DELETE FROM courses WHERE id = ?', [id]);
    return true;
  }
}

module.exports = new CourseRepository();
```

## 4. 实现服务层

### 创建服务类

在 `src/services` 目录下创建服务文件，实现业务逻辑：

```javascript
// src/services/course-service.js
const courseRepository = require('../data/repositories/course-repository');
const Course = require('../models/course');
const { NotFoundError, ValidationError } = require('../utils/errors');

class CourseService {
  // 获取所有课程
  async getAllCourses() {
    return courseRepository.getAll();
  }
  
  // 根据 ID 获取课程
  async getCourseById(id) {
    const course = await courseRepository.getById(id);
    if (!course) {
      throw new NotFoundError(`Course with ID ${id} not found`);
    }
    return course;
  }
  
  // 创建新课程
  async createCourse(courseData) {
    // 验证数据
    const { error } = Course.validate(courseData);
    if (error) {
      throw new ValidationError(`Invalid course data: ${error.message}`);
    }
    
    // 创建课程
    return courseRepository.create(courseData);
  }
  
  // 更新课程
  async updateCourse(id, courseData) {
    // 验证数据
    const { error } = Course.validate({ id, ...courseData });
    if (error) {
      throw new ValidationError(`Invalid course data: ${error.message}`);
    }
    
    // 更新课程
    const updatedCourse = await courseRepository.update(id, courseData);
    if (!updatedCourse) {
      throw new NotFoundError(`Course with ID ${id} not found`);
    }
    
    return updatedCourse;
  }
  
  // 删除课程
  async deleteCourse(id) {
    const deleted = await courseRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError(`Course with ID ${id} not found`);
    }
    return { success: true };
  }
}

module.exports = new CourseService();
```

## 5. 实现控制器

### 创建控制器

在 `src/controllers` 目录下创建控制器文件，处理 HTTP 请求和响应：

```javascript
// src/controllers/course-controller.js
const courseService = require('../services/course-service');
const { asyncHandler } = require('../middleware/async-handler');
const { validateSchema } = require('../middleware/schema-validator');
const { courseRequestSchema } = require('../schemas/courses');

// 获取所有课程
const getAllCourses = asyncHandler(async (req, res) => {
  const courses = await courseService.getAllCourses();
  res.json(courses);
});

// 获取单个课程
const getCourseById = asyncHandler(async (req, res) => {
  const course = await courseService.getCourseById(req.params.id);
  res.json(course);
});

// 创建课程
const createCourse = [
  validateSchema(courseRequestSchema),
  asyncHandler(async (req, res) => {
    const course = await courseService.createCourse(req.body);
    res.status(201).json(course);
  })
];

// 更新课程
const updateCourse = [
  validateSchema(courseRequestSchema),
  asyncHandler(async (req, res) => {
    const course = await courseService.updateCourse(req.params.id, req.body);
    res.json(course);
  })
];

// 删除课程
const deleteCourse = asyncHandler(async (req, res) => {
  await courseService.deleteCourse(req.params.id);
  res.status(204).end();
});

module.exports = {
  getAllCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse
};
```

## 6. 注册路由

### 创建路由文件

在 `src/routes` 目录下创建路由文件：

```javascript
// src/routes/course-routes.js
const express = require('express');
const courseController = require('../controllers/course-controller');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorization');

const router = express.Router();

// 获取所有课程
router.get('/', courseController.getAllCourses);

// 获取单个课程
router.get('/:id', courseController.getCourseById);

// 创建课程 (需要认证和权限)
router.post('/', 
  authenticate,
  authorize(['admin', 'teacher']), 
  courseController.createCourse
);

// 更新课程 (需要认证和权限)
router.put('/:id', 
  authenticate,
  authorize(['admin', 'teacher']), 
  courseController.updateCourse
);

// 删除课程 (需要认证和权限)
router.delete('/:id', 
  authenticate,
  authorize(['admin']), 
  courseController.deleteCourse
);

module.exports = router;
```

### 注册到主路由

在 `src/routes/index.js` 中注册新的路由：

```javascript
// src/routes/index.js
const express = require('express');
const userRoutes = require('./user-routes');
const knowledgePointRoutes = require('./knowledge-point-routes');
const courseRoutes = require('./course-routes'); // 引入课程路由

const router = express.Router();

// API 路由
router.use('/api/users', userRoutes);
router.use('/api/knowledge-points', knowledgePointRoutes);
router.use('/api/courses', courseRoutes); // 注册课程路由

module.exports = router;
```

## 7. 编写测试

### 单元测试

为服务层创建单元测试：

```javascript
// __tests__/services/course-service.test.js
const courseService = require('../../src/services/course-service');
const courseRepository = require('../../src/data/repositories/course-repository');
const { NotFoundError, ValidationError } = require('../../src/utils/errors');

// 模拟仓库
jest.mock('../../src/data/repositories/course-repository');

describe('CourseService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });
  
  describe('getCourseById', () => {
    it('should return course when valid ID is provided', async () => {
      // 准备
      const mockCourse = { id: 1, name: 'Math 101' };
      courseRepository.getById.mockResolvedValue(mockCourse);
      
      // 执行
      const result = await courseService.getCourseById(1);
      
      // 验证
      expect(result).toEqual(mockCourse);
      expect(courseRepository.getById).toHaveBeenCalledWith(1);
    });
    
    it('should throw NotFoundError when course does not exist', async () => {
      // 准备
      courseRepository.getById.mockResolvedValue(null);
      
      // 执行和验证
      await expect(courseService.getCourseById(999))
        .rejects
        .toThrow(NotFoundError);
    });
  });
  
  // 其他测试用例...
});
```

### 集成测试

创建 API 集成测试：

```javascript
// __tests__/api/courses-api.test.js
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/data/db');
const { generateToken } = require('../test-utils');

describe('Courses API', () => {
  beforeAll(async () => {
    // 设置测试数据库
    await db.run('DELETE FROM courses');
    await db.run(`
      INSERT INTO courses (id, name, description, grade_level, subjects, created_at, updated_at)
      VALUES (1, 'Math 101', 'Basic mathematics', 5, '["algebra", "geometry"]', '2023-01-01T00:00:00.000Z', '2023-01-01T00:00:00.000Z')
    `);
  });
  
  afterAll(async () => {
    // 清理测试数据
    await db.run('DELETE FROM courses');
  });
  
  describe('GET /api/courses', () => {
    it('should return all courses', async () => {
      const res = await request(app)
        .get('/api/courses')
        .expect(200);
        
      expect(res.body).toBeInstanceOf(Array);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty('id');
      expect(res.body[0]).toHaveProperty('name');
    });
  });
  
  describe('POST /api/courses', () => {
    it('should create a new course when valid data is provided', async () => {
      const token = generateToken({ id: 1, role: 'admin' });
      
      const courseData = {
        name: 'Physics 101',
        description: 'Basic physics concepts',
        gradeLevel: 8,
        subjects: ['mechanics', 'thermodynamics']
      };
      
      const res = await request(app)
        .post('/api/courses')
        .set('Authorization', `Bearer ${token}`)
        .send(courseData)
        .expect(201);
        
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe(courseData.name);
    });
    
    it('should return 401 when not authenticated', async () => {
      await request(app)
        .post('/api/courses')
        .send({ name: 'Test Course' })
        .expect(401);
    });
  });
  
  // 其他测试用例...
});
```

## 8. 更新文档

### 更新 API 文档

在 `docs/api` 目录下更新 API 文档：

```markdown
# 课程 API

本文档描述课程管理相关的 API 端点。

## 获取所有课程

获取系统中的所有课程。

**URL**: `/api/courses`

**方法**: `GET`

**认证要求**: 无

### 成功响应

**状态码**: `200 OK`

**响应示例**:

```json
[
  {
    "id": 1,
    "name": "Math 101",
    "description": "Basic mathematics",
    "gradeLevel": 5,
    "subjects": ["algebra", "geometry"],
    "createdAt": "2023-01-01T00:00:00.000Z",
    "updatedAt": "2023-01-01T00:00:00.000Z"
  },
  // ...更多课程
]
```

## 获取单个课程

根据 ID 获取特定课程的详细信息。

**URL**: `/api/courses/:id`

**方法**: `GET`

**URL 参数**:

- `id` - 课程 ID

**认证要求**: 无

### 成功响应

**状态码**: `200 OK`

**响应示例**:

```json
{
  "id": 1,
  "name": "Math 101",
  "description": "Basic mathematics",
  "gradeLevel": 5,
  "subjects": ["algebra", "geometry"],
  "createdAt": "2023-01-01T00:00:00.000Z",
  "updatedAt": "2023-01-01T00:00:00.000Z"
}
```

### 错误响应

**状态码**: `404 Not Found`

**响应示例**:

```json
{
  "error": "Not Found",
  "message": "Course with ID 999 not found",
  "statusCode": 404
}
```

## 创建课程

创建新的课程。

**URL**: `/api/courses`

**方法**: `POST`

**认证要求**: 是（管理员或教师角色）

**请求体**:

```json
{
  "name": "Physics 101",
  "description": "Basic physics concepts",
  "gradeLevel": 8,
  "subjects": ["mechanics", "thermodynamics"]
}
```

### 成功响应

**状态码**: `201 Created`

**响应示例**:

```json
{
  "id": 2,
  "name": "Physics 101",
  "description": "Basic physics concepts",
  "gradeLevel": 8,
  "subjects": ["mechanics", "thermodynamics"],
  "createdAt": "2023-05-10T15:30:00.000Z",
  "updatedAt": "2023-05-10T15:30:00.000Z"
}
```

### 错误响应

**状态码**: `400 Bad Request`

**响应示例**:

```json
{
  "error": "Bad Request",
  "message": "Invalid course data: \"name\" is required",
  "statusCode": 400
}
```

## 更新课程

更新现有课程。

**URL**: `/api/courses/:id`

**方法**: `PUT`

**URL 参数**:

- `id` - 课程 ID

**认证要求**: 是（管理员或教师角色）

**请求体**:

```json
{
  "name": "Physics 101 Advanced",
  "description": "Advanced physics concepts",
  "gradeLevel": 9,
  "subjects": ["mechanics", "thermodynamics", "optics"]
}
```

### 成功响应

**状态码**: `200 OK`

**响应示例**:

```json
{
  "id": 2,
  "name": "Physics 101 Advanced",
  "description": "Advanced physics concepts",
  "gradeLevel": 9,
  "subjects": ["mechanics", "thermodynamics", "optics"],
  "createdAt": "2023-05-10T15:30:00.000Z",
  "updatedAt": "2023-05-10T16:45:00.000Z"
}
```

## 删除课程

删除课程。

**URL**: `/api/courses/:id`

**方法**: `DELETE`

**URL 参数**:

- `id` - 课程 ID

**认证要求**: 是（仅管理员角色）

### 成功响应

**状态码**: `204 No Content`

### 错误响应

**状态码**: `404 Not Found`

**响应示例**:

```json
{
  "error": "Not Found",
  "message": "Course with ID 999 not found",
  "statusCode": 404
}
```
```

### 更新主文档

在文档主页中添加新的 API 文档链接：

```markdown
# API 文档

## 用户相关 API

- [认证 API](./auth.md) - 用户认证和授权
- [用户管理 API](./users.md) - 用户账户管理

## 内容相关 API

- [知识点 API](./knowledge-points.md) - 知识点管理
- [课程 API](./courses.md) - 课程管理（新增）

## 考试相关 API

- [考试 API](./exams.md) - 考试创建和评分
```

## 注意事项和最佳实践

### API 设计最佳实践

1. **遵循 RESTful 原则**
   - 使用合适的 HTTP 方法（GET, POST, PUT, DELETE）
   - 使用名词而非动词作为资源名称
   - 使用复数形式表示集合资源

2. **一致性**
   - 保持命名风格的一致
   - 错误响应格式一致
   - URL 结构一致

3. **版本控制**
   - 如需添加 API 版本，可以使用 URL 路径（`/api/v1/courses`）

### 代码组织最佳实践

1. **分层架构**
   - 严格遵循控制器-服务-仓库分层
   - 确保每一层只依赖其下一层

2. **错误处理**
   - 在服务层抛出业务错误
   - 在全局错误处理中间件中捕获

3. **测试覆盖**
   - 单元测试覆盖服务层逻辑
   - 集成测试覆盖 API 端点

## 小结

通过本教程，您已经学习了如何在 Math Project 服务端添加新的 API 端点，包括：

1. 设计 API 和 Schema
2. 创建模型定义
3. 实现数据访问层（仓库）
4. 实现业务逻辑层（服务）
5. 实现 HTTP 处理层（控制器）
6. 注册 API 路由
7. 编写单元测试和集成测试
8. 更新 API 文档

遵循这些步骤和最佳实践，您可以保持代码库的一致性和可维护性。

## 相关文档

- [代码风格指南](../contributing/code-style.md)
- [Schema 验证教程](./schema-validation.md)
- [测试策略](../testing/unit_test_plan.md) 