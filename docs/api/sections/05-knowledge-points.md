# Math Project API 文档 - 知识点管理

## 知识点API端点

### `GET /api/knowledge/categories`

- **描述**: 获取所有知识点分类
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 查询参数:
    - `lang` (可选): 语言代码 (`en` 或 `zh`，默认为 `en`)
- **响应**:
  - 状态: 200 OK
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
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/categories?lang=en"
  ```

### `GET /api/knowledge/subcategories/:category`

- **描述**: 获取特定分类的所有子分类
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `category` (必需): 分类键名
  - 查询参数:
    - `lang` (可选): 语言代码 (`en` 或 `zh`，默认为 `en`)
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "subcategories": [
        "linear_equations",
        "quadratic_equations",
        "formulas"
      ]
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/subcategories/algebra?lang=en"
  ```

### `GET /api/knowledge/knowledge-points/:category`

- **描述**: 获取某个分类的所有知识点，按子分类组织
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `category` (必需): 分类键名
  - 查询参数:
    - `lang` (可选): 语言代码 (`en` 或 `zh`，默认为 `en`)
- **响应**:
  - 状态: 200 OK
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
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/knowledge-points/algebra?lang=en"
  ```

### `GET /api/knowledge/knowledge-points/:category`

- **描述**: 获取特定分类和子分类的所有知识点
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `category` (必需): 分类键名
  - 查询参数:
    - `subcategory` (必需): 子分类键名
    - `lang` (可选): 语言代码 (`en` 或 `zh`，默认为 `en`)
- **响应**:
  - 状态: 200 OK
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
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/knowledge-points/algebra?subcategory=linear_equations&lang=en"
  ```

### `GET /api/knowledge/knowledge-point/:id`

- **描述**: 通过ID获取特定知识点
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `id` (必需): 知识点ID
  - 查询参数:
    - `lang` (可选): 语言代码 (`en` 或 `zh`，默认为 `en`)
- **响应**:
  - 状态: 200 OK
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
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" "http://localhost:8888/api/knowledge/knowledge-point/1?lang=en"
  ``` 