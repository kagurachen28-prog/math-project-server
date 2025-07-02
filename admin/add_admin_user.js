const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

// 连接到数据库
const db = new sqlite3.Database('./knowledge.db');

// 确保用户表和password列存在
db.serialize(() => {
  console.log('正在检查并修复用户表...');
  
  // 确保users表存在
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    email TEXT NOT NULL,
    name TEXT,
    password TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_id)
  )`, (err) => {
    if (err) {
      console.error('创建用户表失败:', err);
      return;
    }
    
    console.log('用户表已确认存在');
    
    // 检查表结构以验证是否有password列
    db.all("PRAGMA table_info(users)", (err, rows) => {
      if (err) {
        console.error('检查表结构失败:', err);
        return;
      }
      
      console.log('当前表结构:', rows);
      
      const hasPasswordColumn = rows.some(row => row.name === 'password');
      
      if (!hasPasswordColumn) {
        console.log('添加password列...');
        db.run('ALTER TABLE users ADD COLUMN password TEXT', (err) => {
          if (err) {
            console.error('添加password列失败:', err);
            return;
          }
          console.log('password列添加成功');
          addAdminUser();
        });
      } else {
        console.log('password列已存在');
        addAdminUser();
      }
    });
  });
});

// 添加或更新admin用户
function addAdminUser() {
  // 对密码进行哈希处理
  bcrypt.hash('password', 10, (err, hash) => {
    if (err) {
      console.error('密码哈希失败:', err);
      return;
    }
    
    // 检查admin用户是否已存在
    db.get('SELECT * FROM users WHERE provider_id = ? AND provider = ?', ['admin', 'local'], (err, user) => {
      if (err) {
        console.error('查询admin用户失败:', err);
        return;
      }
      
      if (user) {
        // 更新现有用户的密码
        console.log('admin用户已存在，更新密码...');
        db.run('UPDATE users SET password = ? WHERE id = ?', [hash, user.id], (err) => {
          if (err) {
            console.error('更新admin密码失败:', err);
            return;
          }
          console.log('admin密码已更新为: "password"');
          listUsers();
        });
      } else {
        // 创建新用户
        console.log('创建新的admin用户...');
        db.run(
          'INSERT INTO users (provider, provider_id, email, name, username, password) VALUES (?, ?, ?, ?, ?, ?)',
          ['local', 'admin', 'admin@example.com', 'Administrator', 'admin', hash],
          function(err) {
            if (err) {
              console.error('创建admin用户失败:', err);
              return;
            }
            console.log('成功创建admin用户，ID:', this.lastID);
            listUsers();
          }
        );
      }
    });
  });
}

// 列出所有用户
function listUsers() {
  db.all('SELECT id, provider, provider_id, email, name FROM users', (err, users) => {
    if (err) {
      console.error('查询用户列表失败:', err);
      return;
    }
    console.log('用户列表:', users);
    db.close();
  });
} 