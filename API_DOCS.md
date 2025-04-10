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
    ```typescript
    {
      username: string,
      password: string
    }
    ```
- **Output** (JSON):
  ```typescript
  {
    success: boolean,
    user: string,
    token: string, // JWT token
    message: string
  }
  ```
- **Errors**:
  - 401 Unauthorized: Invalid credentials

#### `GET /api/auth/google`
- **Description**: Initiate Google OAuth login
- **Output**: Redirects to Google OAuth consent screen

#### `GET /api/auth/google/callback`
- **Description**: Google OAuth callback (used internally)
- **Output** (JSON):
  ```typescript
  {
    success: boolean,
    user: UserObject,
    token: string, // JWT token
    message: string
  }
  ```

#### `GET /api/auth/apple`
- **Description**: Initiate Apple Sign-In
- **Output**: Redirects to Apple Sign-In screen

#### `GET /api/auth/apple/callback`
- **Description**: Apple Sign-In callback (used internally)
- **Output** (JSON):
  ```typescript
  {
    success: boolean,
    user: UserObject,
    token: string, // JWT token
    message: string
  }
  ```

#### `POST /api/logout`
- **Description**: Logout endpoint
- **Output** (JSON):
  ```typescript
  {
    message: string
  }
  ```

### Knowledge Points (Formulas)

1. **Get Category Count**
   - `GET /api/knowledge/category/count`
   - Returns: `{ count: number }` (count of distinct categories)

2. **Get Category List**
   - `GET /api/knowledge/category/list`
   - Returns: Array of category names (strings)

3. **Get Subcategory Count**
   - `GET /api/knowledge/category/subcategory/count?category={category}`
   - Parameters:
     - `category` (required): The category name
   - Returns: `{ count: number }` (count of subcategories in specified category)

4. **Get Subcategory List**
   - `GET /api/knowledge/category/subcategory/list?category={category}`
   - Parameters:
     - `category` (required): The category name
   - Returns: Array of subcategory names (strings) for the specified category

5. **Get Formula Count**
   - `GET /api/knowledge/category/formula/count?category={category}`
   - Parameters:
     - `category` (required): The category name
   - Returns: `{ count: number }` (count of formulas in specified category)

6. **Get Formula List**
   - `GET /api/knowledge/category/formula/list?category={category}`
   - Parameters:
     - `category` (required): The category name
   - Returns: Array of formula objects (all formulas in category)

7. **Get Paginated Formula List**
   - `GET /api/knowledge/category/formula/list?category={category}&from={from}&to={to}`
   - Parameters:
     - `category` (required): The category name
     - `from` (optional, default=0): Starting index
     - `to` (optional, default=100): Ending index
   - Returns: Array of formula objects (subset of formulas in category)
## Problems Endpoints

1. **Get Problem Category Count**
   - `GET /api/problems/category/count`
   - Returns: `{ count: number }` (count of distinct problem categories)

2. **Get Problem Category List**
   - `GET /api/problems/category/list`
   - Returns: Array of category names (strings)

3. **Get Problem Count by Category**
   - `GET /api/problems/category/problem/count?category={category}`
   - Parameters:
     - `category` (required): The problem category name
   - Returns: `{ count: number }` (count of problems in specified category)

4. **Get Problem List by Category**
   - `GET /api/problems/category/problem/list?category={category}`
   - Parameters:
     - `category` (required): The problem category name
   - Returns: Array of problem objects (all problems in category)

5. **Get Paginated Problem List**
   - `GET /api/problems/category/problem/list?category={category}&from={from}&to={to}`
   - Parameters:
     - `category` (required): The problem category name
     - `from` (optional, default=0): Starting index
     - `to` (optional, default=100): Ending index
   - Returns: Array of problem objects (subset of problems in category) with these fields:
     - `id`: Problem ID
     - `category`: Problem category
     - `problem_index`: Index within category
     - `difficulty`: Difficulty rating
     - `question`: Problem text
     - `options`: Array of answer options (JSON parsed)
     - `answer`: Correct answer
     - `solution`: Solution explanation (JSON parsed)

## Payment Endpoints

1. **Create Payment Intent**
   - `POST /api/payment/create-intent`
   - Authentication: Required
   - Request Body:
     - `amount` (required): Payment amount in dollars
     - `currency` (optional, default='usd'): Currency code
   - Returns:
     - `clientSecret`: Client secret for Stripe.js
     - `publishableKey`: Stripe publishable key

2. **Payment Webhook**
   - `POST /api/payment/webhook`
   - Authentication: None (handled by Stripe signature)
   - Handles payment events from Stripe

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