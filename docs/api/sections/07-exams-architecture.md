# 考试模块文档

本文档描述了数学项目中考试模块的结构和使用方法。

## 概述

考试模块提供三种类型的考试功能：

1. **官方考试 (Official Exams)**: 官方竞赛试卷（例如 AMC 10A 2023）
2. **模拟考试 (Mock Exams)**: 用户创建的练习考试
3. **AI生成考试 (AI-Generated Exams)**: 通过AI辅助创建的考试

## 数据架构

每种考试类型都有自己的表和特定字段：

- `exam_official`: 官方考试，包含试卷类型(A/B)区分
- `exam_mock`: 用户创建的模拟考试
- `exam_ai_generated`: AI生成的考试，包含提示词和模型信息

所有考试都包含`metadata` JSON字段，允许在不更改架构的情况下进行扩展。

### Schema结构

考试模块使用JSON Schema进行数据验证，遵循项目的分层Schema设计：

- **基础Schema**: 定义基本数据结构
- **请求/响应Schema**: 定义API接口的输入输出格式

详细的Schema文档请参见 `src/data/schema/current/` 目录。

## API端点

### 官方考试

```
GET /api/exams/official                      - 获取官方考试列表
GET /api/exams/official/:id                  - 获取特定的官方考试
POST /api/exams/official                     - 创建官方考试（仅管理员）
PUT /api/exams/official/:id                  - 更新官方考试（仅管理员）
DELETE /api/exams/official/:id               - 删除官方考试（仅管理员）
```

### 模拟考试

```
GET /api/exams/mock                          - 获取模拟考试列表
GET /api/exams/mock/:id                      - 获取特定的模拟考试
POST /api/exams/mock                         - 创建模拟考试
PUT /api/exams/mock/:id                      - 更新模拟考试（仅创建者或管理员）
DELETE /api/exams/mock/:id                   - 删除模拟考试（仅创建者或管理员）
```

### AI生成考试

```
GET /api/exams/ai-generated                  - 获取AI生成的考试列表
GET /api/exams/ai-generated/:id              - 获取特定的AI生成考试
POST /api/exams/ai-generated                 - 创建AI生成考试
PUT /api/exams/ai-generated/:id              - 更新AI生成考试（仅创建者或管理员）
DELETE /api/exams/ai-generated/:id           - 删除AI生成考试（仅创建者或管理员）
```

### 考试题目关联

```
POST /api/exams/:type/:id/problems           - 向考试添加题目
DELETE /api/exams/:type/:id/problems/:problemId - 从考试中移除题目
```

### 考试结果管理

```
GET /api/exam-results                        - 获取考试结果列表（过滤选项）
GET /api/exam-results/:id                    - 获取特定考试结果
POST /api/exam-results                       - 提交新的考试结果
PUT /api/exam-results/:id                    - 更新考试结果（评分）
GET /api/exam-results/exam/:examId           - 获取特定考试的所有结果（仅管理员）
```

## 请求/响应示例

### 创建官方考试

**请求:**
```http
POST /api/exams/official
Content-Type: application/json

{
  "competition_id": 1,
  "year": 2025,
  "paper_type": "A",
  "duration_minutes": 75,
  "question_count": 25,
  "total_score": 100,
  "pass_score": 60,
  "title": "AMC 10A 2025",
  "description": "American Mathematics Competition 10A",
  "language": "en",
  "metadata": {
    "difficulty_level": 3,
    "target_grade": "10-12"
  }
}
```

**响应:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "competition_id": 1,
  "year": 2025,
  "paper_type": "A",
  "duration_minutes": 75,
  "question_count": 25,
  "total_score": 100,
  "pass_score": 60,
  "title": "AMC 10A 2025",
  "description": "American Mathematics Competition 10A",
  "language": "en",
  "metadata": {
    "difficulty_level": 3,
    "target_grade": "10-12"
  }
}
```

### 创建模拟考试

**请求:**
```http
POST /api/exams/mock
Content-Type: application/json

{
  "competition_id": 1,
  "year": 2025,
  "title": "AMC 10 Practice Exam",
  "duration_minutes": 75,
  "question_count": 25,
  "total_score": 100,
  "pass_score": 60,
  "description": "Practice exam for AMC 10",
  "is_public": true,
  "language": "en",
  "metadata": {
    "focus_topics": ["geometry", "algebra"]
  }
}
```

**响应:**
```json
{
  "id": "661f9511-f39c-52e5-b822-557766551111",
  "user_id": 42,
  "competition_id": 1,
  "year": 2025,
  "title": "AMC 10 Practice Exam",
  "duration_minutes": 75,
  "question_count": 25,
  "total_score": 100,
  "pass_score": 60,
  "description": "Practice exam for AMC 10",
  "is_public": true,
  "language": "en",
  "metadata": {
    "focus_topics": ["geometry", "algebra"]
  }
}
```

### 创建AI生成考试

**请求:**
```http
POST /api/exams/ai-generated
Content-Type: application/json

{
  "competition_id": 1,
  "year": 2025,
  "title": "AI-Generated AMC 10 Practice",
  "duration_minutes": 75,
  "question_count": 25,
  "total_score": 100,
  "pass_score": 60,
  "prompt": "Create an AMC 10 style exam with geometry focus",
  "model_version": "GPT-4",
  "is_public": true,
  "language": "en",
  "metadata": {
    "difficulty": 3,
    "generation_params": {
      "temperature": 0.7,
      "focus_topics": ["geometry"]
    }
  }
}
```

**响应:**
```json
{
  "id": "772a0622-g40d-63f6-c933-668877662222",
  "user_id": 42,
  "competition_id": 1,
  "year": 2025,
  "title": "AI-Generated AMC 10 Practice",
  "duration_minutes": 75,
  "question_count": 25,
  "total_score": 100,
  "pass_score": 60,
  "prompt": "Create an AMC 10 style exam with geometry focus",
  "model_version": "GPT-4",
  "is_public": true,
  "language": "en",
  "metadata": {
    "difficulty": 3,
    "generation_params": {
      "temperature": 0.7,
      "focus_topics": ["geometry"]
    }
  }
}
```

### 向考试添加题目

**请求:**
```http
POST /api/exams/official/550e8400-e29b-41d4-a716-446655440000/problems
Content-Type: application/json

{
  "problems": [
    { "problem_id": 101, "problem_index": 1, "points": 4 },
    { "problem_id": 102, "problem_index": 2, "points": 4 },
    { "problem_id": 103, "problem_index": 3, "points": 4 }
  ]
}
```

**响应:**
```json
{
  "success": true,
  "message": "题目已成功添加到考试",
  "added_problems": [
    {
      "id": "12345678-e89b-12d3-a456-426614174000",
      "exam_id": "550e8400-e29b-41d4-a716-446655440000",
      "exam_type": "official",
      "problem_id": 101,
      "problem_index": 1,
      "points": 4
    },
    {
      "id": "12345679-e89b-12d3-a456-426614174001",
      "exam_id": "550e8400-e29b-41d4-a716-446655440000",
      "exam_type": "official",
      "problem_id": 102,
      "problem_index": 2,
      "points": 4
    },
    {
      "id": "12345680-e89b-12d3-a456-426614174002",
      "exam_id": "550e8400-e29b-41d4-a716-446655440000",
      "exam_type": "official",
      "problem_id": 103,
      "problem_index": 3,
      "points": 4
    }
  ]
}
```

### 提交考试结果

**请求:**
```http
POST /api/exam-results
Content-Type: application/json

{
  "exam_id": "550e8400-e29b-41d4-a716-446655440000", 
  "status": "completed",
  "start_time": "2025-05-10T13:00:00.000Z",
  "submit_time": "2025-05-10T14:15:00.000Z",
  "answers": [
    { "problem_id": 101, "answer": "B", "points_earned": 4 },
    { "problem_id": 102, "answer": "C", "points_earned": 4 },
    { "problem_id": 103, "answer": "A", "points_earned": 0 }
  ]
}
```

**响应:**
```json
{
  "id": "883b1733-h51e-74g7-d044-779988773333",
  "user_id": 42,
  "exam_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "start_time": "2025-05-10T13:00:00.000Z",
  "submit_time": "2025-05-10T14:15:00.000Z",
  "total_score": 8,
  "passing_score": 6,
  "is_passed": true
}
```

## 客户端集成

客户端的 `ExamsManager` 组件提供管理考试的UI界面，包含各种考试类型的标签页和适当的表单用于创建和编辑考试。

## 身份验证和权限

- **官方考试**: 只有管理员可以创建和编辑
- **模拟考试**: 任何已认证用户可以创建；所有者或管理员可以编辑
- **AI生成考试**: 任何已认证用户可以创建；所有者或管理员可以编辑
- **考试结果**: 用户只能查看自己的结果；管理员可以查看任何人的结果

## Schema验证

所有API请求都使用Ajv库根据JSON Schema进行验证：

```javascript
const validateSchema = require('../middleware/schemaValidation').validateSchema;

// 在路由定义中使用：
router.post('/exams/official', authenticateToken, checkAdminRole, validateSchema('official_exam_schema'), (req, res) => {
  // 处理已验证的请求
});
```