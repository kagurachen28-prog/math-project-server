#!/usr/bin/env node

require('dotenv').config();
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const path = require('path');

// 连接数据库
const db = new sqlite3.Database('./knowledge.db');

// 要创建的管理员用户
const admins = [
  { username: 'admin', email: 'admin@example.com', password: 'password', name: 'Administrator' },
  { username: 'touchskyer', email: 'xingjingx@gmail.com', password: 'qwert_12345', name: 'TouchSkyer Admin' },
  { username: 'suri', email: 'surixing@outlook.com', password: 'pi3.1415', name: 'Suri Admin' }
];

// 清空并初始化users表
async function initAdmins() {
  console.log('开始初始化管理员用户...');
  
  return new Promise((resolve, reject) => {
    // 确保表结构存在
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
      if (err) {
        console.error('创建users表失败:', err);
        return reject(err);
      }
      
      // 清空表
      db.run('DELETE FROM users', async (err) => {
        if (err) {
          console.error('清空users表失败:', err);
          return reject(err);
        }
        
        console.log('users表已清空，开始添加管理员用户...');
        
        try {
          // 添加每个管理员用户
          for (const admin of admins) {
            // 哈希处理密码
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(admin.password, 10);
            
            // 插入用户记录
            await new Promise((resolveInsert, rejectInsert) => {
              db.run(
                'INSERT INTO users (provider, provider_id, email, name, username, password, is_admin) VALUES (?, ?, ?, ?, ?, ?, ?)',
                ['local', admin.email, admin.email, admin.name, admin.username, hashedPassword, 1],
                function(err) {
                  if (err) {
                    console.error(`创建用户 ${admin.username} 失败:`, err);
                    return rejectInsert(err);
                  }
                  console.log(`已成功创建管理员: ${admin.username} (ID: ${this.lastID})`);
                  resolveInsert();
                }
              );
            });
          }
          
          console.log('所有管理员用户创建完成。');
          
          // 验证用户创建结果
          db.all('SELECT id, provider, provider_id, email, name, username, is_admin FROM users ORDER BY id', (err, rows) => {
            if (err) {
              console.error('查询用户列表失败:', err);
              return reject(err);
            }
            
            console.log('\n已创建的用户:');
            console.log('----------------------------------------');
            rows.forEach(user => {
              console.log(`ID: ${user.id}`);
              console.log(`用户名: ${user.username}`);
              console.log(`邮箱: ${user.email}`);
              console.log(`名称: ${user.name}`);
              console.log(`管理员: ${user.is_admin ? '是' : '否'}`);
              console.log('----------------------------------------');
            });
            
            resolve();
          });
        } catch (error) {
          console.error('添加管理员用户时出错:', error);
          reject(error);
        }
      });
    });
  });
}

// 主函数
async function main() {
  try {
    await initAdmins();
    console.log('\n初始化完成! 您可以使用以下凭据登录:');
    console.log('----------------------------------------');
    admins.forEach(admin => {
      console.log(`用户名: ${admin.username}`);
      console.log(`密码: ${admin.password}`);
      console.log('----------------------------------------');
    });
  } catch (error) {
    console.error('初始化失败:', error);
  } finally {
    db.close();
  }
}

// 执行初始化
main(); 