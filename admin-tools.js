#!/usr/bin/env node

require('dotenv').config();
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const readline = require('readline');
const path = require('path');

// 连接数据库
const db = new sqlite3.Database('./knowledge.db');

// 创建命令行接口
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// 获取命令行参数
const args = process.argv.slice(2);
const command = args[0];

// 显示帮助信息
function showHelp() {
  console.log(`
管理员工具 - 用户管理命令行工具

用法: 
  node admin-tools.js <命令> [选项]

命令:
  list                  列出所有用户
  create-admin          创建新的管理员用户
  reset-password        重置用户密码
  update-user           更新用户信息
  help                  显示此帮助信息

示例:
  node admin-tools.js create-admin        # 交互式创建管理员
  node admin-tools.js create-admin user@example.com password123
  node admin-tools.js reset-password 1    # 重置ID为1的用户密码
  node admin-tools.js update-user 1 name "New Name"
  `);
  closeAndExit();
}

// 确保表结构
function ensureTableStructure() {
  return new Promise((resolve, reject) => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, 
      provider TEXT NOT NULL, 
      provider_id TEXT NOT NULL, 
      email TEXT NOT NULL, 
      name TEXT, 
      password TEXT, 
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, 
      UNIQUE(provider, provider_id))`,
    (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// 列出所有用户
async function listUsers() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT id, provider, provider_id, email, name, 
           CASE WHEN password IS NULL THEN 'No' ELSE 'Yes' END as has_password,
           created_at
           FROM users
           ORDER BY id`, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (rows.length === 0) {
        console.log('数据库中没有用户。');
      } else {
        console.log('\n用户列表:');
        console.log('------------------------------------------');
        rows.forEach(user => {
          console.log(`ID: ${user.id}`);
          console.log(`提供商: ${user.provider}`);
          console.log(`提供商ID: ${user.provider_id}`);
          console.log(`邮箱: ${user.email}`);
          console.log(`姓名: ${user.name || '(未设置)'}`);
          console.log(`已设置密码: ${user.has_password}`);
          console.log(`创建时间: ${user.created_at}`);
          console.log('------------------------------------------');
        });
      }
      resolve();
    });
  });
}

// 创建管理员用户
async function createAdmin(email, password) {
  return new Promise((resolve, reject) => {
    // 如果未提供参数，使用交互模式
    if (!email || !password) {
      interactiveCreateAdmin().then(resolve).catch(reject);
      return;
    }
    
    // 验证邮箱格式
    if (!email.includes('@')) {
      console.error('错误: 无效的邮箱格式');
      reject(new Error('无效的邮箱格式'));
      return;
    }
    
    // 检查用户是否已存在
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (user) {
        console.error(`错误: 邮箱 ${email} 已被使用`);
        reject(new Error('邮箱已被使用'));
        return;
      }
      
      try {
        // 哈希密码
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // 创建用户
        db.run(
          'INSERT INTO users (provider, provider_id, email, name, password) VALUES (?, ?, ?, ?, ?)',
          ['local', email, email, '管理员', hashedPassword],
          function(err) {
            if (err) {
              reject(err);
              return;
            }
            
            console.log(`成功: 管理员用户已创建，ID: ${this.lastID}`);
            resolve(this.lastID);
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  });
}

// 交互式创建管理员
async function interactiveCreateAdmin() {
  return new Promise((resolve, reject) => {
    rl.question('请输入管理员邮箱: ', (email) => {
      if (!email.includes('@')) {
        console.error('错误: 无效的邮箱格式');
        rl.close();
        reject(new Error('无效的邮箱格式'));
        return;
      }
      
      rl.question('请输入管理员密码: ', async (password) => {
        if (password.length < 6) {
          console.error('错误: 密码必须至少包含6个字符');
          rl.close();
          reject(new Error('无效的密码'));
          return;
        }
        
        try {
          const userId = await createAdmin(email, password);
          resolve(userId);
        } catch (error) {
          reject(error);
        }
      });
    });
  });
}

// 重置用户密码
async function resetPassword(userId, newPassword) {
  return new Promise((resolve, reject) => {
    // 如果未提供密码，使用交互模式
    if (!newPassword) {
      interactiveResetPassword(userId).then(resolve).catch(reject);
      return;
    }
    
    db.get('SELECT * FROM users WHERE id = ?', [userId], async (err, user) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (!user) {
        console.error(`错误: 找不到ID为 ${userId} 的用户`);
        reject(new Error('用户不存在'));
        return;
      }
      
      try {
        // 哈希新密码
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        
        // 更新密码
        db.run(
          'UPDATE users SET password = ? WHERE id = ?',
          [hashedPassword, userId],
          function(err) {
            if (err) {
              reject(err);
              return;
            }
            
            console.log(`成功: 用户 ${user.email} 的密码已重置`);
            resolve();
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  });
}

// 交互式重置密码
async function interactiveResetPassword(userId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (!user) {
        console.error(`错误: 找不到ID为 ${userId} 的用户`);
        rl.close();
        reject(new Error('用户不存在'));
        return;
      }
      
      console.log(`正在重置用户 ${user.email} 的密码...`);
      
      rl.question('请输入新密码: ', async (password) => {
        if (password.length < 6) {
          console.error('错误: 密码必须至少包含6个字符');
          rl.close();
          reject(new Error('无效的密码'));
          return;
        }
        
        try {
          await resetPassword(userId, password);
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });
  });
}

// 更新用户信息
async function updateUser(userId, field, value) {
  return new Promise((resolve, reject) => {
    const allowedFields = ['name', 'email'];
    
    if (!allowedFields.includes(field)) {
      console.error(`错误: 不支持的字段 '${field}'，允许的字段: ${allowedFields.join(', ')}`);
      reject(new Error('不支持的字段'));
      return;
    }
    
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (!user) {
        console.error(`错误: 找不到ID为 ${userId} 的用户`);
        reject(new Error('用户不存在'));
        return;
      }
      
      // 如果更新邮箱，需要检查是否已存在
      if (field === 'email') {
        db.get('SELECT * FROM users WHERE email = ? AND id != ?', [value, userId], (err, existingUser) => {
          if (err) {
            reject(err);
            return;
          }
          
          if (existingUser) {
            console.error(`错误: 邮箱 ${value} 已被其他用户使用`);
            reject(new Error('邮箱已被使用'));
            return;
          }
          
          updateField(userId, field, value).then(resolve).catch(reject);
        });
      } else {
        updateField(userId, field, value).then(resolve).catch(reject);
      }
    });
  });
}

// 更新字段
async function updateField(userId, field, value) {
  return new Promise((resolve, reject) => {
    db.run(
      `UPDATE users SET ${field} = ? WHERE id = ?`,
      [value, userId],
      function(err) {
        if (err) {
          reject(err);
          return;
        }
        
        console.log(`成功: 用户 ID ${userId} 的 ${field} 已更新为 '${value}'`);
        resolve();
      }
    );
  });
}

// 关闭连接并退出
function closeAndExit(code = 0) {
  db.close();
  rl.close();
  process.exit(code);
}

// 主函数
async function main() {
  try {
    await ensureTableStructure();
    
    switch (command) {
      case 'list':
        await listUsers();
        break;
        
      case 'create-admin':
        await createAdmin(args[1], args[2]);
        break;
        
      case 'reset-password':
        const userId = parseInt(args[1], 10);
        if (isNaN(userId)) {
          console.error('错误: 用户ID必须是一个数字');
          showHelp();
          break;
        }
        await resetPassword(userId, args[2]);
        break;
        
      case 'update-user':
        const updateUserId = parseInt(args[1], 10);
        if (isNaN(updateUserId) || !args[2]) {
          console.error('错误: 命令格式错误');
          showHelp();
          break;
        }
        await updateUser(updateUserId, args[2], args[3]);
        break;
        
      case 'help':
      default:
        showHelp();
        break;
    }
    
    closeAndExit();
  } catch (error) {
    console.error('错误:', error.message);
    closeAndExit(1);
  }
}

// 启动程序
main(); 