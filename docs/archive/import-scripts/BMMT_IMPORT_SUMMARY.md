# BMMT导入总结

## 成功导入的数据

### 导入统计
- **BMMT 2024**: 20道题目 ✅
- **BMMT 2023**: 21道题目 ✅  
- **BMMT 2022**: 20道题目 ✅
- **BMMT 2021**: 3道题目 ✅

**总计**: 64道BMMT竞赛题目已成功导入数据库

### 数据结构
每道题目包含：
- 题目描述（从PDF中提取）
- 题目元数据（年份、轮次、题号）
- 难度等级（根据题型和题号自动评估）
- 知识点标签（根据题目内容推断）
- 竞赛信息（BmMT, ID: 12）

## 文件位置

### 源PDF文件
`/Users/touchskyer/Documents/果果学习/Math/竞赛/BmMT/`

### 提取的JSON文件
`/Users/touchskyer/Code/Jingxia/math-project/math-project-server/scripts/bmmt-extracted/`
- `2024/bmmt-2024-complete.json`
- `2023/bmmt-2023-complete.json`
- `2022/bmmt-2022-complete.json`
- `2021/bmmt-2021-complete.json`

### 工具脚本
1. `bmmt_pdf_extractor.py` - PDF提取脚本
2. `import-bmmt-to-db.js` - 数据库导入脚本

## 需要手动补充的内容

### 1. 答案
大部分题目的答案需要从Answer/Solution PDF中手动添加：
```json
"answer": "[需要手动填写]"
```

### 2. 解题步骤
题目的解析和步骤需要补充：
```json
"explanation": "",
"steps": []
```

### 3. 数学公式格式
部分数学公式可能需要调整LaTeX格式，例如：
- 分数格式：`2/3` → `$\frac{2}{3}$`
- 上标格式：`x^2` → `$x^2$`
- 特殊符号：确保正确的LaTeX语法

### 4. 图形题目
包含图形的题目需要：
- 上传图片到服务器
- 在`images`数组中添加图片URL

## 如何在系统中查看

1. **登录管理界面**
   - 访问系统并使用管理员账号登录

2. **查看真题**
   - 导航到"历年真题"页面
   - 选择"BmMT"竞赛
   - 按年份筛选查看

3. **编辑题目**
   - 点击题目进入详情页
   - 使用编辑功能补充答案和解析

## 下一步建议

1. **优先补充2024年题目**的答案和解析
2. **验证数学公式**在系统中的显示效果
3. **添加题目标签**以便更好的分类和搜索
4. **创建模拟考试**使用这些真题

## 技术细节

### 数据库表
- `exam_official` - 考试信息
- `exam_details` - 考试多语言详情
- `problems` - 题目内容
- `exam_problems` - 考试与题目关联

### 题目ID格式
使用UUID v4格式，例如：`4416cca7-1c6a-427e-8d51-93c77683b4b4`

### 竞赛信息
- 竞赛名称：BmMT (Berkeley Math Tournament)
- 竞赛ID：12
- 国家：US

## 注意事项

1. 已导入的题目如果需要更新，可以重新运行导入脚本（会覆盖）
2. 建议定期备份数据库
3. 处理新年份的题目时，使用相同的流程：
   - 运行`python3 bmmt_pdf_extractor.py`提取
   - 运行`node import-bmmt-to-db.js`导入

---

导入完成时间：2025-06-26