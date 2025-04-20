# Math Project API Documentation

This document outlines the RESTful API endpoints for the Math Project application.

## Authentication

The API supports three authentication methods:

1. **JWT Authentication** (primary method)
2. **Google OAuth**
3. **Apple Sign-In**

All endpoints except for authentication-related ones require a valid JWT token.

### Authentication Endpoints

#### `POST /api/login`

- **Description**: Basic authentication login endpoint
- **Request**:
  - Headers:
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "username": "admin",
      "password": "password"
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

### `POST /api/knowledge/knowledge-point`

- **Description**: Create a new knowledge point with translations
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "knowledgePoint": {
        "category": "algebra",
        "subcategory": "linear_equations"
      },
      "translations": {
        "en": {
          "title": "New Knowledge Point",
          "description": "Description in English",
          "detailed_description": "Detailed description in English",
          "examples": [
            {
              "problem": "Example problem",
              "solution": "Example solution"
            }
          ]
        },
        "cn": {
          "title": "新知识点",
          "description": "中文描述",
          "detailed_description": "中文详细描述",
          "examples": [
            {
              "problem": "示例问题",
              "solution": "示例解答"
            }
          ]
        }
      }
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "knowledge_point": {
        "id": 10,
        "category_key": "algebra",
        "subcategory_key": "linear_equations",
        "title": "New Knowledge Point",
        "description": "Description in English",
        "detailed_description": "Detailed description in English",
        "examples": [...]
      }
    }
    ```
- **Example**:
  ```bash
  curl -X POST "http://localhost:8888/api/knowledge/knowledge-point" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer {token}" \
    -d '{...}'
  ```

### `PUT /api/knowledge/knowledge-point/:id/translations`

- **Description**: Update translations for an existing knowledge point
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `id` (required): The knowledge point ID
  - Body:
    ```json
    {
      "translations": {
        "en": {
          "title": "Updated Title",
          "description": "Updated description",
          "detailed_description": "Updated detailed description",
          "examples": [...]
        },
        "cn": {
          "title": "更新的标题",
          "description": "更新的描述",
          "detailed_description": "更新的详细描述",
          "examples": [...]
        }
      }
    }
    ```
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true
    }
    ```
- **Example**:
  ```bash
  curl -X PUT "http://localhost:8888/api/knowledge/knowledge-point/1/translations" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer {token}" \
    -d '{...}'
  ```

### `DELETE /api/knowledge/knowledge-point/:id`

- **Description**: Delete a knowledge point and all its translations
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): The knowledge point ID
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true
    }
    ```
- **Example**:
  ```bash
  curl -X DELETE "http://localhost:8888/api/knowledge/knowledge-point/1" \
    -H "Authorization: Bearer {token}"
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

- **Description**: Get total count of exams with optional filters
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
    - `year` (optional): Filter by year
    - `competition_id` (optional): Filter by competition ID
- **Response**:
  - Status: 200 OK
    ```json
    {
      "count": 25
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams/count?type=official&year=2023"
  ```

### `GET /api/exams`

- **Description**: Get paginated list of exams with optional filters
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
    - `page` (optional): Page number, default 1
    - `limit` (optional): Items per page, default 10
    - `year` (optional): Filter by year
    - `competition_id` (optional): Filter by competition ID
    - `lang` (optional): Response language, "en" or "zh", default "en"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "exams": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "competition_id": "123e4567-e89b-12d3-a456-426614174000",
          "year": 2023,
          "paper_type": "Regular",
          "difficulty": 3,
          "duration": 75,
          "title": "AMC 8 2023",
          "description": "American Mathematics Competition 8"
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
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams?type=official&page=1&limit=10&lang=en"
  ```

### `GET /api/exams/:id`

- **Description**: Get detailed information about a specific exam
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Exam ID
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
    - `lang` (optional): Response language, "en" or "zh", default "en"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "competition_id": "123e4567-e89b-12d3-a456-426614174000",
      "year": 2023,
      "paper_type": "Regular",
      "difficulty": 3,
      "duration": 75,
      "title": "AMC 8 2023",
      "description": "American Mathematics Competition 8",
      "sections": [
        {
          "id": "98765432-e89b-12d3-a456-426614174000",
          "title": "Section A",
          "instructions": "Answer all questions in this section",
          "max_score": 5,
          "problems": [
            {
              "id": "12345678-e89b-12d3-a456-426614174000",
              "problem_id": "abcdef12-e89b-12d3-a456-426614174000",
              "problem_order": 1,
              "points": 1
            }
          ]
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
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000?type=official&lang=en"
  ```

### `POST /api/exams`

- **Description**: Create a new exam
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
  - Body:
    ```json
    {
      "competition_id": "123e4567-e89b-12d3-a456-426614174000",
      "year": 2023,
      "paper_type": "Regular",
      "difficulty": 3,
      "duration": 75,
      "title": {
        "en": "AMC 8 2023",
        "zh": "AMC 8 2023 中文"
      },
      "description": {
        "en": "American Mathematics Competition 8",
        "zh": "美国数学竞赛8年级组"
      },
      "sections": [
        {
          "title": "Section A",
          "instructions": "Answer all questions in this section",
          "max_score": 5,
          "problems": [
            {
              "problem_id": null,
              "points": 1
            }
          ]
        }
      ]
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "success": true,
      "message": "Exam created successfully",
      "data": {
        "id": "550e8400-e29b-41d4-a716-446655440000"
      }
    }
    ```
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8888/api/exams?type=official" -d '{...}'
  ```

### `PUT /api/exams/:id`

- **Description**: Update an existing exam
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `id` (required): Exam ID
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
  - Body: Same format as POST but fields are optional
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "message": "Exam updated successfully"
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
  curl -X PUT -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000?type=official" -d '{...}'
  ```

### `DELETE /api/exams/:id`

- **Description**: Delete an exam
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `id` (required): Exam ID
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "success": true,
      "message": "Exam deleted successfully"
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
  curl -X DELETE -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000?type=official"
  ```

### `GET /api/exams/by-competition/:competition_id`

- **Description**: Get all exams for a specific competition
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
  - Path Parameters:
    - `competition_id` (required): Competition ID
  - Query Parameters:
    - `type` (optional): Exam type, "official" or "mock", default "official"
    - `year` (optional): Filter by year
    - `lang` (optional): Response language, "en" or "zh", default "en"
- **Response**:
  - Status: 200 OK
    ```json
    {
      "data": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "year": 2023,
          "paper_type": "Regular",
          "difficulty": 3,
          "title": "AMC 8 2023",
          "description": "American Mathematics Competition 8"
        }
      ]
    }
    ```
- **Example**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/exams/by-competition/123e4567-e89b-12d3-a456-426614174000?type=official"
  ```

### `POST /api/exams/:id/sections`

- **Description**: Add a new section to an exam
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `id` (required): Exam ID
  - Body:
    ```json
    {
      "exam_type": "official",
      "title": "Section B",
      "description": "Advanced problems",
      "section_order": 2
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "success": true,
      "message": "Exam section created successfully",
      "section": {
        "id": "98765432-e89b-12d3-a456-426614174000",
        "exam_id": "550e8400-e29b-41d4-a716-446655440000",
        "exam_type": "official",
        "title": "Section B",
        "description": "Advanced problems",
        "section_order": 2
      }
    }
    ```
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000/sections" -d '{...}'
  ```

### `POST /api/exams/:id/problems`

- **Description**: Add a problem to an exam
- **Request**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Path Parameters:
    - `id` (required): Exam ID
  - Body:
    ```json
    {
      "exam_type": "official",
      "section_id": "98765432-e89b-12d3-a456-426614174000",
      "problem_id": "abcdef12-e89b-12d3-a456-426614174000",
      "problem_order": 1,
      "score": 1,
      "solution": "Solution explanation"
    }
    ```
- **Response**:
  - Status: 201 Created
    ```json
    {
      "success": true,
      "message": "Problem added to exam successfully",
      "exam_problem": {
        "id": "12345678-e89b-12d3-a456-426614174000",
        "exam_id": "550e8400-e29b-41d4-a716-446655440000",
        "exam_type": "official",
        "section_id": "98765432-e89b-12d3-a456-426614174000",
        "problem_id": "abcdef12-e89b-12d3-a456-426614174000",
        "problem_order": 1,
        "score": 1,
        "solution": "Solution explanation"
      }
    }
    ```
- **Example**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" "http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000/problems" -d '{...}'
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