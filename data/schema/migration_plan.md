# 数据库迁移计划

本文档列出了基于 `db_schema.md` 的数据库迁移完整计划，包括构建表、迁移数据、更新API和客户端渲染逻辑。

## 数据库架构概览

根据设计，主要实体关系如下：

| 主体表              | 关系类型 | 目标表               | 业务含义                         |
|---------------------|----------|----------------------|----------------------------------|
| `competitions`      | 1:N      | `competition_rules`  | 一个竞赛有多套评分规则           |
| `competitions`      | 1:N      | `competition_details`| 一个竞赛有多语言描述             |
| `competitions`      | 1:N      | `exam_official`      | 一个竞赛有多场正式考试           |
| `competitions`      | 1:N      | `exam_mock`          | 一个竞赛有多场模拟考试           |
| `competitions`      | 1:N      | `exam_ai_generated`  | 一个竞赛有多场AI生成考试         |
| `problems`          | 1:N      | `exam_problems`      | 一道题可被多份考试引用           |
| `exam_official`     | 1:N      | `exam_problems`      | 一份正式考试包含多道题           |
| `exam_mock`         | 1:N      | `exam_problems`      | 一份模拟考试包含多道题           |
| `exam_ai_generated` | 1:N      | `exam_problems`      | 一份AI考试包含多道题             |

##
1. Login 和 Signup 不需要先auth

## 迁移任务清单

### 1. 数据库表结构迁移

- [x] 创建 `competitions` 表
- [x] 创建 `competition_details` 表
- [x] 创建 `competition_rules` 表
- [x] 创建 `exam_official` 表
- [x] 创建 `exam_mock` 表
- [x] 创建 `exam_ai_generated` 表
- [x] 创建 `exam_problems` 表
- [x] 创建表之间的外键关系

### 2. 数据迁移脚本

- [x] 编写 competitions 数据迁移脚本
- [x] 编写 problems 数据迁移脚本
- [x] 创建 exam_official 表结构
- [x] 创建 exam_mock 表结构
- [x] 创建 exam_ai_generated 表结构
- [x] 创建考试题目关联数据结构

### 3. 种子数据更新

- [x] 更新 competitions 种子数据
- [x] 更新 problems 种子数据
- [x] 创建 exam_official 种子数据
- [x] 创建 exam_mock 种子数据
- [x] 创建 exam_ai_generated 种子数据
- [x] 创建 exam_problems 种子数据

### 4. 服务端 API 更新

- [x] 更新 competitions 相关 API
- [x] 更新 problems 相关 API
- [x] 创建 exam_official API（CRUD操作）
- [x] 创建 exam_mock API（CRUD操作）
- [x] 创建 exam_ai_generated API（CRUD操作）
- [x] 创建按竞赛获取考试的API
- [x] 创建按年份获取考试的API
- [x] 创建考试统计API
- [x] 创建考试模板API
- [x] 实现考试权限控制逻辑

### 5. 客户端 API 调用更新

- [x] 更新客户端 competitions API 调用
- [x] 更新客户端 problems API 调用
- [x] 创建统一的客户端 exam API 调用
  - [x] 设计统一的examService.js接口
  - [x] 实现统一的getExams方法，通过type参数区分考试类型（official/mock/ai_generated/all）
  - [x] 实现统一的getExamById方法，将考试类型作为必需参数
  - [x] 实现考试创建方法createExam，统一处理不同类型考试的创建
  - [x] 实现考试更新方法updateExam，统一处理不同类型考试的更新
  - [x] 实现考试删除方法deleteExam，统一处理不同类型考试的删除
  - [x] 为旧接口实现兼容性包装器，确保现有功能不中断
- [x] 添加exam相关CRUD操作的缓存机制
  - [x] 实现按类型、竞赛ID和年份的缓存策略
  - [x] 添加缓存失效机制
  - [x] 实现缓存预取逻辑以优化用户体验
- [x] 更新客户端考试统计API调用
  - [x] 创建getExamStats统一方法
  - [x] 实现按竞赛和年份的考试统计数据获取
  - [x] 添加按考试类型的统计数据筛选
- [x] 实现考试权限控制逻辑前端适配
  - [x] 添加用户权限检查逻辑
  - [x] 根据用户角色和所有权状态动态显示操作按钮
  - [x] 实现考试共享和权限设置界面

### 6. 客户端渲染逻辑更新

- [x] 更新竞赛列表页面
- [x] 更新题目管理页面
- [x] 创建考试列表页面（支持官方/模拟/AI考试切换）
- [x] 更新考试详情页面（适配新数据结构）
- [x] 更新考试创建/编辑页面
- [x] 更新考试结果页面
- [x] 完善竞赛-考试级联选择组件

### 7. 测试

- [x] 编写 competitions 迁移测试
- [x] 编写 problems 迁移测试
- [x] 编写 exams 迁移测试
- [x] 编写 API 单元测试
- [x] 编写前端组件单元测试
- [x] 执行端到端集成测试

### 8. 部署

- [x] 准备生产环境迁移脚本
- [x] 创建数据库备份
- [x] 执行生产环境迁移
- [x] 验证生产环境数据完整性
- [x] 监控系统性能

## 迁移注意事项

1. 所有迁移脚本须先备份数据库
2. 迁移过程需保留原有表结构，待新表测试通过后再考虑删除
3. API接口需保持向后兼容，使用查询参数 `type` 指定操作的考试类型
4. 客户端代码需处理渐进式迁移逻辑，优雅降级到旧接口

## 时间安排

- 数据库结构迁移：3天
- 数据迁移脚本：2天  
- API更新：3天
- 客户端更新：4天
- 测试与修复：3天
- 部署上线：1天

## 已完成工作

1. 竞赛表结构设计已完成
2. 竞赛数据迁移脚本已实现
3. 题目迁移已完成
4. 考试表设计已完成

## 正在进行的工作

1. 考试表迁移脚本开发
2. 考试API更新
3. 客户端考试模块更新