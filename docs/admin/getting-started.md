# 管理员入门指南

本文档是 Math Project 服务端管理员的入门指南，介绍管理员账户的配置、基本操作和常见任务。

## 管理员账户

### 默认管理员账户

系统预设了以下管理员账户：

| 用户名 | 密码 |
|--------|------|
| admin | password |
| touchskyer | qwert_12345 |
| suri | pi3.1415 |

**注意**：出于安全考虑，请在首次登录后立即更改默认密码。

### 创建新管理员账户

可以使用以下命令创建新的管理员账户：

```bash
# 交互式创建管理员账户
node admin-tools.js create-admin

# 直接提供参数创建管理员账户
node admin-tools.js create-admin user@example.com secure_password
```

## 管理员面板访问

1. 打开浏览器，访问管理员面板：`http://server-address/admin`
2. 使用管理员账户登录
3. 登录后将进入管理员仪表盘

## 基本管理操作

### 用户管理

#### 查看用户列表

1. 在管理面板侧边栏选择 "用户管理"
2. 查看所有注册用户的列表
3. 使用搜索框按用户名、邮箱或 ID 搜索特定用户

#### 管理用户账户

1. 点击用户行中的 "编辑" 按钮
2. 可以修改用户信息、重置密码或更改用户角色
3. 点击 "保存" 应用更改

#### 禁用/启用用户账户

1. 在用户列表中，找到要禁用的用户
2. 点击 "禁用" 按钮暂停账户访问
3. 点击 "启用" 恢复账户访问

### 内容管理

#### 知识点管理

1. 在侧边栏选择 "知识点管理"
2. 查看、添加、编辑或删除知识点
3. 使用分类筛选不同学科或年级的知识点

#### 问题管理

1. 在侧边栏选择 "问题管理"
2. 查看、添加、编辑或删除问题
3. 使用问题 ID 或关键词搜索特定问题

### 系统监控

#### 查看系统状态

1. 在侧边栏选择 "系统状态"
2. 查看服务器负载、内存使用和数据库状态
3. 检查服务器日志和错误记录

#### 检查 API 使用情况

1. 在侧边栏选择 "API 监控"
2. 查看 API 调用次数、性能指标和错误率
3. 识别高负载端点和潜在问题

## Schema 验证编辑器

Schema 验证编辑器是管理员的重要工具，用于管理系统中的数据验证规则。

### 访问 Schema 编辑器

1. 在侧边栏选择 "Schema 管理" > "Schema 编辑器"
2. 浏览现有 Schema 定义
3. 选择要编辑的 Schema

### 编辑 Schema

1. 使用编辑器界面修改 Schema 定义
2. 实时预览更改效果
3. 点击 "验证" 检查 Schema 语法
4. 点击 "保存" 应用更改

详细的 Schema 编辑器使用说明，请参阅 [Schema 验证编辑器指南](./schema-validation-editor-guide.md)。

## 常见管理任务

### 数据库备份与恢复

```bash
# 创建数据库备份
node admin-tools.js backup-db --output backup_filename.sqlite

# 恢复数据库
node admin-tools.js restore-db --input backup_filename.sqlite
```

### 批量导入数据

```bash
# 导入知识点数据
node admin-tools.js import --type knowledge_points --file knowledge_data.json

# 导入问题数据
node admin-tools.js import --type problems --file problems_data.json
```

### 系统维护模式

```bash
# 开启维护模式
node admin-tools.js maintenance --enable

# 关闭维护模式
node admin-tools.js maintenance --disable
```

## 故障排除

### 常见问题解决

| 问题 | 解决方案 |
|------|----------|
| 无法登录管理面板 | 检查账户凭据；确认账户有管理员权限；查看服务器日志 |
| 数据库操作失败 | 检查数据库连接；确认数据库文件未被锁定；检查磁盘空间 |
| API 响应缓慢 | 检查服务器负载；优化数据库查询；增加缓存 |
| Schema 验证错误 | 检查 Schema 定义；确认数据结构符合 Schema；查看验证日志 |

### 日志查看

```bash
# 查看最近的服务器日志
node admin-tools.js logs --lines 100

# 查看错误日志
node admin-tools.js logs --level error

# 按日期过滤日志
node admin-tools.js logs --date 2023-10-01
```

## 最佳实践

1. **定期更改密码**：每 90 天更换一次管理员密码
2. **定期备份数据**：设置自动备份计划
3. **监控系统状态**：定期检查系统性能和错误日志
4. **谨慎修改 Schema**：更改数据结构前先测试影响
5. **记录管理操作**：保持操作日志，便于审计和排错

## 相关文档

- [仪表盘使用指南](./dashboard-guide.md)：管理员仪表盘详细使用说明
- [Schema 验证编辑器指南](./schema-validation-editor-guide.md)：Schema 编辑器使用指南
- [验证监控指南](./validation-monitoring-guide.md)：数据验证监控系统使用指南 