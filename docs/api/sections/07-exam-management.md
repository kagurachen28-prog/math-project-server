# Math Project API 文档 - 考试管理

## 考试管理API端点

### `GET /api/exams`

- **描述**: 获取考试列表，支持分页和过滤
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 查询参数:
    - `type` (可选): 考试类型 (`official`, `mock`, `ai`)
    - `page` (可选): 页码，默认为1
    - `limit` (可选): 每页项目数，默认为20
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "exams": [
        {
          "id": "exam123",
          "type": "official",
          "title": "AMC 10A 2023",
          "description": "American Mathematics Competitions 10A 2023",
          "duration_minutes": 75,
          "question_count": 25,
          "metadata": {
            "competition_id": 1,
            "year": 2023,
            "paper_type": "A"
          }
        }
      ],
      "pagination": {
        "total": 50,
        "page": 1,
        "limit": 20,
        "pages": 3
      }
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams?type=official&page=1&limit=20"
  ```

### `GET /api/exams/:id`

- **描述**: 获取特定考试的详细信息
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `id` (必需): 考试ID
  - 查询参数:
    - `include_problems` (可选): 是否包含问题内容 (true/false)
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "exam": {
        "id": "exam123",
        "type": "official",
        "title": "AMC 10A 2023",
        "description": "American Mathematics Competitions 10A 2023",
        "duration_minutes": 75,
        "problems": [
          {
            "problem_id": "prob1",
            "order": 1,
            "section": "algebra",
            "title": "Linear Equation",
            "content": "Solve for x: 2x + 3 = 9",
            "options": ["3", "4", "5", "6", "None of the above"]
          }
        ],
        "metadata": {
          "competition_id": 1,
          "year": 2023,
          "paper_type": "A"
        }
      }
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams/exam123?include_problems=true"
  ```

### `POST /api/exams/official`

- **描述**: 创建新的官方考试
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "competition_id": 1,
      "year": 2023,
      "paper_type": "A",
      "duration_minutes": 75,
      "problems": [
        {
          "problem_id": "prob1",
          "order": 1,
          "section": "algebra"
        }
      ]
    }
    ```
- **响应**:
  - 状态: 201 Created
    ```json
    {
      "status": "success",
      "exam_id": "exam123"
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/exams/official \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

### `POST /api/exams/mock`

- **描述**: 创建新的模拟考试
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "title": "Mock Exam - Algebra Practice",
      "description": "Practice exam focusing on algebraic concepts",
      "is_public": true,
      "duration_minutes": 60,
      "problems": [
        {
          "problem_id": "prob1",
          "order": 1,
          "section": "algebra"
        }
      ],
      "tags": ["algebra", "practice"]
    }
    ```
- **响应**:
  - 状态: 201 Created
    ```json
    {
      "status": "success",
      "exam_id": "mock123"
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/exams/mock \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

### `POST /api/exams/ai-generate`

- **描述**: 创建AI生成的考试
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "model_name": "gpt-4",
      "difficulty_target": 3,
      "question_count": 10,
      "topics": ["algebra", "geometry"],
      "constraints": {
        "allow_choice_questions": true,
        "include_solutions": true
      }
    }
    ```
- **响应**:
  - 状态: 202 Accepted
    ```json
    {
      "status": "processing",
      "job_id": "job123",
      "estimated_time_seconds": 120
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/exams/ai-generate \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

### `GET /api/exams/ai-status/:job_id`

- **描述**: 获取AI生成考试的状态
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `job_id` (必需): 生成作业ID
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "status": "completed",
      "exam_id": "ai123",
      "progress": 100
    }
    ```
  - 或
    ```json
    {
      "status": "processing",
      "progress": 70,
      "estimated_time_seconds": 45
    }
    ```
  - 或
    ```json
    {
      "status": "failed",
      "error": "Error generating exam questions",
      "message": "Model timeout"
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exams/ai-status/job123
  ``` 