/**
 * 数据库配置文件
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

module.exports = db;