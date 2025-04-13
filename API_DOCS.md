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