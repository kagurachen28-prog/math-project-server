# 扩展策略

本文档介绍 Math Project 服务端的扩展策略和方法，帮助系统应对用户增长和负载增加。

## 扩展维度

Math Project 系统可以从以下几个维度进行扩展：

```
┌─────────────────────────────────────────────────────────────┐
│                       垂直扩展                               │
│                                                             │
│     ┌───────────────┐    ┌───────────────┐                  │
│     │ 增加服务器资源 │    │ 优化代码性能  │                  │
│     └───────────────┘    └───────────────┘                  │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                       水平扩展                               │
│                                                             │
│     ┌───────────────┐    ┌───────────────┐                  │
│     │ 多实例部署    │    │ 负载均衡      │                  │
│     └───────────────┘    └───────────────┘                  │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                       功能扩展                               │
│                                                             │
│     ┌───────────────┐    ┌───────────────┐                  │
│     │ 微服务拆分    │    │ 分布式架构    │                  │
│     └───────────────┘    └───────────────┘                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 垂直扩展策略

垂直扩展通过增加单个服务器的资源来提高系统性能。

### 增加服务器资源

- **增加 CPU 核心数**：支持更多并发请求处理
- **增加内存容量**：提高缓存能力和应用性能
- **使用 SSD 存储**：提高数据库和文件系统性能
- **提升网络带宽**：减少数据传输瓶颈

### 应用性能优化

- **代码优化**：重构低效代码，减少复杂度
- **数据库查询优化**：添加索引，优化 SQL 查询
- **内存缓存**：使用 Redis 缓存热点数据
- **静态资源优化**：使用 CDN 分发静态资源
- **异步处理**：将耗时操作转为异步处理

## 水平扩展策略

水平扩展通过增加服务器实例数量来分担系统负载。

### 多实例部署

#### PM2 集群模式

使用 PM2 的集群模式在单机上运行多个应用实例：

```bash
# 启动与 CPU 核心数相同的实例数
pm2 start index.js -i max --name "math-project"

# 或指定实例数量
pm2 start index.js -i 4 --name "math-project"
```

#### 多服务器部署

1. 准备多台服务器
2. 在每台服务器上部署应用
3. 使用负载均衡器分发请求

### 负载均衡

#### Nginx 负载均衡

使用 Nginx 配置负载均衡：

```nginx
upstream math_app {
    server 192.168.1.101:3000;
    server 192.168.1.102:3000;
    server 192.168.1.103:3000;
    # 轮询算法（默认）
    # least_conn; # 最少连接算法
    # ip_hash;    # IP 哈希算法，保证会话一致性
}

server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://math_app;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

#### 云服务负载均衡

使用云服务提供商的负载均衡服务：
- AWS Elastic Load Balancer
- Google Cloud Load Balancing
- Azure Load Balancer

### 会话管理

水平扩展时，会话管理是一个重要问题。有以下几种解决方案：

#### 集中式会话存储

使用 Redis 存储会话数据：

```javascript
const session = require('express-session');
const RedisStore = require('connect-redis').default;
const { createClient } = require('redis');

// Redis 客户端
const redisClient = createClient({
    url: 'redis://redis-server:6379'
});
redisClient.connect().catch(console.error);

// 会话中间件配置
app.use(session({
    store: new RedisStore({ client: redisClient }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: true, maxAge: 86400000 }
}));
```

#### 无状态认证

使用 JWT 实现无状态认证：

```javascript
// 验证 JWT 中间件
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ message: '未提供认证令牌' });
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ message: '无效的认证令牌' });
    }
};
```

## 数据库扩展

随着系统增长，数据库可能成为瓶颈。以下是数据库扩展策略：

### SQLite 迁移到 PostgreSQL

当 SQLite 无法满足需求时，可以迁移到 PostgreSQL：

1. **导出 SQLite 数据**：使用工具如 `sqlite3_to_postgresql` 导出数据
2. **设置 PostgreSQL**：安装和配置 PostgreSQL 数据库
3. **导入数据**：将数据导入 PostgreSQL
4. **更新连接配置**：修改应用的数据库连接配置

### 读写分离

实现数据库读写分离：

```javascript
const { Pool } = require('pg');

const masterPool = new Pool({
    host: 'master-db-host',
    user: 'dbuser',
    password: 'dbpassword',
    database: 'mathproject'
});

const replicaPool = new Pool({
    host: 'replica-db-host',
    user: 'dbuser',
    password: 'dbpassword',
    database: 'mathproject'
});

// 写操作使用主库
async function executeWrite(query, params) {
    const client = await masterPool.connect();
    try {
        return await client.query(query, params);
    } finally {
        client.release();
    }
}

// 读操作使用从库
async function executeRead(query, params) {
    const client = await replicaPool.connect();
    try {
        return await client.query(query, params);
    } finally {
        client.release();
    }
}
```

### 数据分片

对于大型系统，可以考虑数据分片：

1. **水平分片**：按用户 ID 或其他键将数据分散到多个数据库
2. **垂直分片**：按功能将不同表分散到不同数据库
3. **使用分片中间件**：如 Vitess 或 Citus 等工具管理分片

## 缓存策略

缓存是提高系统性能的重要手段：

### 应用层缓存

使用内存缓存库：

```javascript
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 600, checkperiod: 120 });

// 缓存中间件
function cacheMiddleware(duration) {
    return (req, res, next) => {
        const key = req.originalUrl;
        const cachedResponse = cache.get(key);
        
        if (cachedResponse) {
            res.send(cachedResponse);
            return;
        }
        
        // 保存原始 send 方法
        const originalSend = res.send;
        
        // 重写 send 方法来缓存响应
        res.send = function(body) {
            cache.set(key, body, duration);
            originalSend.call(this, body);
        };
        
        next();
    };
}

// 在路由中使用
app.get('/api/knowledge-points', cacheMiddleware(300), knowledgePointController.getAll);
```

### Redis 缓存

使用 Redis 作为分布式缓存：

```javascript
const redis = require('redis');
const client = redis.createClient({
    url: 'redis://redis-server:6379'
});

client.connect().catch(console.error);

async function getWithCache(key, fetchFunction, expiry = 3600) {
    try {
        // 尝试从缓存获取
        const cached = await client.get(key);
        if (cached) return JSON.parse(cached);
        
        // 缓存未命中，执行查询函数
        const data = await fetchFunction();
        
        // 存入缓存
        await client.set(key, JSON.stringify(data), { EX: expiry });
        
        return data;
    } catch (error) {
        console.error('Cache error:', error);
        // 发生错误时回退到直接查询
        return fetchFunction();
    }
}

// 使用示例
async function getKnowledgePoints() {
    return getWithCache('all_knowledge_points', async () => {
        // 从数据库获取知识点
        return knowledgePointRepository.getAll();
    }, 1800); // 缓存 30 分钟
}
```

### CDN 缓存

使用 CDN 缓存静态资源：

1. 配置 Nginx 设置适当的缓存头
2. 使用云 CDN 服务如 Cloudflare、AWS CloudFront
3. 为静态资源添加版本号或哈希，便于缓存失效

## 微服务架构

随着系统规模扩大，可以考虑向微服务架构转型：

### 服务拆分

将 Math Project 拆分为以下服务：

- **认证服务**：处理用户认证和授权
- **知识点服务**：管理知识点数据
- **问题服务**：管理问题库
- **考试服务**：处理考试生成和评分
- **用户服务**：管理用户信息和偏好

### 服务通信

服务间通信可以采用以下方式：

- **REST API**：使用 HTTP 接口通信
- **消息队列**：使用 RabbitMQ 或 Kafka 进行异步通信
- **API 网关**：使用 Kong 或 API Gateway 管理服务入口

### 部署架构

使用容器化技术部署微服务：

```
┌─────────────────────────────────────────────────────────────┐
│                       API 网关层                             │
├─────────────┬─────────────┬─────────────┬─────────────┬─────┘
│             │             │             │             │
▼             ▼             ▼             ▼             ▼
┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
│ 认证服务 │   │用户服务 │   │知识点服务│   │问题服务 │   │考试服务 │
└─────┬───┘   └────┬────┘   └────┬────┘   └────┬────┘   └────┬────┘
      │            │             │             │             │
      ▼            ▼             ▼             ▼             ▼
┌─────────────────────────────────────────────────────────────┐
│                       共享数据层                             │
│   (PostgreSQL 集群、Redis、消息队列、对象存储等)             │
└─────────────────────────────────────────────────────────────┘
```

## 监控与自动伸缩

实施自动伸缩以应对负载变化：

### 性能监控

使用 Prometheus 和 Grafana 监控系统性能：

1. 安装 Prometheus 和 Grafana
2. 在应用中集成 prom-client 收集指标
3. 设置告警规则，及时发现问题

### 自动伸缩

基于云平台实现自动伸缩：

- **AWS Auto Scaling**
- **Google Cloud Autoscaler**
- **Azure Autoscale**

使用 Kubernetes 实现容器自动伸缩：

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: math-project-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: math-project
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

## 部署架构示例

以下是一个完整的可扩展部署架构示例：

```
                                  ┌──────────────┐
                                  │   CDN        │
                                  └───────┬──────┘
                                          │
                                          ▼
┌──────────────┐               ┌──────────────────┐
│  DNS         │──────────────►│  负载均衡器      │
└──────────────┘               └────────┬─────────┘
                                        │
                    ┌───────────────────┼───────────────────┐
                    │                   │                   │
                    ▼                   ▼                   ▼
         ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
         │  Web 服务器 1    │ │  Web 服务器 2    │ │  Web 服务器 3    │
         │  (Nginx + Node)  │ │  (Nginx + Node)  │ │  (Nginx + Node)  │
         └────────┬─────────┘ └────────┬─────────┘ └────────┬─────────┘
                  │                    │                    │
                  └───────────────────┬────────────────────┘
                                      │
                          ┌───────────┴───────────┐
                          │                       │
                          ▼                       ▼
                ┌──────────────────┐    ┌──────────────────┐
                │  主数据库        │    │  从数据库        │
                │  (PostgreSQL)    │───►│  (PostgreSQL)    │
                └──────────────────┘    └──────────────────┘
                          │
                          ▼
                ┌──────────────────┐
                │  Redis 集群      │
                │  (缓存/会话)     │
                └──────────────────┘
```

## 扩展路线图

根据系统规模，可以采用以下扩展路线图：

### 小型部署 (< 5,000 用户)

- 单服务器部署
- PM2 集群模式
- 本地 SQLite 数据库
- 应用层缓存

### 中型部署 (5,000 - 50,000 用户)

- 多服务器部署
- Nginx 负载均衡
- PostgreSQL 数据库
- Redis 缓存
- CDN 分发静态资源

### 大型部署 (> 50,000 用户)

- 微服务架构
- 容器化部署 (Kubernetes)
- 数据库读写分离
- 数据分片
- 全球 CDN 分发
- 自动伸缩

## 相关文档

- [生产环境配置](./production-setup.md): 生产环境配置指南
- [系统架构](../architecture/system-overview.md): 系统架构概览
- [数据流](../architecture/data-flow.md): 系统数据流图和说明 