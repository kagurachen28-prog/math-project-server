# Welcome Page Frontend Update Guide

## Overview
This guide provides instructions for updating the frontend welcome page to match the new simplified design and backend API structure.

## Backend Changes Summary

### New API Endpoints
1. **GET /api/welcome-dashboard** - Get dashboard data for welcome page
2. **POST /api/welcome-dashboard/update-stats** - Update user daily statistics
3. **GET /api/welcome-dashboard/formulas/:category** - Get formulas by category

### New Database Tables
- `user_daily_stats` - Tracks daily user progress
- `category_formulas` - Stores mathematical formulas by category
- `user_category_progress` - Tracks user progress by category

## Frontend Changes Required

### 1. Update Tab Structure
Change from 5 tabs to 3 tabs:

```jsx
// Old structure:
const tabs = ['Overview', 'Recent Problems', 'Knowledge Progress', 'My Exams', 'Recent Results'];

// New structure:
const tabs = ['学习概览', '我的练习', '考试中心'];
// Or in English:
const tabs = ['Learning Overview', 'My Practice', 'Exam Center'];
```

### 2. Update API Call
Replace the current API call with the new endpoint:

```javascript
// Old:
const response = await fetch('/api/user-summary', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

// New:
const response = await fetch('/api/welcome-dashboard', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
```

### 3. New Data Structure
The API response has a new structure:

```javascript
{
  success: true,
  data: {
    overview: {
      problemsSolved: 42,
      problemsAttempted: 50,
      knowledgeCompleted: 15,
      knowledgeStarted: 20,
      avgExamScore: 85,
      totalStudyHours: 24
    },
    categories: [
      {
        key: 'algebra',
        name: 'Algebra',
        totalKnowledgePoints: 45,
        completedPoints: 20,
        startedPoints: 25,
        masteryPercentage: 75,
        problemsSolved: 120,
        accuracy: 85,
        formulas: [
          {
            formula_name: 'Quadratic Formula',
            formula_latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
            description: 'Solves quadratic equations',
            difficulty_level: 3
          }
          // ... more formulas
        ]
      }
      // ... more categories
    ],
    dailyActivity: [
      {
        date: '2025-06-01',
        problems_solved: 10,
        study_minutes: 45,
        knowledge_points_learned: 2
      }
      // ... more days
    ],
    todayStats: {
      date: '2025-06-24',
      problemsSolved: 5,
      studyMinutes: 30
    }
  }
}
```

### 4. Learning Overview Tab Design

Replace the current Overview tab content with:

```jsx
const LearningOverviewTab = () => {
  return (
    <div>
      {/* Keep the existing 4 stat cards */}
      <Row gutter={16}>
        <Col span={6}>
          <StatCard 
            title="已解决问题"
            value={`${data.overview.problemsSolved}/${data.overview.problemsAttempted}`}
            icon={<CheckCircleOutlined />}
            color="green"
            progress={(data.overview.problemsSolved / data.overview.problemsAttempted) * 100}
          />
        </Col>
        {/* ... other 3 cards */}
      </Row>

      {/* New: Category Progress Cards */}
      <Typography.Title level={4} style={{ marginTop: 24 }}>
        知识点分类
      </Typography.Title>
      
      <Row gutter={[16, 16]}>
        {data.categories.map(category => (
          <Col span={12} key={category.key}>
            <Card>
              <Card.Meta
                title={category.name}
                description={`${category.totalKnowledgePoints}个知识点`}
              />
              <Progress 
                percent={category.masteryPercentage} 
                status="active"
              />
              <div style={{ marginTop: 16 }}>
                <Text>已完成: {category.completedPoints}</Text>
                <br />
                <Text>准确率: {category.accuracy}%</Text>
              </div>
              <Button 
                type="primary" 
                style={{ marginTop: 16 }}
                onClick={() => navigateToCategory(category.key)}
              >
                开始学习
              </Button>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Keep the daily activity heatmap */}
      <DailyActivityChart data={data.dailyActivity} />
    </div>
  );
};
```

### 5. Display Formulas
For each category card, you can add a collapsible section to show formulas:

```jsx
<Collapse ghost>
  <Collapse.Panel header="常用公式" key="formulas">
    {category.formulas.slice(0, 3).map((formula, index) => (
      <div key={index} style={{ marginBottom: 16 }}>
        <Text strong>{formula.formula_name}</Text>
        <div style={{ marginTop: 8 }}>
          <MathJax.Provider>
            <MathJax.Node formula={formula.formula_latex} />
          </MathJax.Provider>
        </div>
        <Text type="secondary">{formula.description}</Text>
      </div>
    ))}
    <Button 
      type="link" 
      onClick={() => fetchMoreFormulas(category.key)}
    >
      查看更多公式
    </Button>
  </Collapse.Panel>
</Collapse>
```

### 6. Update Daily Stats
When users complete problems or study, update their daily stats:

```javascript
const updateDailyStats = async (stats) => {
  await fetch('/api/welcome-dashboard/update-stats', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      problemSolved: stats.problemSolved,
      studyMinutes: stats.studyMinutes,
      knowledgePointLearned: stats.knowledgePointLearned
    })
  });
};
```

### 7. Remove Unused Components
- Remove the separate "Knowledge Progress" tab (now integrated into Learning Overview)
- Remove empty "练习题" and "公式" sections
- Consolidate exam-related tabs into one "Exam Center" tab

## Implementation Steps

1. **Update API service layer** to use new endpoints
2. **Modify state management** to handle new data structure
3. **Update UI components** according to the new design
4. **Add formula rendering** using MathJax or KaTeX
5. **Test all interactions** with the new backend
6. **Add loading states** for formula fetching
7. **Implement error handling** for API failures

## Testing Checklist

- [ ] Dashboard loads with correct data
- [ ] All 4 stat cards display accurate numbers
- [ ] Category cards show correct progress
- [ ] Formulas render properly with LaTeX
- [ ] Daily activity chart updates correctly
- [ ] Navigation to category pages works
- [ ] Daily stats update when activities are completed
- [ ] Error states handle API failures gracefully

## Notes

- The backend now tracks more granular daily statistics
- Category progress is calculated automatically
- Formulas are stored with usage frequency for better suggestions
- The simplified design focuses on actionable learning paths