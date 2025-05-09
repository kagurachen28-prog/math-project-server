# Math Project API 文档 - 认证

## 认证方法

API支持三种认证方法：

1. **JWT认证** (主要方法)
2. **Google OAuth**
3. **Apple Sign-In**

除了认证相关的端点外，所有端点都需要有效的JWT令牌。

## 认证端点

### `POST /api/login`

- **描述**: 基本认证登录端点
- **Schema验证**: 使用 `login-request.schema.json`
- **请求**:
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
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "success": true,
      "user": "admin",
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "message": "Login successful"
    }
    ```
  - 状态: 401 Unauthorized
    ```json
    {
      "error": "Authentication required",
      "message": "Please provide valid credentials"
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/login \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"password"}'
  ```

### `GET /api/auth/google`

- **描述**: 发起Google OAuth登录
- **响应**: 重定向到Google OAuth授权界面
- **示例**:
  ```bash
  curl -v http://localhost:8888/api/auth/google
  ```

### `GET /api/auth/google/callback`

- **描述**: Google OAuth回调（内部使用）
- **响应**:
  - 状态: 200 OK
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

### `GET /api/auth/apple`

- **描述**: 发起Apple Sign-In
- **响应**: 重定向到Apple Sign-In界面
- **示例**:
  ```bash
  curl -v http://localhost:8888/api/auth/apple
  ```

### `GET /api/auth/apple/callback`

- **描述**: Apple Sign-In回调（内部使用）
- **响应**:
  - 状态: 200 OK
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

### `POST /api/logout`

- **描述**: 退出登录端点
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "message": "Logout successful"
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/logout \
    -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  ``` 