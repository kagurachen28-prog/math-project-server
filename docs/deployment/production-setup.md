# 生产环境配置指南

本文档提供了将 Math Project 服务端部署到生产环境的详细步骤和最佳实践。

## 系统要求

### 硬件要求

推荐的最低硬件配置：

- **CPU**: 4 核心
- **内存**: 8GB RAM
- **磁盘**: 50GB SSD 存储
- **网络**: 100 Mbps 带宽

### 软件要求

- **操作系统**: Ubuntu 20.04 LTS 或更高版本
- **Node.js**: v16.x 或更高版本
- **NPM**: v8.x 或更高版本
- **Git**: 用于代码部署
- **Nginx**: 用作反向代理
- **PM2**: 用于进程管理

## 部署流程

### 1. 服务器准备

```bash
# 更新系统
sudo apt update
sudo apt upgrade -y

# 安装必要工具
sudo apt install -y git curl build-essential

# 安装 Node.js
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt install -y nodejs

# 验证安装
node -v
npm -v

# 安装 PM2
sudo npm install -g pm2
```

### 2. 应用部署

```bash
# 创建应用目录
sudo mkdir -p /var/www/math-project
sudo chown $USER:$USER /var/www/math-project

# 克隆代码仓库
git clone <repository-url> /var/www/math-project
cd /var/www/math-project

# 安装依赖
npm ci --production

# 配置环境变量
cp .env.example .env
nano .env  # 编辑环境变量
```

### 3. 数据库配置

```bash
# 初始化数据库
node seed/seed_main.js --drop all

# 创建备份目录
mkdir -p /var/www/math-project/backups
```

### 4. Nginx 配置

安装 Nginx:

```bash
sudo apt install -y nginx
```

创建 Nginx 配置文件:

```bash
sudo nano /etc/nginx/sites-available/math-project
```

添加以下配置:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 静态文件缓存
    location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
        proxy_pass http://localhost:3000;
        expires 30d;
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # 大文件上传配置
    client_max_body_size 10M;
}
```

启用站点:

```bash
sudo ln -s /etc/nginx/sites-available/math-project /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 5. SSL 配置 (推荐)

使用 Let's Encrypt 安装 SSL 证书:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### 6. 启动应用

使用 PM2 启动应用:

```bash
cd /var/www/math-project
pm2 start index.js --name "math-project" --env production

# 设置开机自启
pm2 startup
pm2 save
```

## 环境变量配置

在生产环境中，请配置以下重要环境变量:

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| NODE_ENV | 环境类型 | production |
| PORT | 应用端口 | 3000 |
| JWT_SECRET | JWT 密钥 | 复杂随机字符串 |
| SESSION_SECRET | 会话密钥 | 复杂随机字符串 |
| ALLOWED_ORIGINS | CORS 允许的域 | https://client-domain.com |
| LOG_LEVEL | 日志级别 | info |
| DB_PATH | 数据库文件路径 | /var/www/math-project/data/database.sqlite |

## 安全加固

### 防火墙配置

```bash
# 配置 UFW 防火墙
sudo apt install -y ufw
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow http
sudo ufw allow https
sudo ufw enable
```

### 系统用户配置

创建专用系统用户:

```bash
sudo adduser --system --group mathapp
sudo chown -R mathapp:mathapp /var/www/math-project
```

### 文件权限设置

```bash
# 设置适当的文件权限
sudo find /var/www/math-project -type f -exec chmod 644 {} \;
sudo find /var/www/math-project -type d -exec chmod 755 {} \;
sudo chmod -R 600 /var/www/math-project/.env
```

## 日志管理

### 配置日志轮换

创建日志轮换配置:

```bash
sudo nano /etc/logrotate.d/math-project
```

添加以下内容:

```
/var/www/math-project/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 mathapp mathapp
    sharedscripts
    postrotate
        pm2 reloadLogs
    endscript
}
```

### 集中式日志

如果需要集中式日志管理，可以配置 ELK 栈或使用其他日志服务。

## 监控配置

### PM2 监控

启用 PM2 监控:

```bash
pm2 install pm2-logrotate
pm2 install pm2-server-monit
```

使用 PM2 Plus 进行远程监控:

```bash
pm2 plus
```

### 系统监控工具

推荐安装以下监控工具:

- **Prometheus**: 指标收集
- **Grafana**: 指标可视化
- **Netdata**: 实时系统监控

## 备份策略

### 自动备份设置

创建备份脚本:

```bash
nano /var/www/math-project/scripts/backup.sh
```

添加以下内容:

```bash
#!/bin/bash
DATE=$(date +%Y-%m-%d_%H-%M-%S)
BACKUP_DIR="/var/www/math-project/backups"
DB_FILE="/var/www/math-project/data/database.sqlite"

# 创建备份
cp "$DB_FILE" "$BACKUP_DIR/database_$DATE.sqlite"

# 压缩备份
gzip "$BACKUP_DIR/database_$DATE.sqlite"

# 保留最近 30 个备份
find "$BACKUP_DIR" -name "database_*.sqlite.gz" -type f -mtime +30 -delete
```

设置权限并添加到 crontab:

```bash
chmod +x /var/www/math-project/scripts/backup.sh
sudo crontab -e
```

添加定时任务:

```
0 2 * * * /var/www/math-project/scripts/backup.sh
```

## 性能优化

### Node.js 优化

在生产环境中配置 Node.js:

```bash
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=4096"
```

### Nginx 性能调优

调整 Nginx 配置:

```nginx
# 在 http 块中添加
http {
    # 基础设置
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    server_tokens off;

    # Gzip 压缩
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # 文件缓存
    open_file_cache max=1000 inactive=20s;
    open_file_cache_valid 30s;
    open_file_cache_min_uses 2;
    open_file_cache_errors on;
}
```

## 部署检查清单

部署完成后，请检查以下项目:

- [ ] 应用能够正常启动和运行
- [ ] 数据库已正确初始化
- [ ] 所有 API 端点都能正常访问
- [ ] HTTPS 配置正确
- [ ] 防火墙规则已配置
- [ ] 日志正常记录
- [ ] 备份系统正常工作
- [ ] 监控系统已设置

## 故障排除

### 常见问题

1. **应用无法启动**
   - 检查 Node.js 版本
   - 验证环境变量配置
   - 查看 PM2 错误日志

2. **数据库连接问题**
   - 检查数据库文件路径
   - 验证文件权限
   - 查看数据库日志

3. **Nginx 代理错误**
   - 检查 Nginx 配置语法
   - 验证代理设置
   - 查看 Nginx 错误日志

### 日志查看

```bash
# 查看应用日志
pm2 logs math-project

# 查看 Nginx 访问日志
sudo tail -f /var/log/nginx/access.log

# 查看 Nginx 错误日志
sudo tail -f /var/log/nginx/error.log

# 查看系统日志
sudo journalctl -u nginx
sudo journalctl -u pm2-mathapp
```

## 相关文档

- [扩展策略](./scaling.md): 系统扩展方案
- [系统架构](../architecture/system-overview.md): 系统架构概览
- [安全架构](../architecture/security.md): 安全设计和实现 