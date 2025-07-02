# 知识点已读/未读功能快速实现指南

## API 端点

### 1. 切换已读/未读状态
```
POST /api/knowledge-read-status/toggle
Headers: Authorization: Bearer {token}
Body: {
  "knowledgePointId": 123,
  "isRead": true
}
```

### 2. 批量获取状态
```
POST /api/knowledge-read-status/batch-status
Headers: Authorization: Bearer {token}
Body: {
  "knowledgePointIds": [1, 2, 3, 4, 5]
}
```

### 3. 标记为已查看（自动标记已读）
```
POST /api/knowledge-read-status/mark-viewed
Headers: Authorization: Bearer {token}
Body: {
  "knowledgePointId": 123
}
```

## 前端最简实现

### 1. 在知识点卡片上添加复选框

```jsx
import { Checkbox, message } from 'antd';

const KnowledgeCard = ({ knowledge }) => {
  const [isRead, setIsRead] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const handleToggle = async (checked) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/knowledge-read-status/toggle', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          knowledgePointId: knowledge.id,
          isRead: checked
        })
      });
      
      if (response.ok) {
        setIsRead(checked);
        message.success(checked ? '已标记为已读' : '已标记为未读');
      }
    } catch (error) {
      message.error('更新失败');
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Card>
      <Checkbox 
        checked={isRead}
        onChange={e => handleToggle(e.target.checked)}
        disabled={loading}
      >
        {isRead ? '已读' : '未读'}
      </Checkbox>
      <h3>{knowledge.title}</h3>
    </Card>
  );
};
```

### 2. 页面加载时获取所有状态

```jsx
useEffect(() => {
  const fetchReadStatus = async () => {
    const token = localStorage.getItem('token');
    const ids = knowledgePoints.map(k => k.id);
    
    const response = await fetch('/api/knowledge-read-status/batch-status', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ knowledgePointIds: ids })
    });
    
    if (response.ok) {
      const result = await response.json();
      // 更新每个知识点的已读状态
      result.data.forEach(item => {
        // 更新对应知识点的 isRead 状态
      });
    }
  };
  
  fetchReadStatus();
}, []);
```

## 数据库状态映射

| 状态 | 数据库值 | 说明 |
|------|----------|------|
| 未读 | not_started | 用户还未查看 |
| 已读 | learning | 用户已经阅读 |
| 已掌握 | completed | 用户已完全掌握 |

## 测试步骤

1. 登录获取 token
2. 访问知识点页面
3. 点击复选框，观察网络请求
4. 刷新页面，验证状态保持

## 注意事项

- 已完成(completed)的知识点不能改回未读
- 建议使用防抖避免频繁请求
- 考虑添加加载动画提升用户体验