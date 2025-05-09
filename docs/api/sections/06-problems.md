# Math Project API 文档 - 问题管理

## 问题API端点

### `GET /api/problems`

- **描述**: 获取问题列表，支持分页和过滤
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 查询参数:
    - `page` (可选): 页码，默认为1
    - `limit` (可选): 每页项目数，默认为20
    - `topic` (可选): 按主题过滤
    - `difficulty` (可选): 按难度过滤 (1-5)
    - `search` (可选): 搜索关键词
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "problems": [
        {
          "id": "abc123",
          "title": "Solve the quadratic equation",
          "content": "Solve for x: x² + 5x + 6 = 0",
          "difficulty": 3,
          "topic": "algebra",
          "knowledge_tags": ["quadratic_equations", "factoring"]
        }
      ],
      "pagination": {
        "total": 150,
        "page": 1,
        "limit": 20,
        "pages": 8
      }
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/problems?topic=algebra&difficulty=3&page=1&limit=20"
  ```

### `GET /api/problems/:id`

- **描述**: 获取特定问题的详细信息
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `id` (必需): 问题ID
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "problem": {
        "id": "abc123",
        "title": "Solve the quadratic equation",
        "content": "Solve for x: x² + 5x + 6 = 0",
        "difficulty": 3,
        "topic": "algebra",
        "solution": "We can factor the equation as (x+2)(x+3)=0, which gives us x=-2 or x=-3",
        "knowledge_tags": ["quadratic_equations", "factoring"],
        "metadata": {
          "source": "Textbook A",
          "chapter": 5,
          "author": "John Doe"
        },
        "created_at": "2025-01-01T00:00:00Z",
        "updated_at": "2025-01-02T00:00:00Z"
      }
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/problems/abc123
  ```

### `POST /api/problems`

- **描述**: 创建新问题
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - Body:
    ```json
    {
      "title": "Solve the quadratic equation",
      "content": "Solve for x: x² + 5x + 6 = 0",
      "difficulty": 3,
      "topic": "algebra",
      "solution": "We can factor the equation as (x+2)(x+3)=0, which gives us x=-2 or x=-3",
      "knowledge_tags": ["quadratic_equations", "factoring"],
      "metadata": {
        "source": "Textbook A",
        "chapter": 5,
        "author": "John Doe"
      }
    }
    ```
- **响应**:
  - 状态: 201 Created
    ```json
    {
      "status": "success",
      "problem_id": "abc123"
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/problems \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

### `PUT /api/problems/:id`

- **描述**: 更新现有问题
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
    - `Content-Type: application/json`
  - 路径参数:
    - `id` (必需): 问题ID
  - Body:
    ```json
    {
      "title": "Updated title",
      "content": "Updated content",
      "difficulty": 4,
      "topic": "algebra",
      "solution": "Updated solution",
      "knowledge_tags": ["quadratic_equations", "factoring", "new_tag"],
      "metadata": {
        "source": "Textbook A",
        "chapter": 5,
        "author": "John Doe",
        "updated_by": "Jane Smith"
      }
    }
    ```
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "status": "success",
      "message": "Problem updated successfully"
    }
    ```
- **示例**:
  ```bash
  curl -X PUT http://localhost:8888/api/problems/abc123 \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

### `DELETE /api/problems/:id`

- **描述**: 删除问题
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `id` (必需): 问题ID
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "status": "success",
      "message": "Problem deleted successfully"
    }
    ```
- **示例**:
  ```bash
  curl -X DELETE -H "Authorization: Bearer {token}" http://localhost:8888/api/problems/abc123
  ``` 