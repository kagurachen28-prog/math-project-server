# Exam History Management

## GET /exam/history
- Description: 获取用户的考试历史记录
- Parameters:
  - user_id (required)
- Response:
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

## POST /exam/submit
- Description: 提交新的考试结果
- Request Body:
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
- Response:
  ```json
  {
    "status": "success",
    "exam_id": 456
  }
  ```

# AMC Knowledge Points API Documentation

## Authentication
- Three authentication methods available:
  1. Basic Auth (username: `admin`, password: `password`)
  2. Google OAuth
  3. Apple Sign-In

- All endpoints except `/api/login`, `/api/auth/google*` and `/api/auth/apple*` require authentication

## Endpoints

### Authentication

#### `POST /api/login`
- **Description**: Basic Auth login endpoint
- **Input**:
  - Headers:
    - `Authorization: Basic <base64 encoded credentials>` (optional)
  - Body (JSON):
    ```json
    {
      "username": "admin",
      "password": "password"
    }
    ```
- **Output** (JSON):
  ```json
  {
    "success": true,
    "user": "admin",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "message": "Login successful"
  }
  ```
- **Errors**:
  - 401 Unauthorized: Invalid credentials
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
- **Output**: Redirects to Google OAuth consent screen
- **Example**:
  ```bash
  curl -v http://localhost:8888/api/auth/google
  ```

#### `GET /api/auth/google/callback`
- **Description**: Google OAuth callback (used internally)
- **Output** (JSON):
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
- **Output**: Redirects to Apple Sign-In screen
- **Example**:
  ```bash
  curl -v http://localhost:8888/api/auth/apple
  ```

#### `GET /api/auth/apple/callback`
- **Description**: Apple Sign-In callback (used internally)
- **Output** (JSON):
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
- **Output** (JSON):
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

### Knowledge Points (Formulas)

#### `GET /api/knowledge/category/count`
- **Description**: Get count of distinct categories
- **Output** (JSON):
  ```json
  {
    "count": 5
  }
  ```
- **Example**:
  ```bash
  curl -u admin:password http://localhost:8888/api/knowledge/category/count
  ```

#### `GET /api/knowledge/category/list`
- **Description**: Get list of all categories
- **Output** (JSON):
  ```json
  [
    "algebra",
    "numbers",
    "counting and probability",
    "geometry"
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password http://localhost:8888/api/knowledge/category/list
  ```

#### `GET /api/knowledge/category/subcategory/count?category={category}`
- **Description**: Get count of subcategories for a category
- **Parameters**:
  - `category` (required): Category name (e.g. "geometry")
- **Output** (JSON):
  ```json
  {
    "count": 3
  }
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/knowledge/category/subcategory/count?category=geometry"
  ```

#### `GET /api/knowledge/category/subcategory/list?category={category}`
- **Description**: Get list of subcategories for a category
- **Parameters**:
  - `category` (required): Category name (e.g. "geometry")
- **Output** (JSON):
  ```json
  [
    "triangles",
    "circles",
    "polygons"
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/knowledge/category/subcategory/list?category=geometry"
  ```

#### `GET /api/knowledge/category/formula/count?category={category}`
- **Description**: Get count of formulas in a category
- **Parameters**:
  - `category` (required): Category name (e.g. "geometry")
- **Output** (JSON):
  ```json
  {
    "count": 42
  }
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/knowledge/category/formula/count?category=geometry"
  ```

#### `GET /api/knowledge/points?category={category}&from={from}&to={to}`
- **Description**: Get paginated list of knowledge points
- **Parameters**:
  - `category` (required): Category name
  - `from` (optional, default=0): Starting index
  - `to` (optional, default=100): Ending index
- **Output** (JSON):
  ```json
  [
    {
      "id": 1,
      "category": "geometry",
      "subcategory": "triangles",
      "title": "Pythagorean Theorem",
      "description": "a² + b² = c² for right triangles"
    },
    {
      "id": 2,
      "category": "geometry",
      "subcategory": "triangles",
      "title": "Area of Triangle",
      "description": "A = ½ × base × height"
    }
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/knowledge/points?category=geometry&from=0&to=2"
  ```
### Problems Endpoints

#### `GET /api/problems/category/count`
- **Description**: Get count of problem categories
- **Output** (JSON):
  ```json
  {
    "count": 4
  }
  ```
- **Example**:
  ```bash
  curl -u admin:password http://localhost:8888/api/problems/category/count
  ```

#### `GET /api/problems/category/list`
- **Description**: Get list of problem categories
- **Output** (JSON):
  ```json
  [
    "algebra",
    "numbers",
    "counting and probability",
    "geometry"
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password http://localhost:8888/api/problems/category/list
  ```

#### `GET /api/problems/category/problem/count?category={category}`
- **Description**: Get count of problems in a category
- **Parameters**:
  - `category` (required): Problem category (e.g. "AMC10")
- **Output** (JSON):
  ```json
  {
    "count": 25
  }
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/problems/category/problem/count?category=AMC10"
  ```

#### `GET /api/problems/category/problem/list?category={category}`
- **Description**: Get all problems in a category
- **Parameters**:
  - `category` (required): Problem category
- **Output** (JSON):
  ```json
  [
    {
      "id": 1,
      "category": "algebra",
      "problem_index": 1,
      "difficulty": 2.5,
      "question": "What is the value of 2 + 2?",
      "options": ["3", "4", "5", "6", "7"],
      "answer": "B",
      "solution": {
        "text": "Basic addition gives 2 + 2 = 4",
        "steps": ["Identify operation", "Perform addition"]
      }
    }
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/problems/category/problem/list?category=AMC10"
  ```

#### `GET /api/problems/category/problem/list?category={category}&from={from}&to={to}`
- **Description**: Get paginated list of problems
- **Parameters**:
  - `category` (required): Problem category
  - `from` (optional, default=0): Starting index
  - `to` (optional, default=100): Ending index
- **Output** (JSON):
  ```json
  [
    {
      "id": 1,
      "category": "algebra",
      "problem_index": 1,
      "difficulty": 2.5,
      "question": "What is the value of 2 + 2?",
      "options": ["3", "4", "5", "6", "7"],
      "answer": "B",
      "solution": {
        "text": "Basic addition gives 2 + 2 = 4",
        "steps": ["Identify operation", "Perform addition"]
      }
    },
    {
      "id": 2,
      "category": "algebra",
      "problem_index": 2,
      "difficulty": 3.0,
      "question": "Solve for x: 2x + 5 = 15",
      "options": ["3", "4", "5", "6", "7"],
      "answer": "C",
      "solution": {
        "text": "2x = 10 → x = 5",
        "steps": ["Subtract 5", "Divide by 2"]
      }
    }
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/problems/category/problem/list?category=AMC10&from=0&to=2"
  ```

### Competition Endpoints

#### `GET /api/competitions/count`
- **Description**: Get total number of competitions
- **Output** (JSON):
  ```json
  {
    "count": 5
  }
  ```
- **Example**:
  ```bash
  curl -u admin:password http://localhost:8888/api/competitions/count
  ```

#### `GET /api/competitions/list`
- **Description**: Get list of all competitions with basic info
- **Output** (JSON):
  ```json
  [
    {
      "abbreviation": "AMC10",
      "title_en": "American Mathematics Competition 10",
      "title_cn": "美国数学竞赛10"
    }
  ]
  ```
- **Example**:
  ```bash
  curl -u admin:password http://localhost:8888/api/competitions/list
  ```

#### `GET /api/competitions/detail`
- **Description**: Get full details for a specific competition
- **Parameters**:
  - `abbr` (required): Competition abbreviation (e.g. "AMC10")
- **Output** (JSON):
  ```json
  {
    "id": 1,
    "abbreviation": "AMC10",
    "title_en": "American Mathematics Competition 10",
    "title_cn": "美国数学竞赛10",
    "description_en": "Annual high school mathematics competition...",
    "description_cn": "年度高中数学竞赛...",
    "eligibility": "Students grade 10 and below",
    "website": "https://www.maa.org/amc-10"
  }
  ```
- **Errors**:
  - 400 Bad Request: Missing abbr parameter
    ```json
    {
      "error": "abbr parameter is required"
    }
    ```
  - 404 Not Found: Competition not found
    ```json
    {
      "error": "Competition not found"
    }
    ```
- **Example**:
  ```bash
  curl -u admin:password "http://localhost:8888/api/competitions/detail?abbr=AMC10"
  ```

### Payment Endpoints

#### `POST /api/payment/create-intent`
- **Description**: Create Stripe payment intent
- **Authentication**: Required
- **Request Body** (JSON):
  ```json
  {
    "amount": 19.99,
    "currency": "usd"
  }
  ```
- **Output** (JSON):
  ```json
  {
    "clientSecret": "pi_1Hx1Z2KZvKYlo2Ck5X2X2X2X_secret_...",
    "publishableKey": "pk_test_51Hx1Z2KZvKYlo2Ck..."
  }
  ```
- **Example**:
  ```bash
  curl -X POST http://localhost:8888/api/payment/create-intent \
    -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
    -H "Content-Type: application/json" \
    -d '{"amount":19.99,"currency":"usd"}'
  ```

#### `POST /api/payment/webhook`
- **Description**: Stripe webhook endpoint (handles payment events)
- **Authentication**: None (uses Stripe signature verification)
- **Example Event**:
  ```json
  {
    "id": "evt_1Hx1Z2KZvKYlo2Ck5X2X2X2X",
    "type": "payment_intent.succeeded",
    "data": {
      "object": {
        "id": "pi_1Hx1Z2KZvKYlo2Ck5X2X2X2X",
        "amount": 1999,
        "currency": "usd",
        "status": "succeeded"
      }
    }
  }
  ```

## User Data Structure

The users table stores:
- `id`: Unique user ID
- `provider`: Authentication provider ('google' or 'apple')
- `provider_id`: Unique ID from provider
- `email`: User's email address
- `name`: User's full name (if available)
- `created_at`: Timestamp of account creation

## Sample Requests

```bash
# Get category count
curl -u admin:password http://localhost:8888/api/knowledge/category/count

# Get category list
curl -u admin:password http://localhost:8888/api/knowledge/category/list

# Get subcategory count for geometry
curl -u admin:password "http://localhost:8888/api/knowledge/category/subcategory/count?category=geometry"

# Get subcategory list for geometry
curl -u admin:password "http://localhost:8888/api/knowledge/category/subcategory/list?category=geometry"

# Get formula count for geometry
curl -u admin:password "http://localhost:8888/api/knowledge/category/formula/count?category=geometry"

# Get first 10 formulas for geometry
curl -u admin:password "http://localhost:8888/api/knowledge/category/formula/list?category=geometry&from=0&to=10"

# Create payment intent
curl -u admin:password -X POST http://localhost:8888/api/payment/create-intent \
  -H "Content-Type: application/json" \
  -d '{"amount": 19.99}'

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

# Problem Tables Documentation

## Migration from single problems table to dual-table approach

The system now uses two separate tables for problems:

1. `mock_problems` (renamed from the original `problems` table)
2. `past_paper_problems` (new table specifically for past paper questions)

This separation allows for:
- Different question formats between practice problems and competition papers
- Direct association between papers and their questions
- More efficient querying for specific use cases

## Mock Problems Table Schema

```sql
CREATE TABLE IF NOT EXISTS mock_problems (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  problem_index INTEGER NOT NULL,
  difficulty REAL,
  question TEXT NOT NULL,
  options TEXT NOT NULL,  -- JSON string
  answer TEXT,
  solution TEXT NOT NULL,  -- JSON string
  image_1 TEXT,
  image_2 TEXT,
  image_3 TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

## Past Paper Problems Table Schema

```sql
CREATE TABLE IF NOT EXISTS past_paper_problems (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paper_id INTEGER NOT NULL,
  question_number INTEGER NOT NULL,
  question TEXT NOT NULL,
  options TEXT,  -- JSON string (null for non-multiple choice)
  answer TEXT NOT NULL,
  solution TEXT NOT NULL,  -- JSON string
  points INTEGER DEFAULT 1,
  image_1 TEXT,
  image_2 TEXT,
  image_3 TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
)
```

## Paper Problems Junction Table Schema

```sql
CREATE TABLE IF NOT EXISTS paper_problems (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  paper_id INTEGER NOT NULL,
  problem_type TEXT NOT NULL,  -- "mock" or "past_paper"
  problem_id INTEGER NOT NULL,
  question_order INTEGER NOT NULL,
  points INTEGER DEFAULT 1,
  FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
)
```

## API Endpoints for Mock Problems

### `GET /api/mock-problems/category/count`
- **Description**: Get count of problem categories
- **Output** (JSON):
  ```json
  {
    "count": 4
  }
  ```

### `GET /api/mock-problems/category/list`
- **Description**: Get list of problem categories
- **Output** (JSON):
  ```json
  [
    "algebra",
    "numbers",
    "counting and probability",
    "geometry"
  ]
  ```

### `GET /api/mock-problems/category/problem/count?category={category}`
- **Description**: Get count of problems in a category
- **Parameters**:
  - `category` (required): Problem category (e.g. "algebra")
- **Output** (JSON):
  ```json
  {
    "count": 25
  }
  ```

### `GET /api/mock-problems/category/problem/list?category={category}`
- **Description**: Get all problems in a category
- **Parameters**:
  - `category` (required): Problem category
- **Output** (JSON):
  ```json
  [
    {
      "id": 1,
      "category": "algebra",
      "problem_index": 1,
      "difficulty": 2.5,
      "question": "What is the value of 2 + 2?",
      "options": ["3", "4", "5", "6", "7"],
      "answer": "B",
      "solution": {
        "text": "Basic addition gives 2 + 2 = 4",
        "steps": ["Identify operation", "Perform addition"]
      }
    }
  ]
  ```

## API Endpoints for Past Paper Problems

### `GET /api/past-paper-problems/list?paperId={paperId}`
- **Description**: Get all problems for a specific past paper
- **Parameters**:
  - `paperId` (required): ID of the past paper
- **Output** (JSON):
  ```json
  [
    {
      "id": 1,
      "paper_id": 1,
      "question_number": 1,
      "question": "What is the value of 1/2 + 2/3 + 3/4 + 4/5?",
      "options": ["73/60", "163/60", "193/60", "223/60", "233/60"],
      "answer": "B",
      "solution": {
        "steps": [
          "Convert to a common denominator of 60",
          "1/2 = 30/60, 2/3 = 40/60, 3/4 = 45/60, 4/5 = 48/60",
          "Add: (30 + 40 + 45 + 48)/60 = 163/60"
        ]
      },
      "points": 1
    }
  ]
  ```

### `GET /api/past-paper-problems/detail/{id}`
- **Description**: Get details of a specific past paper problem
- **Parameters**:
  - `id` (required): ID of the past paper problem
- **Output** (JSON):
  ```json
  {
    "id": 1,
    "paper_id": 1,
    "question_number": 1,
    "question": "What is the value of 1/2 + 2/3 + 3/4 + 4/5?",
    "options": ["73/60", "163/60", "193/60", "223/60", "233/60"],
    "answer": "B",
    "solution": {
      "steps": [
        "Convert to a common denominator of 60",
        "1/2 = 30/60, 2/3 = 40/60, 3/4 = 45/60, 4/5 = 48/60",
        "Add: (30 + 40 + 45 + 48)/60 = 163/60"
      ]
    },
    "points": 1
  }
  ```

### `POST /api/past-paper-problems`
- **Description**: Create a new past paper problem
- **Request Body**:
  ```json
  {
    "paper_id": 1,
    "question_number": 3,
    "question": "Find the value of x in the equation 2x + 5 = 15",
    "options": ["3", "5", "7", "10", "15"],
    "answer": "B",
    "solution": {
      "steps": [
        "Subtract 5 from both sides: 2x = 10",
        "Divide both sides by 2: x = 5"
      ]
    },
    "points": 1
  }
  ```
- **Output** (JSON):
  ```json
  {
    "id": 3,
    "message": "Past paper problem created successfully"
  }
  ```

### `PUT /api/past-paper-problems/{id}`
- **Description**: Update a past paper problem
- **Parameters**:
  - `id` (required): ID of the past paper problem
- **Request Body**: Any fields to update
- **Output** (JSON):
  ```json
  {
    "id": 3,
    "message": "Past paper problem updated successfully"
  }
  ```

### `DELETE /api/past-paper-problems/{id}`
- **Description**: Delete a past paper problem
- **Parameters**:
  - `id` (required): ID of the past paper problem
- **Output** (JSON):
  ```json
  {
    "message": "Past paper problem deleted successfully"
  }
  ```

## 题目管理模块API

以下是题目管理模块的API文档，基于新的数据库模型实现。

### 获取题目数量

```
GET /api/problems/count
```

**可选查询参数**:

- `difficulty`: 按难度过滤（如"3"）
- `min_difficulty`: 最小难度值
- `max_difficulty`: 最大难度值
- `tag`: 按知识点标签过滤

**响应示例**:

```json
{
  "count": 254
}
```

### 获取题目列表

```
GET /api/problems
```

**查询参数**:

- `limit`: 每页数量，默认20
- `offset`: 偏移量，用于分页
- `order_by`: 排序字段，如"created_at"或"difficulty"
- `order`: 排序方向，"asc"或"desc"（默认）
- `difficulty`: 按难度过滤
- `min_difficulty`: 最小难度值
- `max_difficulty`: 最大难度值
- `tag`: 按知识点标签过滤

**响应示例**:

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

### 获取单个题目

```
GET /api/problems/:id
```

**路径参数**:

- `id`: 题目ID（UUID格式）

**响应示例**:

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

### 创建题目

```
POST /api/problems
```

**请求体**:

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

**响应示例**:

```json
{
  "id": "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
  "message": "题目创建成功"
}
```

### 更新题目

```
PUT /api/problems/:id
```

**路径参数**:

- `id`: 题目ID（UUID格式）

**请求体**:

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

**响应示例**:

```json
{
  "id": "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
  "message": "题目更新成功"
}
```

### 删除题目

```
DELETE /api/problems/:id
```

**路径参数**:

- `id`: 题目ID（UUID格式）

**响应示例**:

```json
{
  "message": "题目删除成功"
}
```

### 批量获取题目

```
POST /api/problems/batch
```

**请求体**:

```json
{
  "ids": [
    "a1b2c3d4-e5f6-7g8h-9i0j-k1l2m3n4o5p6",
    "b2c3d4e5-f6g7-8h9i-0j1k-l2m3n4o5p6q7"
  ]
}
```

**响应示例**:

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

### 获取知识点标签列表

```
GET /api/problems/tags
```

**响应示例**:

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

### 根据旧ID获取题目（兼容层）

```
GET /api/problems/legacy/:id?type=mock
```

**路径参数**:

- `id`: 旧系统中的题目ID（数字）

**查询参数**:

- `type`: 题目类型，"mock"或"past_paper"，默认为"mock"

**响应示例**:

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

## 考试管理模块 API

### 获取考试数量 (Get Exam Count)

#### `GET /api/exams/count`
- **描述**: 获取考试总数，可以按类型、年份等过滤
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
  - `year` (optional): 按年份过滤
  - `competition_id` (optional): 按竞赛ID过滤
- **响应** (JSON):
  ```json
  {
    "count": 25
  }
  ```
- **权限要求**: 需要身份验证
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exams/count?type=official&year=2023
  ```

### 获取考试列表 (Get Exam List)

#### `GET /api/exams`
- **描述**: 获取考试列表，支持分页和过滤
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
  - `page` (optional): 页码，默认为1
  - `limit` (optional): 每页数量，默认为10
  - `year` (optional): 按年份过滤
  - `competition_id` (optional): 按竞赛ID过滤
  - `lang` (optional): 返回的语言，值为 "en" 或 "zh"，默认为 "en"
- **响应** (JSON):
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
- **权限要求**: 需要身份验证
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exams?type=official&page=1&limit=10&lang=en
  ```

### 获取考试详情 (Get Exam Details)

#### `GET /api/exams/:id`
- **描述**: 获取特定考试的详细信息，包括段落和题目
- **路径参数**:
  - `id` (required): 考试ID
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
  - `lang` (optional): 返回的语言，值为 "en" 或 "zh"，默认为 "en"
- **响应** (JSON):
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
- **权限要求**: 需要身份验证
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000?type=official&lang=en
  ```

### 创建考试 (Create Exam)

#### `POST /api/exams`
- **描述**: 创建一个新的考试记录
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
- **请求体** (JSON):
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
- **响应** (JSON):
  ```json
  {
    "success": true,
    "message": "Exam created successfully",
    "data": {
      "id": "550e8400-e29b-41d4-a716-446655440000"
    }
  }
  ```
- **权限要求**: 需要管理员身份验证
- **示例**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" http://localhost:8888/api/exams?type=official -d '{...}'
  ```

### 更新考试 (Update Exam)

#### `PUT /api/exams/:id`
- **描述**: 更新现有考试的信息
- **路径参数**:
  - `id` (required): 考试ID
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
- **请求体** (JSON): 与创建考试相同的格式，但字段是可选的
- **响应** (JSON):
  ```json
  {
    "success": true,
    "message": "Exam updated successfully"
  }
  ```
- **权限要求**: 需要管理员身份验证
- **示例**:
  ```bash
  curl -X PUT -H "Authorization: Bearer {token}" -H "Content-Type: application/json" http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000?type=official -d '{...}'
  ```

### 删除考试 (Delete Exam)

#### `DELETE /api/exams/:id`
- **描述**: 删除一个考试记录
- **路径参数**:
  - `id` (required): 考试ID
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
- **响应** (JSON):
  ```json
  {
    "success": true,
    "message": "Exam deleted successfully"
  }
  ```
- **权限要求**: 需要管理员身份验证
- **示例**:
  ```bash
  curl -X DELETE -H "Authorization: Bearer {token}" http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000?type=official
  ```

### 按竞赛获取考试 (Get Exams by Competition)

#### `GET /api/exams/by-competition/:competition_id`
- **描述**: 获取特定竞赛的所有考试
- **路径参数**:
  - `competition_id` (required): 竞赛ID
- **查询参数**:
  - `type` (optional): 考试类型，值为 "official" 或 "mock"，默认为 "official"
  - `year` (optional): 按年份过滤
  - `lang` (optional): 返回的语言，值为 "en" 或 "zh"，默认为 "en"
- **响应** (JSON):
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
- **权限要求**: 需要身份验证
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exams/by-competition/123e4567-e89b-12d3-a456-426614174000?type=official
  ```

### 添加考试段落 (Add Exam Section)

#### `POST /api/exams/:id/sections`
- **描述**: 为考试添加一个新的段落
- **路径参数**:
  - `id` (required): 考试ID
- **请求体** (JSON):
  ```json
  {
    "exam_type": "official",
    "title": "Section B",
    "description": "Advanced problems",
    "section_order": 2
  }
  ```
- **响应** (JSON):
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
- **权限要求**: 需要管理员身份验证
- **示例**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000/sections -d '{...}'
  ```

### 添加考试题目 (Add Exam Problem)

#### `POST /api/exams/:id/problems`
- **描述**: 为考试添加一个题目
- **路径参数**:
  - `id` (required): 考试ID
- **请求体** (JSON):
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
- **响应** (JSON):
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
- **权限要求**: 需要管理员身份验证
- **示例**:
  ```bash
  curl -X POST -H "Authorization: Bearer {token}" -H "Content-Type: application/json" http://localhost:8888/api/exams/550e8400-e29b-41d4-a716-446655440000/problems -d '{...}'
  ```

# 新考试类型 API 文档

本部分APIs支持三种类型的考试：官方考试(official)、模拟考试(mock)和AI生成考试(ai)。

## 获取考试列表

### `GET /exam-types?type=<official|mock|ai>&page=<page>&limit=<limit>&sort=<field>&order=<asc|desc>`

- **描述**: 分页获取指定类型的考试列表
- **参数**:
  - `type` (必需): 考试类型，可选值：`official`、`mock`、`ai`
  - `page` (可选): 页码，默认值为1
  - `limit` (可选): 每页数量，默认值为10
  - `sort` (可选): 排序字段
  - `order` (可选): 排序方向，可选值：`asc`、`desc`
  - 类型特定参数:
    - 官方考试 (official):
      - `competition`: 竞赛ID
      - `year`: 年份
    - 模拟考试 (mock):
      - `creator`: 创建者ID
      - `is_public`: 是否公开
    - AI生成考试 (ai):
      - `difficulty`: 难度等级（1-5）
- **响应** (JSON):
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "uuid-string",
        // 根据考试类型不同而有不同字段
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
- **示例**:
  ```bash
  curl http://localhost:8888/exam-types?type=official&page=1&limit=10
  ```

## 获取单个考试详情

### `GET /exam-types/:id?type=<official|mock|ai>`

- **描述**: 获取指定类型的考试详情，包括题目列表
- **参数**:
  - `id` (路径参数): 考试ID
  - `type` (查询参数，必需): 考试类型，可选值：`official`、`mock`、`ai`
- **响应** (JSON):
  ```json
  {
    "success": true,
    "exam": {
      "id": "uuid-string",
      // 考试详细信息，根据类型不同而有不同字段
    },
    "problems": [
      {
        "exam_id": "uuid-string",
        "exam_type": "official",
        "problem_id": "uuid-string",
        "question_order": 1,
        "section": "代数",
        "content": {
          // 问题详细内容
        }
      }
    ]
  }
  ```
- **示例**:
  ```bash
  curl http://localhost:8888/exam-types/uuid-string?type=mock
  ```

## 创建考试

### `POST /exam-types?type=<official|mock|ai>`

- **描述**: 创建新考试，可同时添加题目
- **参数**:
  - `type` (查询参数，必需): 考试类型，可选值：`official`、`mock`、`ai`
- **请求体** (JSON):
  ```json
  {
    // 考试基本信息，字段根据类型不同而不同
    // 官方考试 (official)
    "competition_id": 1,
    "year": 2024,
    "paper_type": "A",
    "duration_minutes": 75,
    
    // 或模拟考试 (mock)
    "creator_id": "user_123",
    "title": "模拟试卷1",
    "description": "描述文本",
    "is_public": true,
    "tags": ["algebra", "hard"],
    
    // 或AI生成考试 (ai)
    "base_exam_id": "uuid-string",
    "model_name": "gpt-4",
    "prompt": "生成内容的提示",
    "difficulty_target": 3,
    
    // 通用字段
    "metadata": {
      // 自定义元数据
    },
    
    // 可选的题目列表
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
- **响应** (JSON):
  ```json
  {
    "success": true,
    "id": "新创建的考试ID",
    "message": "考试及题目创建成功",
    "problems_added": 10
  }
  ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/exam-types?type=mock \
    -H "Content-Type: application/json" \
    -d '{"title": "模拟试卷", "creator_id": "user_1", "duration_minutes": 60}'
  ```

## 更新考试

### `PUT /exam-types/:id?type=<official|mock|ai>`

- **描述**: 更新考试信息，可选择更新题目列表
- **参数**:
  - `id` (路径参数): 考试ID
  - `type` (查询参数，必需): 考试类型，可选值：`official`、`mock`、`ai`
- **请求体** (JSON):
  ```json
  {
    // 要更新的考试字段
    "title": "更新后的标题",
    "is_public": true,
    
    // 可选，如提供则替换全部题目
    "problems": [
      {
        "problem_id": "uuid-string",
        "question_order": 1,
        "section": "代数"
      }
    ]
  }
  ```
- **响应** (JSON):
  ```json
  {
    "success": true,
    "message": "考试及题目更新成功",
    "problems_added": 5
  }
  ```
- **示例**:
  ```bash
  curl -X PUT http://localhost:8888/exam-types/uuid-string?type=mock \
    -H "Content-Type: application/json" \
    -d '{"title": "更新后的标题"}'
  ```

## 删除考试

### `DELETE /exam-types/:id?type=<official|mock|ai>`

- **描述**: 删除考试及关联题目
- **参数**:
  - `id` (路径参数): 考试ID
  - `type` (查询参数，必需): 考试类型，可选值：`official`、`mock`、`ai`
- **响应** (JSON):
  ```json
  {
    "success": true,
    "message": "考试删除成功"
  }
  ```
- **示例**:
  ```bash
  curl -X DELETE http://localhost:8888/exam-types/uuid-string?type=ai
  ```