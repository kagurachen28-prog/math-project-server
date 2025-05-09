# Math Project API Documentation

This document outlines the RESTful API endpoints for the Math Project application.

## 数据验证架构

所有API端点都使用JSON Schema进行请求和响应数据验证。我们的Schema系统采用以下分层结构：

- **基础Schema (Base)**: 定义基本数据类型，如用户、问题、考试等
- **复合Schema (Composite)**: 组合多个基础Schema，例如考试结果、竞赛规则等
- **请求/响应Schema (Request/Response)**: 专门用于验证API的输入和输出数据

所有Schema文件存储在 `src/data/schema/current/` 目录下，按用途分类存放。我们使用Ajv库实现验证逻辑，配置为返回所有错误并提供详细错误信息。

示例错误响应：
```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Data validation failed",
  "details": [
    {
      "field": "email",
      "message": "Invalid format for field 'email'. Expected email format",
      "code": "FORMAT"
    },
    {
      "field": "password",
      "message": "String too short for field 'password'. Minimum length: 8",
      "code": "MINLENGTH"
    }
  ],
  "path": "/api/login"
}
```

## Authentication

The API supports three authentication methods:

1. **JWT Authentication** (primary method)
2. **Google OAuth**
3. **Apple Sign-In**

All endpoints except for authentication-related ones require a valid JWT token.

### Authentication Endpoints

#### `POST /api/login`

- **Description**: Basic authentication login endpoint
- **Schema Validation**: Uses `login-request.schema.json`
- **Request**:
  - Headers:
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "username": "admin", 
      "password": "password",
      "rememberMe": false
    }
    ```
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "user": "admin",
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "message": "Login successful"
    }
    ```
  - Status: 401 Unauthorized
    ```json
    {
      "error": "Authentication required",
      "message": "Please provide valid credentials"
    }
    ```
- **Example**:
  ```bash
  curl -X POST http://localhost:8888/api/login \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"password"}'
  ```

#### `GET /api/auth/google`

- **Description**: Initiate Google OAuth login
- **Response**: Redirects to Google OAuth consent screen
- **Example**:
  ```bash
  curl -v http://localhost:8888/api/auth/google
  ```

#### `GET /api/auth/google/callback`

- **Description**: Google OAuth callback (used internally)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "user": {
        "id": 1,
        "email": "user@gmail.com",
        "name": "John Doe"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "message": "Google login successful"
    }
    ```

#### `GET /api/auth/apple`

- **Description**: Initiate Apple Sign-In
- **Response**: Redirects to Apple Sign-In screen
- **Example**:
  ```bash
  curl -v http://localhost:8888/api/auth/apple
  ```

#### `GET /api/auth/apple/callback`

- **Description**: Apple Sign-In callback (used internally)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "user": {
        "id": 2,
        "email": "user@icloud.com",
        "name": "Jane Smith"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "message": "Apple login successful"
    }
    ```

#### `POST /api/logout`

- **Description**: Logout endpoint
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
- **Response**:
  - Status: 200 OK
    ```json
    {
      "message": "Logout successful"
    }
    ```
- **Example**:
  ```bash
  curl -X POST http://localhost:8888/api/logout \
    -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  ```

## User Management

### User Data Structure

The users table stores:
- `id`: Unique user ID
- `provider`: Authentication provider ('google', 'apple', or 'local')
- `provider_id`: Unique ID from provider
- `email`: User's email address
- `name`: User's full name
- `created_at`: Timestamp of account creation
- `updated_at`: Timestamp of last update

## Exam History Management

### `GET /api/exam/history`

- **Description**: Get user's exam history records
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `user_id` (required): User ID
- **Response**:
  - Status: 200 OK
    ```json
    {
      "history": [
        {
          "exam_date": "YYYY-MM-DD",
          "duration": "HH:MM",
          "score": 95,
          "problems": [
            {
              "index": 1,
              "user_answer": "a",
              "correct": true
            }
          ]
        }
      ]
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exam/history?user_id=123
  ```

### `POST /api/exam/submit`

- **Description**: Submit new exam result
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "user_id": 123,
      "exam_date": "YYYY-MM-DD",
      "start_time": "HH:MM:SS",
      "end_time": "HH:MM:SS",
      "problems": [
        {
          "index": 1,
          "user_answer": "a",
          "correct": true
        }
      ],
      "score": 95
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "status": "success",
      "exam_id": 456
    }
    ```
- **Example**:
  ```bash
  curl -X POST http://localhost:8888/api/exam/submit \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

## Knowledge Points API

### `GET /api/knowledge/categories`

- **Description**: Get all knowledge point categories
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `lang` (optional): Language code (`en` or `cn`, defaults to `en`)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "categories": [
        "algebra",
        "geometry",
        "numbers",
        "counting_and_probability"
      ]
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/categories?lang=en"
  ```

### `GET /api/knowledge/subcategories/:category`

- **Description**: Get all subcategories for a specific category
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `category` (required): The category key
  - Query Parameters:
    - `lang` (optional): Language code (`en` or `cn`, defaults to `en`)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "subcategories": [
        "linear_equations",
        "quadratic_equations",
        "formulas"
      ]
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/subcategories/algebra?lang=en"
  ```

### `GET /api/knowledge/knowledge-points/:category`

- **Description**: Get all knowledge points for a category, organized by subcategory
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `category` (required): The category key
  - Query Parameters:
    - `lang` (optional): Language code (`en` or `cn`, defaults to `en`)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "category": "algebra",
      "knowledge_points_by_subcategory": {
        "linear_equations": [
          {
            "id": 1,
            "category_key": "algebra",
            "subcategory_key": "linear_equations",
            "title": "Understanding Linear Equations",
            "description": "The basics of linear equations",
            "detailed_description": "...",
            "examples": [...]
          }
        ],
        "quadratic_equations": [...]
      }
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/knowledge-points/algebra?lang=en"
  ```

### `GET /api/knowledge/knowledge-points/:category?subcategory=:subcategory`

- **Description**: Get all knowledge points for a specific category and subcategory
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `category` (required): The category key
  - Query Parameters:
    - `subcategory` (required): The subcategory key
    - `lang` (optional): Language code (`en` or `cn`, defaults to `en`)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "knowledge_points": [
        {
          "id": 1,
          "category_key": "algebra",
          "subcategory_key": "linear_equations",
          "title": "Understanding Linear Equations",
          "description": "The basics of linear equations",
          "detailed_description": "...",
          "examples": [...]
        }
      ]
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/knowledge-points/algebra?subcategory=linear_equations&lang=en"
  ```

### `GET /api/knowledge/knowledge-point/:id`

- **Description**: Get a specific knowledge point by ID
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): The knowledge point ID
  - Query Parameters:
    - `lang` (optional): Language code (`en` or `cn`, defaults to `en`)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "knowledge_point": {
        "id": 1,
        "category_key": "algebra",
        "subcategory_key": "linear_equations",
        "title": "Understanding Linear Equations",
        "description": "The basics of linear equations",
        "detailed_description": "...",
        "examples": [...]
      }
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/knowledge-point/1?lang=en"
  ```

## Problems API

### `GET /api/problems/count`

- **Description**: Get total count of problems
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `difficulty` (optional): Filter by difficulty level
    - `min_difficulty` (optional): Minimum difficulty level
    - `max_difficulty` (optional): Maximum difficulty level
    - `tag` (optional): Filter by knowledge tag
- **Response**:
  - Status: 200 OK
    ```json
    {
      "count": 254
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/problems/count?min_difficulty=2&max_difficulty=4"
  ```

### `GET /api/problems`

- **Description**: Get list of problems
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `limit` (optional): Items per page, default 20
    - `offset` (optional): Offset for pagination
    - `order_by` (optional): Sort field, e.g. "created_at" or "difficulty"
    - `order` (optional): Sort direction, "asc" or "desc" (default)
    - `difficulty` (optional): Filter by difficulty level
    - `min_difficulty` (optional): Minimum difficulty level
    - `max_difficulty` (optional): Maximum difficulty level
    - `tag` (optional): Filter by knowledge tag
- **Response**:
  - Status: 200 OK
    ```json
    [
      {
        "id": "f6e7d8c9-1a2b-3c4d-5e6f-7a8b9c0d1e2f",
        "content": {
          "statement": "求解方程 2x + 3 = 11",
          "options": [
            { "key": "A", "value": "2" },
            { "key": "B", "value": "4" },
            { "key": "C", "value": "5" }
          ],
          "answer": "B",
          "solution": {
            "text_analysis": "2x + 3 = 11\n2x = 8\nx = 4\n因此答案是B"
          }
        },
        "knowledge_tags": ["algebra", "linear_equation"],
        "difficulty": 2,
        "created_at": "2024-04-10T15:30:45.000Z",
        "updated_at": "2024-04-10T15:30:45.000Z"
      }
    ]
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/problems?limit=10&offset=0&order_by=difficulty&order=desc&tag=algebra"
  ```

### `GET /api/problems/:id`

- **Description**: Get a specific problem by ID
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Problem ID (UUID format)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "id": "f6e7d8c9-1a2b-3c4d-5e6f-7a8b9c0d1e2f",
      "content": {
        "statement": "求解方程 2x + 3 = 11",
        "options": [
          { "key": "A", "value": "2" },
          { "key": "B", "value": "4" },
          { "key": "C", "value": "5" }
        ],
        "answer": "B",
        "solution": {
          "text_analysis": "2x + 3 = 11\n2x = 8\nx = 4\n因此答案是B"
        }
      },
      "knowledge_tags": ["algebra", "linear_equation"],
      "difficulty": 2,
      "created_at": "2024-04-10T15:30:45.000Z",
      "updated_at": "2024-04-10T15:30:45.000Z"
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Problem not found"
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/problems/f6e7d8c9-1a2b-3c4d-5e6f-7a8b9c0d1e2f"
  ```

### `POST /api/problems`

- **Description**: Create a new problem
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "content": {
        "statement": "计算 5 + 7 的值",
        "options": [
          { "key": "A", "value": "10" },
          { "key": "B", "value": "12" },
          { "key": "C", "value": "14" }
        ],
        "answer": "B",
        "solution": {
          "text_analysis": "5 + 7 = 12，所以选B"
        }
      },
      "knowledge_tags": ["arithmetic", "addition"],
      "difficulty": 1
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "id": "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
      "message": "题目创建成功"
    }
    ```
- **Example**:
  ```bash
  curl -X POST "http://localhost:8888/api/problems" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer {token}" \
    -d '{...}'
  ```

### `PUT /api/problems/:id`

- **Description**: Update an existing problem
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `id` (required): Problem ID (UUID format)
  - Body:
    ```json
    {
      "content": {
        "statement": "计算 5 + 7 的值（更新后）",
        "options": [
          { "key": "A", "value": "10" },
          { "key": "B", "value": "12" },
          { "key": "C", "value": "14" }
        ],
        "answer": "B",
        "solution": {
          "text_analysis": "5 + 7 = 12，因此答案为12，选择B"
        }
      },
      "knowledge_tags": ["arithmetic", "addition", "basic_math"],
      "difficulty": 1
    }
    ```
- **Response**:
  - Status: 200 OK
    ```json
    {
      "id": "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
      "message": "题目更新成功"
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Problem not found"
    }
    ```
- **Example**:
  ```bash
  curl -X PUT "http://localhost:8888/api/problems/a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer {token}" \
    -d '{...}'
  ```

### `DELETE /api/problems/:id`

- **Description**: Delete a problem
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Problem ID (UUID format)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "message": "题目删除成功"
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Problem not found"
    }
    ```
- **Example**:
  ```bash
  curl -X DELETE "http://localhost:8888/api/problems/a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6" \
    -H "Authorization: Bearer {token}"
  ```

### `POST /api/problems/batch`

- **Description**: Get multiple problems by their IDs
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "ids": [
        "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
        "b2c3d4e5-f6g7-8h9i-0j1k-l2m3n4o5p6q7"
      ]
    }
    ```
- **Response**:
  - Status: 200 OK
    ```json
    [
      {
        "id": "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
        "content": { "statement": "..." },
        "knowledge_tags": ["arithmetic", "addition"],
        "difficulty": 1
      },
      {
        "id": "b2c3d4e5-f6g7-8h9i-0j1k-l2m3n4o5p6q7",
        "content": { "statement": "..." },
        "knowledge_tags": ["geometry", "area"],
        "difficulty": 3
      }
    ]
    ```
- **Example**:
  ```bash
  curl -X POST "http://localhost:8888/api/problems/batch" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer {token}" \
    -d '{"ids": ["a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6", "b2c3d4e5-f6g7-8h9i-0j1k-l2m3n4o5p6q7"]}'
  ```

### `GET /api/problems/tags`

- **Description**: Get all available knowledge tags
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
- **Response**:
  - Status: 200 OK
    ```json
    [
      "algebra",
      "linear_equation",
      "arithmetic",
      "addition",
      "geometry",
      "area"
    ]
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/problems/tags"
  ```

### `GET /api/problems/legacy/:id`

- **Description**: Get a problem by its legacy ID (compatibility layer)
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Legacy problem ID (numeric)
  - Query Parameters:
    - `type` (optional): Problem type, "mock" or "past_paper", default "mock"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "id": "f6e7d8c9-1a2b-3c4d-5e6f-7a8b9c0d1e2f",
      "content": {
        "statement": "求解方程 2x + 3 = 11",
        "options": [
          { "key": "A", "value": "2" },
          { "key": "B", "value": "4" },
          { "key": "C", "value": "5" }
        ],
        "answer": "B",
        "solution": {
          "text_analysis": "2x + 3 = 11\n2x = 8\nx = 4\n因此答案是B"
        }
      },
      "knowledge_tags": ["algebra", "linear_equation"],
      "difficulty": 2
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Legacy problem not found"
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/problems/legacy/123?type=mock"
  ```

## Exam Management API

### `GET /api/exams/count`

- **Description**: 获取考试总数，支持可选过滤条件
- **Schema Validation**: 不适用（查询参数验证）
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `type` (optional): 考试类型，可选值 "official"、"mock" 或 "ai-generated"，默认为 "official"
    - `year` (optional): 按年份过滤
    - `competition_id` (optional): 按竞赛ID过滤
- **Response**:
  - Status: 200 OK
    ```json
    {
      "count": 25
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8374/api/exams/count?type=official&year=2023"
  ```

### `GET /api/exams/official`

- **Description**: 获取官方考试列表，支持分页和过滤
- **Schema Validation**: 不适用（查询参数验证）
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `page` (optional): 页码，默认为1
    - `limit` (optional): 每页条目数，默认为10
    - `competition_id` (optional): 按竞赛ID过滤
    - `year` (optional): 按年份过滤
    - `language` (optional): 响应语言，可选值 "en" 或 "zh"，默认为 "en"
    - `is_archived` (optional): 是否已归档，可选值 "true" 或 "false"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "exams": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "competition_id": 1,
          "year": 2023,
          "paper_type": "A",
          "duration_minutes": 75,
          "question_count": 25,
          "total_score": 100,
          "pass_score": 60,
          "title": "AMC 10A 2023",
          "description": "American Mathematics Competition 10A",
          "language": "en"
        }
      ],
      "pagination": {
        "total": 45,
        "page": 1,
        "limit": 10,
        "pages": 5
      }
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8374/api/exams/official?page=1&limit=10&language=en"
  ```

### `GET /api/exams/official/:id`

- **Description**: 获取特定官方考试的详细信息
- **Schema Validation**: 不适用（路径参数验证）
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): 考试ID
  - Query Parameters:
    - `language` (optional): 响应语言，可选值 "en" 或 "zh"，默认为 "en"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "competition_id": 1,
      "year": 2023,
      "paper_type": "A",
      "duration_minutes": 75,
      "question_count": 25,
      "total_score": 100,
      "pass_score": 60,
      "title": "AMC 10A 2023",
      "description": "American Mathematics Competition 10A",
      "language": "en",
      "problems": [
        {
          "id": "12345678-e89b-12d3-a456-426614174000",
          "problem_id": 101,
          "problem_index": 1,
          "points": 4,
          "content": {
            "statement": "...",
            "options": [...],
            "answer": "B"
          }
        }
      ]
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "message": "Exam not found"
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8374/api/exams/official/550e8400-e29b-41d4-a716-446655440000?language=en"
  ```

### `POST /api/exams/official`

- **Description**: 创建新的官方考试（仅管理员）
- **Schema Validation**: 使用 `official_exam_schema.json`
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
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
- **Response**:
  - Status: 201 Created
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
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8374/api/exams/official" -d '{...}'
  ```

### `GET /api/exams/mock`

- **Description**: 获取模拟考试列表，支持分页和过滤
- **Schema Validation**: 不适用（查询参数验证）
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `competition_id` (optional): 按竞赛ID过滤
    - `year` (optional): 按年份过滤
    - `language` (optional): 响应语言，可选值 "en" 或 "zh"，默认为 "en"
    - `user_id` (optional): 按创建者ID过滤（需要身份验证）
- **Response**:
  - Status: 200 OK
    ```json
    [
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
        "language": "en"
      }
    ]
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8374/api/exams/mock?user_id=42"
  ```

### `POST /api/exams/mock`

- **Description**: 创建新的模拟考试（需要身份验证）
- **Schema Validation**: 使用 `mock_exam_schema.json`
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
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
- **Response**:
  - Status: 201 Created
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
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8374/api/exams/mock" -d '{...}'
  ```

### `GET /api/exams/ai-generated`

- **Description**: 获取AI生成的考试列表
- **Schema Validation**: 不适用（查询参数验证）
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - 与 `GET /api/exams/mock` 相同
- **Response**:
  - Status: 200 OK
    ```json
    [
      {
        "id": "772a0622-g40d-63f6-c933-668877662222",
        "user_id": 42,
        "competition_id": 1,
        "year": 2025,
        "title": "AI-Generated AMC 10 Practice",
        "duration_minutes": 75,
        "question_count": 25,
        "prompt": "Create an AMC 10 style exam with geometry focus",
        "model_version": "GPT-4",
        "is_public": true
      }
    ]
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8374/api/exams/ai-generated"
  ```

### `POST /api/exams/ai-generated`

- **Description**: 创建新的AI生成考试
- **Schema Validation**: 使用 `ai_exam_schema.json`
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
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
- **Response**:
  - Status: 201 Created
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
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8374/api/exams/ai-generated" -d '{...}'
  ```

### `POST /api/exams/:type/:id/problems`

- **Description**: 向考试添加题目
- **Schema Validation**: 使用 `exam_problems_schema.json`
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `type` (required): 考试类型，可选值 "official"、"mock" 或 "ai-generated"
    - `id` (required): 考试ID
  - Body:
    ```json
    {
      "problems": [
        { "problem_id": 101, "problem_index": 1, "points": 4 },
        { "problem_id": 102, "problem_index": 2, "points": 4 },
        { "problem_id": 103, "problem_index": 3, "points": 4 }
      ]
    }
    ```
- **Response**:
  - Status: 201 Created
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
        // ...更多添加的题目
      ]
    }
    ```
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8374/api/exams/official/550e8400-e29b-41d4-a716-446655440000/problems" -d '{...}'
  ```

## 考试结果 API

### `GET /api/exam-results`

- **Description**: 获取考试结果列表
- **Schema Validation**: 不适用（查询参数验证）
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `user_id` (optional): 用户ID（管理员可查询任何用户，普通用户只能查询自己）
    - `exam_id` (optional): 考试ID
    - `status` (optional): 考试状态
- **Response**:
  - Status: 200 OK
    ```json
    [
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
    ]
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8374/api/exam-results?user_id=42"
  ```

### `POST /api/exam-results`

- **Description**: 提交新的考试结果
- **Schema Validation**: 使用 `exam_result_schema.json`
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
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
- **Response**:
  - Status: 201 Created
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
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8374/api/exam-results" -d '{...}'
  ```

## Unified Exam Types API

The following APIs support three types of exams: official, mock, and AI-generated.

### `GET /api/exam-types`

- **Description**: Get paginated list of exams by type
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `type` (required): Exam type, one of "official", "mock", or "ai"
    - `page` (optional): Page number, default 1
    - `limit` (optional): Items per page, default 10
    - `sort` (optional): Sort field
    - `order` (optional): Sort direction, "asc" or "desc"
    - Type-specific parameters:
      - Official exams:
        - `competition` (optional): Competition ID
        - `year` (optional): Year
      - Mock exams:
        - `creator` (optional): Creator ID
        - `is_public` (optional): Public status
      - AI exams:
        - `difficulty` (optional): Difficulty level (1-5)
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "data": [
        {
          "id": "uuid-string",
          "// Fields vary by exam type"
        }
      ],
      "pagination": {
        "total": 100,
        "page": 1,
        "limit": 10,
        "pages": 10
      }
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exam-types?type=official&page=1&limit=10"
  ```

### `GET /api/exam-types/:id`

- **Description**: Get detailed information about a specific exam by type
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Exam ID
  - Query Parameters:
    - `type` (required): Exam type, one of "official", "mock", or "ai"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "exam": {
        "id": "uuid-string",
        "// Exam details vary by type"
      },
      "problems": [
        {
          "exam_id": "uuid-string",
          "exam_type": "official",
          "problem_id": "uuid-string",
          "question_order": 1,
          "section": "代数",
          "content": {
            "// Problem details"
          }
        }
      ]
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Exam not found"
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exam-types/uuid-string?type=mock"
  ```

### `POST /api/exam-types`

- **Description**: Create a new exam of specified type
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Query Parameters:
    - `type` (required): Exam type, one of "official", "mock", or "ai"
  - Body:
    ```json
    {
      "// Fields vary by exam type",
      "// For official exams",
      "competition_id": 1,
      "year": 2024,
      "paper_type": "A",
      "duration_minutes": 75,
      
      "// For mock exams",
      "creator_id": "user_123",
      "title": "模拟试卷1",
      "description": "描述文本",
      "is_public": true,
      "tags": ["algebra", "hard"],
      
      "// For AI exams",
      "base_exam_id": "uuid-string",
      "model_name": "gpt-4",
      "prompt": "生成内容的提示",
      "difficulty_target": 3,
      
      "// Common fields",
      "metadata": {
        "// Custom metadata"
      },
      
      "// Optional problems list",
      "problems": [
        {
          "problem_id": "uuid-string",
          "question_order": 1,
          "section": "代数",
          "custom_score_rule": {
            "correct": 5,
            "wrong": -1
          }
        }
      ]
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "success": true,
      "id": "新创建的考试ID",
      "message": "考试及题目创建成功",
      "problems_added": 10
    }
    ```
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8888/api/exam-types?type=mock" -d '{...}'
  ```

### `PUT /api/exam-types/:id`

- **Description**: Update an existing exam of specified type
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `id` (required): Exam ID
  - Query Parameters:
    - `type` (required): Exam type, one of "official", "mock", or "ai"
  - Body:
    ```json
    {
      "// Fields to update",
      "title": "更新后的标题",
      "is_public": true,
      
      "// Optional - replaces all problems if provided",
      "problems": [
        {
          "problem_id": "uuid-string",
          "question_order": 1,
          "section": "代数"
        }
      ]
    }
    ```
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "message": "考试及题目更新成功",
      "problems_added": 5
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Exam not found"
    }
    ```
- **Example**:
  ```bash
  curl -X PUT -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8888/api/exam-types/uuid-string?type=mock" -d '{...}'
  ```

### `DELETE /api/exam-types/:id`

- **Description**: Delete an exam of specified type
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Exam ID
  - Query Parameters:
    - `type` (required): Exam type, one of "official", "mock", or "ai"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "message": "考试删除成功"
    }
    ```
  - Status: 404 Not Found
    ```json
    {
      "error": "Exam not found"
    }
    ```
- **Example**:
  ```bash
  curl -X DELETE -H "Authorization: Bearer {token}" "http://localhost:8888/api/exam-types/uuid-string?type=ai"
  ```

## Payment API

### `POST /api/payment/create-intent`

- **Description**: Create a Stripe payment intent
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "amount": 19.99,
      "currency": "usd"
    }
    ```
- **Response**:
  - Status: 200 OK
    ```json
    {
      "clientSecret": "pi_1Hx1Z2KZvKYlo2Ck5X2X2X2X_secret_...",
      "publishableKey": "pk_test_51Hx1Z2KZvKYlo2Ck..."
    }
    ```
- **Example**:
  ```bash
  curl -X POST "http://localhost:8888/api/payment/create-intent" \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{"amount":19.99,"currency":"usd"}'
  ```

### `POST /api/payment/webhook`

- **Description**: Stripe webhook endpoint (handles payment events)
- **Request**:
  - Headers:
    - `Stripe-Signature: {signature}`
  - Body: Stripe event object
- **Response**:
  - Status: 200 OK
    ```json
    {
      "received": true
    }
    ```
- **Note**: This endpoint is intended for Stripe's use and processes payment events automatically.

## Internationalization (i18n) Support

All content-related endpoints support language parameters:
- Use the `lang` query parameter to specify the desired language
- Supported languages: `en` (English), `cn` (Chinese)
- Example: `?lang=en` or `?lang=cn`

If no language is specified, the system will:
1. Try to detect language from the `Accept-Language` header
2. Fall back to English (`en`) if no language is detected or an unsupported language is requested

## Schema 验证与数据库迁移工具

系统提供了一套基于 JSON Schema 的数据验证和表结构迁移工具，可以确保数据完整性和数据库结构的一致性。

### Schema 迁移命令

```bash
# 验证数据库结构（检查表与Schema的一致性）
node data/migrate-schema.js validate

# 创建缺失的表（仅创建Schema中定义但数据库中不存在的表）
node data/migrate-schema.js create

# 重建所有表（根据Schema重新创建所有表，会备份数据）
node data/migrate-schema.js rebuild
```

### 数据验证工具

数据库连接模块 (`data/db.js`) 提供了以下带验证功能的数据操作方法：

- `insertWithValidation(tableName, data)` - 插入数据前验证
- `updateWithValidation(tableName, data, whereClause, whereParams)` - 更新数据前验证
- `bulkInsertWithValidation(tableName, dataArray, options)` - 批量插入前验证

使用示例：

```javascript
const db = require('./data/db');

// 插入数据并验证
try {
  const result = await db.insertWithValidation('exam_official', {
    id: "e1a2b3c4-d5e6-7890-f1g2-h3i4j5k6l7m8", 
    competition_id: 1,
    year: 2024,
    paper_type: "A",
    duration_minutes: 75,
    is_archived: false,
    metadata: {
      author: "admin",
      cutoff_score: 100
    }
  });
  console.log('插入成功:', result);
} catch (error) {
  if (error.code === 'SCHEMA_VALIDATION_ERROR') {
    console.error('数据验证失败:', error.errors);
  } else {
    console.error('数据库错误:', error);
  }
}
```

## Data Seeding

### Seed Script Commands

```bash
# Seed all tables
node seed/seed_main.js

# Seed specific tables
node seed/seed_main.js knowledge,competitions

# Drop tables before seeding
node seed/seed_main.js --drop problems

# Include sample data where applicable
node seed/seed_main.js --sample users

# Show help message
node seed/seed_main.js --help
```

# Schema验证规则编辑器 API

以下是Schema验证规则编辑器提供的API端点，用于管理和操作JSON Schema验证规则。

## 端点概览

| 方法   | 路径                                        | 描述                     | 权限     |
|--------|---------------------------------------------|--------------------------|----------|
| GET    | `/api/schema-editor/schemas`                | 获取可用Schema列表       | 管理员   |
| GET    | `/api/schema-editor/schemas/:schemaName`    | 获取单个Schema详细信息   | 管理员   |
| PATCH  | `/api/schema-editor/schemas/:schemaName/rules` | 更新Schema验证规则    | 管理员   |
| POST   | `/api/schema-editor/schemas/:schemaName/rules` | 添加新的验证规则      | 管理员   |
| DELETE | `/api/schema-editor/schemas/:schemaName/rules/:ruleId` | 删除验证规则 | 管理员   |
| GET    | `/api/schema-editor/rule-types`             | 获取可用的规则类型       | 管理员   |
| POST   | `/api/schema-editor/validate/:schemaName`   | 验证数据是否符合Schema   | 管理员   |

## 详细说明

### 获取Schema列表

```
GET /api/schema-editor/schemas
```

返回系统中所有可用的Schema列表，包括名称、标题和描述。

**响应示例**:

```json
{
  "status": "success",
  "schemas": [
    {
      "name": "user_schema",
      "title": "用户表结构定义",
      "description": "用户表结构定义",
      "path": "/schema-editor/schemas/user_schema"
    },
    {
      "name": "exam_official_schema",
      "title": "官方考试表结构",
      "description": "官方考试表结构定义",
      "path": "/schema-editor/schemas/exam_official_schema"
    }
  ]
}
```

### 获取单个Schema详细信息

```
GET /api/schema-editor/schemas/:schemaName
```

获取指定Schema的详细信息，包括UI友好的模型结构。

**URL参数**:

- `schemaName`: Schema名称

**响应示例**:

```json
{
  "status": "success",
  "name": "user_schema",
  "title": "用户表结构定义",
  "description": "用户表结构定义",
  "originalSchema": { "type": "object", ... },
  "uiSchema": {
    "title": "用户表结构定义",
    "description": "用户表结构定义",
    "fields": [
      {
        "name": "id",
        "path": "id",
        "title": "用户ID",
        "description": "用户ID",
        "type": "integer",
        "required": false,
        "rules": []
      },
      {
        "name": "email",
        "path": "email",
        "title": "用户电子邮箱",
        "description": "用户电子邮箱",
        "type": "string",
        "format": "email",
        "required": true,
        "rules": [
          {
            "id": "email.type",
            "type": "type",
            "value": "string"
          },
          {
            "id": "email.format",
            "type": "format",
            "value": "email"
          }
        ]
      }
    ]
  }
}
```

### 更新Schema验证规则

```
PATCH /api/schema-editor/schemas/:schemaName/rules
```

更新指定Schema中字段的验证规则。

**URL参数**:

- `schemaName`: Schema名称

**请求体**:

```json
{
  "fieldPath": "email",
  "rules": [
    {
      "type": "type",
      "value": "string"
    },
    {
      "type": "format",
      "value": "email"
    },
    {
      "type": "minLength",
      "value": 5
    }
  ]
}
```

**响应示例**:

```json
{
  "status": "success",
  "message": "成功更新 \"user_schema\" 的验证规则",
  "fieldPath": "email"
}
```

### 添加新的验证规则

```
POST /api/schema-editor/schemas/:schemaName/rules
```

向指定Schema中的字段添加新的验证规则。

**URL参数**:

- `schemaName`: Schema名称

**请求体**:

```json
{
  "fieldPath": "email",
  "ruleType": "minLength",
  "ruleValue": 5
}
```

**响应示例**:

```json
{
  "status": "success",
  "message": "成功添加验证规则到 \"user_schema\"",
  "fieldPath": "email",
  "ruleType": "minLength"
}
```

### 删除验证规则

```
DELETE /api/schema-editor/schemas/:schemaName/rules/:ruleId
```

从指定Schema的字段中删除验证规则。

**URL参数**:

- `schemaName`: Schema名称
- `ruleId`: 规则ID（通常是规则类型，如 `minLength`）

**请求体**:

```json
{
  "fieldPath": "email"
}
```

**响应示例**:

```json
{
  "status": "success",
  "message": "成功从 \"user_schema\" 删除验证规则",
  "fieldPath": "email",
  "ruleId": "minLength"
}
```

### 获取规则类型

```
GET /api/schema-editor/rule-types
```

获取系统支持的所有验证规则类型和选项。

**响应示例**:

```json
{
  "status": "success",
  "ruleTypes": {
    "type": {
      "label": "类型验证",
      "options": [
        { "value": "string", "label": "文本" },
        { "value": "number", "label": "数字" },
        { "value": "integer", "label": "整数" },
        { "value": "boolean", "label": "布尔值" },
        { "value": "array", "label": "数组" },
        { "value": "object", "label": "对象" }
      ]
    },
    "format": {
      "label": "格式验证",
      "options": [
        { "value": "email", "label": "电子邮箱" },
        { "value": "uri", "label": "网址" },
        { "value": "date", "label": "日期" },
        { "value": "date-time", "label": "日期时间" },
        { "value": "time", "label": "时间" },
        { "value": "uuid", "label": "UUID" },
        { "value": "password", "label": "密码" }
      ]
    }
    // ...其他规则类型
  }
}
```

### 验证数据

```
POST /api/schema-editor/validate/:schemaName
```

验证数据是否符合指定Schema的验证规则。

**URL参数**:

- `schemaName`: Schema名称

**请求体**:

```json
{
  "data": {
    "email": "test@example.com",
    "name": "Test User",
    "role": "student"
  }
}
```

**响应示例 (成功)**:

```json
{
  "status": "success",
  "valid": true,
  "message": "数据验证通过"
}
```

**响应示例 (失败)**:

```json
{
  "status": "success",
  "valid": false,
  "message": "数据验证失败",
  "errors": [
    {
      "path": "email",
      "message": "字段email格式错误, 应为: email",
      "keyword": "format",
      "params": {
        "format": "email"
      }
    }
  ]
}
```

## 错误处理

所有API端点在发生错误时都会返回标准的错误响应格式：

```json
{
  "status": "error",
  "message": "错误消息",
  "error": "详细错误信息"
}
```

常见HTTP状态码：

- `400` - 请求参数错误
- `401` - 未授权访问
- `403` - 无权限访问
- `404` - 资源不存在
- `500` - 服务器内部错误

## 安全和权限

所有Schema编辑器API端点都受到身份验证保护，仅限管理员用户访问。请确保在调用API时包含有效的JWT令牌：

```
Authorization: Bearer <JWT_TOKEN>
```