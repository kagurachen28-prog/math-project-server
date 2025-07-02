# 知识点已读/未读状态实现方案

## 问题描述
前端的"已读/未读"按钮点击后没有发起API请求，导致状态无法保存到数据库。

## 解决方案

### 1. 使用现有的API

系统已经提供了知识点进度管理API：

```javascript
// 更新知识点状态
PUT /api/users/:userId/knowledge-progress/:knowledgePointId

请求体：
{
  "status": "in_progress"  // 已读状态
}
```

### 2. 前端实现

#### 方式1：修改现有的复选框组件

```javascript
// 知识点卡片组件
const KnowledgePointCard = ({ knowledgePoint, userId }) => {
  const [isRead, setIsRead] = useState(
    knowledgePoint.status === 'in_progress' || 
    knowledgePoint.status === 'completed'
  );
  
  const handleReadToggle = async (checked) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `/api/users/${userId}/knowledge-progress/${knowledgePoint.id}`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            status: checked ? 'in_progress' : 'not_started'
          })
        }
      );
      
      if (response.ok) {
        setIsRead(checked);
        message.success(checked ? '已标记为已读' : '已标记为未读');
      } else {
        message.error('更新失败');
      }
    } catch (error) {
      console.error('Error updating read status:', error);
      message.error('网络错误');
    }
  };
  
  return (
    <Card>
      <Checkbox 
        checked={isRead} 
        onChange={(e) => handleReadToggle(e.target.checked)}
      >
        {isRead ? '已读' : '未读'}
      </Checkbox>
      {/* 其他内容 */}
    </Card>
  );
};
```

#### 方式2：使用防抖批量更新

如果用户快速点击多个知识点，可以使用防抖和批量更新：

```javascript
import { debounce } from 'lodash';

const useKnowledgeProgress = () => {
  const pendingUpdates = useRef([]);
  
  const batchUpdate = debounce(async () => {
    if (pendingUpdates.current.length === 0) return;
    
    const token = localStorage.getItem('token');
    const userId = getUserId(); // 获取当前用户ID
    
    try {
      const response = await fetch(
        `/api/users/${userId}/knowledge-progress/batch`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            items: pendingUpdates.current
          })
        }
      );
      
      if (response.ok) {
        message.success('进度已保存');
        pendingUpdates.current = [];
      }
    } catch (error) {
      console.error('Error batch updating:', error);
    }
  }, 2000); // 2秒后执行
  
  const updateReadStatus = (knowledgePointId, isRead) => {
    pendingUpdates.current.push({
      knowledge_point_id: knowledgePointId,
      status: isRead ? 'in_progress' : 'not_started'
    });
    batchUpdate();
  };
  
  return { updateReadStatus };
};
```

### 3. 状态映射建议

为了更清晰地表示阅读状态，建议使用以下映射：

| UI显示 | 数据库status值 | 说明 |
|--------|---------------|------|
| 未读 | not_started | 用户还未开始学习 |
| 已读 | in_progress | 用户已经阅读过 |
| 已掌握 | completed | 用户已完全掌握 |

### 4. 优化建议

1. **自动保存**: 当用户点击知识点卡片查看详情时，自动标记为已读
2. **视觉反馈**: 已读的知识点使用不同的样式（如灰色文字或打勾图标）
3. **进度统计**: 在页面顶部显示已读/总数的进度条
4. **本地缓存**: 使用 localStorage 缓存已读状态，减少 API 调用

### 5. 实现示例（使用 React Hook）

```javascript
// hooks/useKnowledgeReadStatus.js
import { useState, useEffect } from 'react';
import { message } from 'antd';

export const useKnowledgeReadStatus = (knowledgePointId, initialStatus) => {
  const [isRead, setIsRead] = useState(
    initialStatus === 'in_progress' || initialStatus === 'completed'
  );
  const [loading, setLoading] = useState(false);
  
  const toggleReadStatus = async () => {
    setLoading(true);
    const newStatus = isRead ? 'not_started' : 'in_progress';
    
    try {
      const token = localStorage.getItem('token');
      const userId = localStorage.getItem('userId');
      
      const response = await fetch(
        `/api/users/${userId}/knowledge-progress/${knowledgePointId}`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ status: newStatus })
        }
      );
      
      if (response.ok) {
        setIsRead(!isRead);
        message.success(
          !isRead ? '已标记为已读' : '已取消已读标记'
        );
      } else {
        throw new Error('Failed to update');
      }
    } catch (error) {
      console.error('Error:', error);
      message.error('更新失败，请重试');
    } finally {
      setLoading(false);
    }
  };
  
  return { isRead, toggleReadStatus, loading };
};

// 在组件中使用
const KnowledgeCard = ({ knowledge }) => {
  const { isRead, toggleReadStatus, loading } = useKnowledgeReadStatus(
    knowledge.id,
    knowledge.status
  );
  
  return (
    <Card className={isRead ? 'read-card' : ''}>
      <Checkbox 
        checked={isRead}
        onChange={toggleReadStatus}
        disabled={loading}
      >
        {isRead ? '已读' : '未读'}
      </Checkbox>
      <h3>{knowledge.title}</h3>
      {/* 其他内容 */}
    </Card>
  );
};
```

### 6. 测试步骤

1. 确认用户已登录，获取到有效的 token 和 userId
2. 点击"已读/未读"复选框
3. 检查浏览器开发者工具的 Network 标签页，确认 API 请求已发出
4. 刷新页面，验证状态是否保持
5. 检查数据库中 `user_knowledge_progress` 表的数据是否更新

### 7. 故障排查

如果仍然没有发起请求，请检查：

1. **事件绑定**: 确保 onChange 事件正确绑定到复选框
2. **Token 验证**: 确认 localStorage 中有有效的 token
3. **用户 ID**: 确认能正确获取到当前用户的 ID
4. **CORS 设置**: 确认后端允许前端域名的请求
5. **控制台错误**: 查看浏览器控制台是否有 JavaScript 错误

## 总结

系统已经具备完整的知识点进度管理功能，只需要在前端正确调用现有的 API 即可。建议使用 `in_progress` 状态表示"已读"，`not_started` 表示"未读"。