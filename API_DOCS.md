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

### Knowledge Points

1. **Get Category Count**
   - `GET /api/knowledge/categories/count`
   - Returns: `{ count: number }`

2. **Get Knowledge Points Count by Category**
   - `GET /api/knowledge/category-points/count?category={category}`
   - Parameters:
     - `category` (required): The category name
   - Returns: `{ count: number }`

3. **Get Subcategory Count**
   - `GET /api/knowledge/subcategories/count?category={category}`
   - Parameters:
     - `category` (required): The category name
   - Returns: `{ count: number }`

3. **Get Knowledge Points Count**
   - `GET /api/knowledge/points/count?category={category}&subcategory={subcategory}`
   - Parameters:
     - `category` (required): The category name
     - `subcategory` (required): The subcategory name
   - Returns: `{ count: number }`

4. **Get Knowledge Points**
   - `GET /api/knowledge/points?category={category}&subcategory={subcategory}&from={from}&to={to}`
   - Parameters:
     - `category` (required): The category name
     - `subcategory` (required): The subcategory name
     - `from` (optional, default=0): Starting index
     - `to` (optional, default=10): Ending index
   - Returns: Array of knowledge point objects
## Problems Endpoints

1. **Get Problem Category Count**
   - `GET /api/problems/categories/count`
   - Returns: `{ count: number }` (count of distinct problem categories)

2. **Get Problems Count by Category**
   - `GET /api/problems/category/count?category={category}`
   - Parameters:
     - `category` (required): The problem category name
   - Returns: `{ count: number }` (count of problems in specified category)

3. **Get Problems List**
   - `GET /api/problems/list?category={category}&from={from}&to={to}`
   - Parameters:
     - `category` (required): The problem category name
     - `from` (optional, default=0): Starting index
     - `to` (optional, default=100): Ending index
   - Returns: Array of problem objects with these fields:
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
# Get category count (Basic Auth)
curl -u admin:password http://localhost:8888/api/knowledge/categories/count

# Get category count (Google OAuth - after login)
curl -H "Authorization: Bearer YOUR_GOOGLE_TOKEN" http://localhost:8888/api/knowledge/categories/count

# Get category count (Apple Sign-In - after login)
curl -H "Authorization: Bearer YOUR_APPLE_TOKEN" http://localhost:8888/api/knowledge/categories/count

# Get knowledge points
curl -u admin:password "http://localhost:8888/api/knowledge/points?category=geometry&subcategory=complex%20plane"

# Create payment intent
curl -u admin:password -X POST http://localhost:8888/api/payment/create-intent \
  -H "Content-Type: application/json" \
  -d '{"amount": 19.99}'