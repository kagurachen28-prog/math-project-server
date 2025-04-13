require('dotenv').config();
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

// 连接数据库
const db = new sqlite3.Database('./knowledge.db');

// 测试用户凭据
const testUser = {
  email: 'admin', // 与数据库中的记录匹配
  password: process.env.ADMIN_PASSWORD || 'password123'
};

console.log(`测试用户登录 - 用户名: ${testUser.email}, 密码: ${testUser.password.substring(0, 3)}***`);

// 模拟登录验证
db.get('SELECT * FROM users WHERE email = ?', [testUser.email], async (err, user) => {
  if (err) {
    console.error('数据库错误:', err);
    process.exit(1);
  }
  
  console.log('数据库查询结果:', user ? {
    id: user.id,
    provider: user.provider,
    provider_id: user.provider_id,
    email: user.email,
    name: user.name,
    has_password: !!user.password,
    password_length: user.password ? user.password.length : 0
  } : '未找到用户');

  // 如果找不到用户，尝试根据provider_id查询
  if (!user) {
    console.log('尝试通过provider_id查询...');
    db.get('SELECT * FROM users WHERE provider_id = ?', [testUser.email], async (err, providerUser) => {
      if (err) {
        console.error('数据库错误:', err);
        process.exit(1);
      }
      
      console.log('根据provider_id查询结果:', providerUser ? {
        id: providerUser.id,
        provider: providerUser.provider,
        provider_id: providerUser.provider_id,
        email: providerUser.email,
      } : '未找到用户');
      
      if (providerUser) {
        console.log('请使用email进行登录，而不是provider_id. 正确的email是:', providerUser.email);
      }
      
      process.exit(0);
    });
    return;
  }
  
  try {
    // 验证密码
    const isValid = await bcrypt.compare(testUser.password, user.password);
    console.log(`密码验证结果: ${isValid ? '成功' : '失败'}`);
    
    // 如果验证失败，尝试重置密码
    if (!isValid) {
      console.log('由于密码验证失败，正在尝试重置密码...');
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(testUser.password, 10);
      
      db.run('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, user.id], function(err) {
        if (err) {
          console.error('更新密码失败:', err);
        } else {
          console.log(`已成功重置用户 ID: ${user.id} 的密码`);
          console.log('请尝试使用新密码登录');
        }
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('密码验证错误:', error);
    process.exit(1);
  }
}); 