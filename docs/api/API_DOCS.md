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

# 验证监控系统 API

以下是验证监控系统提供的API端点，用于监控和分析Schema验证错误和性能指标。这些API端点帮助您识别和解决数据验证问题，优化验证逻辑。

## 端点概览

| 方法   | 路径                                       | 描述                     | 权限     |
|--------|-------------------------------------------|--------------------------|----------|
| GET    | `/api/monitoring/validation/errors`       | 获取验证错误统计信息      | 管理员   |
| GET    | `/api/monitoring/validation/performance`  | 获取验证性能指标          | 管理员   |
| POST   | `/api/monitoring/validation/analyze`      | 运行验证分析并生成报告    | 管理员   |
| GET    | `/api/monitoring/validation/reports`      | 获取可用验证报告列表      | 管理员   |
| GET    | `/api/monitoring/validation/reports/:filename` | 获取特定验证报告      | 管理员   |

## 详细说明

### 获取验证错误统计信息

```
GET /api/monitoring/validation/errors
```

获取系统中Schema验证错误的统计信息，包括总错误数、按Schema分组的错误、按端点分组的错误和按错误类型分组的错误。

**查询参数**:

- `timeRange` (可选): 时间范围，可选值："24 hours", "7 days", "30 days", "90 days"，默认为"7 days"

**响应示例**:

```json
{
  "timeRange": "7 days",
  "totalErrors": 157,
  "bySchema": [
    {
      "schema_name": "exam_official_schema",
      "error_count": 45,
      "error_type_count": 3
    },
    {
      "schema_name": "problem_schema",
      "error_count": 38,
      "error_type_count": 2
    }
  ],
  "byEndpoint": [
    {
      "endpoint": "/api/exams",
      "method": "POST",
      "error_count": 32
    },
    {
      "endpoint": "/api/problems",
      "method": "POST",
      "error_count": 28
    }
  ],
  "byType": [
    {
      "error_type": "required",
      "error_count": 65
    },
    {
      "error_type": "type",
      "error_count": 43
    },
    {
      "error_type": "format",
      "error_count": 29
    }
  ]
}
```

### 获取验证性能指标

```
GET /api/monitoring/validation/performance
```

获取Schema验证性能指标，包括平均验证时间、验证操作数量和慢验证操作清单。

**查询参数**:

- `timeRange` (可选): 时间范围，可选值："24 hours", "7 days", "30 days", "90 days"，默认为"7 days"
- `schema` (可选): 按Schema名称过滤结果
- `threshold` (可选): 慢验证阈值（毫秒），默认为50ms
- `limit` (可选): 返回的慢验证操作数量限制，默认为20

**响应示例**:

```json
{
  "timeRange": "7 days",
  "performanceStats": {
    "totalOperations": 12453,
    "avgDuration": 12.6,
    "maxDuration": 356.8,
    "successRate": 99.2,
    "bySchema": [
      {
        "schema_name": "problem_schema",
        "operation_count": 5674,
        "avg_duration": 15.7,
        "max_duration": 356.8
      },
      {
        "schema_name": "exam_official_schema",
        "operation_count": 3241,
        "avg_duration": 9.8,
        "max_duration": 187.2
      }
    ]
  },
  "slowOperations": [
    {
      "schema_name": "problem_schema",
      "operation": "validate",
      "endpoint": "/api/problems/batch",
      "duration_ms": 356.8,
      "timestamp": "2025-04-22T15:30:45.000Z",
      "data_size": 45672
    },
    {
      "schema_name": "exam_official_schema",
      "operation": "validate",
      "endpoint": "/api/exams",
      "duration_ms": 187.2,
      "timestamp": "2025-04-21T10:12:33.000Z",
      "data_size": 23456
    }
  ]
}
```

### 运行验证分析

```
POST /api/monitoring/validation/analyze
```

运行验证分析并生成包含错误统计、性能分析和优化建议的详细报告。

**响应示例**:

```json
{
  "success": true,
  "reportPath": "/api/monitoring/validation/reports/validation_analysis_2025-04-24T10-30-45.json",
  "message": "Analysis completed successfully"
}
```

### 获取验证报告列表

```
GET /api/monitoring/validation/reports
```

获取可用的验证分析报告列表。每个报告都提供JSON和HTML格式。

**响应示例**:

```json
{
  "reports": [
    {
      "baseName": "validation_analysis_2025-04-24T10-30-45",
      "created": "2025-04-24T10:30:45.000Z",
      "formats": {
        "json": {
          "path": "/api/monitoring/validation/reports/validation_analysis_2025-04-24T10-30-45.json",
          "size": 24680
        },
        "html": {
          "path": "/api/monitoring/validation/reports/validation_analysis_2025-04-24T10-30-45.html",
          "size": 35792
        }
      }
    },
    {
      "baseName": "validation_analysis_2025-04-17T09-15-20",
      "created": "2025-04-17T09:15:20.000Z",
      "formats": {
        "json": {
          "path": "/api/monitoring/validation/reports/validation_analysis_2025-04-17T09-15-20.json",
          "size": 22460
        },
        "html": {
          "path": "/api/monitoring/validation/reports/validation_analysis_2025-04-17T09-15-20.html",
          "size": 33542
        }
      }
    }
  ]
}
```

### 获取特定验证报告

```
GET /api/monitoring/validation/reports/:filename
```

获取特定的验证分析报告，可以是JSON或HTML格式。

**URL参数**:

- `filename`: 报告文件名，例如 `validation_analysis_2025-04-24T10-30-45.json`

**响应**:

报告内容，根据文件类型返回相应的Content-Type:
- JSON报告: `application/json`
- HTML报告: `text/html`

HTML报告提供了可视化的验证分析结果，包括图表、错误趋势和优化建议。JSON报告包含完整的分析数据，适合进一步处理和分析。

## 使用示例

### 使用curl获取验证错误统计

```bash
curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/monitoring/validation/errors?timeRange=7%20days"
```

### 使用curl获取验证性能指标

```bash
curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/monitoring/validation/performance?schema=problem_schema&threshold=100"
```

### 使用curl运行验证分析

```bash
curl -X POST -H "Authorization: Bearer {token}" "http://localhost:8888/api/monitoring/validation/analyze"
```

### 使用curl获取报告列表

```bash
curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/monitoring/validation/reports"
```

## 安全和权限

所有验证监控系统API都受到身份验证保护，仅限管理员和开发人员用户访问。请确保在调用API时包含有效的JWT令牌：

```
Authorization: Bearer <JWT_TOKEN>
```