# Math Project API 文档 - 考试历史管理

## 考试历史API端点

### `GET /api/exam/history`

- **描述**: 获取用户的考试历史记录
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 查询参数:
    - `user_id` (必需): 用户ID
- **响应**:
  - 状态: 200 OK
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
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exam/history?user_id=123
  ```

### `POST /api/exam/submit`

- **描述**: 提交新的考试结果
- **请求**:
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
- **响应**:
  - 状态: 201 Created
    ```json
    {
      "status": "success",
      "exam_id": 456
    }
    ```
- **示例**:
  ```bash
  curl -X POST http://localhost:8888/api/exam/submit \
    -H "Authorization: Bearer {token}" \
    -H "Content-Type: application/json" \
    -d '{...}'
  ```

### `GET /api/exam/detailed-history/:id`

- **描述**: 获取特定考试历史记录的详细信息
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `id` (必需): 考试记录ID
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "exam_id": 456,
      "exam_date": "YYYY-MM-DD",
      "start_time": "HH:MM:SS",
      "end_time": "HH:MM:SS",
      "duration": "HH:MM",
      "score": 95,
      "problems": [
        {
          "index": 1,
          "problem_id": "abc123",
          "user_answer": "a",
          "correct_answer": "a",
          "is_correct": true,
          "points_earned": 10,
          "possible_points": 10
        }
      ],
      "total_points": 95,
      "possible_total": 100
    }
    ```
- **示例**:
  ```bash
  curl -H "Authorization: Bearer {token}" http://localhost:8888/api/exam/detailed-history/456
  ```

### `DELETE /api/exam/history/:id`

- **描述**: 删除特定的考试历史记录
- **请求**:
  - Headers:
    - `Authorization: Bearer {token}`
  - 路径参数:
    - `id` (必需): 考试记录ID
- **响应**:
  - 状态: 200 OK
    ```json
    {
      "status": "success",
      "message": "Exam history deleted"
    }
    ```
- **示例**:
  ```bash
  curl -X DELETE -H "Authorization: Bearer {token}" http://localhost:8888/api/exam/history/456
  ``` 