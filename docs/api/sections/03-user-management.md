# Math Project API 文档 - 用户管理

## 用户数据结构

用户表存储以下信息：
- `id`: 唯一用户ID
- `provider`: 认证提供商 ('google', 'apple', 或 'local')
- `provider_id`: 提供商提供的唯一ID
- `email`: 用户电子邮件地址
- `name`: 用户全名
- `created_at`: 账户创建时间戳

## 用户管理API端点

### `GET /api/users/profile`

- **描述**: 获取当前用户的个人资料
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "user": {
        "id": 1,
        "email": "user@example.com",
        "name": "John Doe",
        "provider": "local",
        "created_at": "2025-01-01T00:00:00Z"
      }
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/users/profile
  ```

### `PUT /api/users/profile`

- **描述**: 更新当前用户的个人资料
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "name": "New Name",
      "email": "new.email@example.com"
    }
    ```
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "success": true,
      "user": {
        "id": 1,
        "email": "new.email@example.com",
        "name": "New Name",
        "provider": "local",
        "created_at": "2025-01-01T00:00:00Z"
      }
    }
    ```
- **示例**:
  ```bash
  curl -X PUT http://localhost:8888/api/users/profile \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{"name":"New Name","email":"new.email@example.com"}'
  ```

### `POST /api/users/change-password`

- **描述**: 更改当前用户的密码
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "currentPassword": "old-password",
      "newPassword": "new-password"
    }
    ```
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "success": true,
      "message": "Password changed successfully"
    }
    ```
  - 状态: 400 Bad Request
    ```json
    {
      "error": "Invalid password",
      "message": "Current password is incorrect"
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/users/change-password \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{"currentPassword":"old-password","newPassword":"new-password"}'
  ``` 