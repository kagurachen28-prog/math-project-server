# 前端复选框 onChange 事件实施步骤

## 问题
FormulaPage.jsx 中的 ProFormSwitch 组件缺少 onChange 事件处理，导致点击后不会发送请求到后端。

## 解决方案

### 步骤 1：添加 API 服务方法

在 `src/api/KnowledgeService.js` 中添加：

```javascript
// 更新知识点已读状态
updateReadStatus: async (knowledgePointId, isRead) => {
  const token = localStorage.getItem('token');
  const response = await fetch('/api/knowledge-read-status/toggle', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      knowledgePointId,
      isRead
    })
  });
  
  if (!response.ok) {
    throw new Error('Failed to update read status');
  }
  
  return response.json();
}
```

### 步骤 2：在 FormulaPage.jsx 中添加状态管理

```javascript
// 添加状态
const [readStatusMap, setReadStatusMap] = useState({});
const [loadingStates, setLoadingStates] = useState({});

// 添加处理函数
const handleReadStatusChange = async (knowledgePointId, checked) => {
  setLoadingStates(prev => ({ ...prev, [knowledgePointId]: true }));
  
  try {
    const result = await KnowledgeService.updateReadStatus(knowledgePointId, checked);
    
    if (result.success) {
      setReadStatusMap(prev => ({ ...prev, [knowledgePointId]: checked }));
      message.success(checked ? '已标记为已学' : '已标记为未学');
    }
  } catch (error) {
    message.error('更新失败，请重试');
  } finally {
    setLoadingStates(prev => ({ ...prev, [knowledgePointId]: false }));
  }
};
```

### 步骤 3：修改 ProFormSwitch 组件

找到 ProFormSwitch 组件，修改为：

```jsx
<div onClick={(e) => e.stopPropagation()}>
  <ProFormSwitch
    name={`learned_${item.id}`}
    noStyle
    checked={readStatusMap[item.id] || false}
    loading={loadingStates[item.id] || false}
    onChange={(checked) => handleReadStatusChange(item.id, checked)}
    checkedChildren={locale === 'zh' ? '已学' : 'Learned'}
    unCheckedChildren={locale === 'zh' ? '未学' : 'Not learned'}
  />
</div>
```

### 步骤 4：页面加载时获取已读状态

```javascript
useEffect(() => {
  const fetchReadStatus = async () => {
    if (knowledgePoints.length > 0) {
      try {
        const ids = knowledgePoints.map(kp => kp.id);
        const response = await fetch('/api/knowledge-read-status/batch-status', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ knowledgePointIds: ids })
        });
        
        if (response.ok) {
          const result = await response.json();
          const statusMap = {};
          result.data.forEach(item => {
            statusMap[item.knowledgePointId] = item.isRead;
          });
          setReadStatusMap(statusMap);
        }
      } catch (error) {
        console.error('Failed to fetch read status:', error);
      }
    }
  };
  
  fetchReadStatus();
}, [knowledgePoints]);
```

### 步骤 5：如果 ProFormSwitch 不支持这些属性，使用 Ant Design Switch

```jsx
import { Switch } from 'antd';

// 替换 ProFormSwitch 为：
<Switch
  checked={readStatusMap[item.id] || false}
  loading={loadingStates[item.id] || false}
  onChange={(checked) => handleReadStatusChange(item.id, checked)}
  checkedChildren="已学"
  unCheckedChildren="未学"
/>
```

## 完整示例

```jsx
// 完整的组件修改示例
const FormulaPage = () => {
  const [knowledgePoints, setKnowledgePoints] = useState([]);
  const [readStatusMap, setReadStatusMap] = useState({});
  const [loadingStates, setLoadingStates] = useState({});
  
  // 处理函数
  const handleReadStatusChange = async (knowledgePointId, checked) => {
    setLoadingStates(prev => ({ ...prev, [knowledgePointId]: true }));
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/knowledge-read-status/toggle', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          knowledgePointId,
          isRead: checked
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        setReadStatusMap(prev => ({ ...prev, [knowledgePointId]: checked }));
        message.success(checked ? '已标记为已学' : '已标记为未学');
      }
    } catch (error) {
      message.error('更新失败');
    } finally {
      setLoadingStates(prev => ({ ...prev, [knowledgePointId]: false }));
    }
  };
  
  // 渲染部分
  return (
    // ... 其他代码
    <Switch
      checked={readStatusMap[item.id] || false}
      loading={loadingStates[item.id]}
      onChange={(checked) => handleReadStatusChange(item.id, checked)}
      checkedChildren="已学"
      unCheckedChildren="未学"
      onClick={(_, e) => e.stopPropagation()}
    />
  );
};
```

## 测试检查点

1. ✅ 点击开关时是否发送 API 请求
2. ✅ 是否显示成功/失败消息
3. ✅ 加载时是否显示 loading 状态
4. ✅ 刷新页面后状态是否保持
5. ✅ 点击开关时不触发卡片的点击事件

## 注意事项

1. 使用 `e.stopPropagation()` 防止触发卡片点击事件
2. 添加 loading 状态避免重复点击
3. 错误处理确保用户体验
4. 考虑使用防抖优化性能