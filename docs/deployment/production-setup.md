# 生产环境部署指南

## 系统要求

- **操作系统**: Ubuntu 20.04 LTS 或更高版本
- **Node.js**: v16.x 或更高版本
- **内存**: 4GB RAM (最低)
- **磁盘**: 20GB 可用空间

## 快速部署

### 1. 安装依赖

```bash
# 安装 Node.js
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt install -y nodejs git

# 安装 PM2
sudo npm install -g pm2
```

### 2. 部署应用

```bash
# 克隆项目
git clone <repository-url> /var/www/math-project
cd /var/www/math-project

# 安装依赖
npm ci --production

# 配置环境
cp .env.example .env
# 编辑 .env 文件，设置必需的环境变量

# 初始化数据库
node seed/seed_main.js --drop all
```

### 3. 配置 Nginx (可选)

```bash
sudo apt install -y nginx
```

创建配置文件 `/etc/nginx/sites-available/math-project`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:8888;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    client_max_body_size 10M;
}
```

启用配置:

```bash
sudo ln -s /etc/nginx/sites-available/math-project /etc/nginx/sites-enabled/
sudo systemctl restart nginx
```

### 4. 启动应用

```bash
# 使用 PM2 启动
pm2 start index.js --name "math-project"

# 设置开机自启
pm2 startup
pm2 save

# 查看状态
pm2 status
```

## 必需的环境变量

在 `.env` 文件中设置:

```bash
NODE_ENV=production
PORT=8888
JWT_SECRET=your_random_secret_key
SESSION_SECRET=your_random_session_key
ALLOWED_ORIGINS=https://your-domain.com
```

## 安全建议

```bash
# 配置防火墙
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# 设置文件权限
chmod 600 .env
```

## 备份和监控

### 数据库备份

创建简单的备份脚本:

```bash
#!/bin/bash
# backup.sh
DATE=$(date +%Y%m%d)
cp data/database.sqlite backups/database_$DATE.sqlite
gzip backups/database_$DATE.sqlite

# 保留最近 7 天的备份
find backups -name "*.gz" -mtime +7 -delete
```

添加到定时任务:

```bash
crontab -e
# 添加: 0 2 * * * /var/www/math-project/backup.sh
```

### 日志管理

使用 PM2 查看日志:

```bash
pm2 logs
pm2 flush  # 清空日志
```

## 故障排除

### 常见问题

1. **应用无法启动**
   - 检查 Node.js 版本: `node -v`
   - 验证环境变量: `cat .env`
   - 查看错误日志: `pm2 logs`

2. **端口已被占用**
   ```bash
   sudo lsof -i :8888
   # 或修改 .env 中的 PORT
   ```

3. **数据库错误**
   - 确保数据库文件有正确权限
   - 重新初始化: `node seed/seed_main.js --drop all`

## 相关文档

- [系统架构](../architecture/system-overview.md) 