#!/usr/bin/env node

// Simple migration runner for SQLite database
// Usage: node run-migrations.js

const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../knowledge.db');
const MIGRATIONS_DIR = __dirname;

// Create migrations tracking table if it doesn't exist
const createMigrationsTable = (db) => {
  return new Promise((resolve, reject) => {
    db.run(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

// Get list of applied migrations
const getAppliedMigrations = (db) => {
  return new Promise((resolve, reject) => {
    db.all('SELECT filename FROM migrations ORDER BY filename', (err, rows) => {
      if (err) reject(err);
      else resolve(rows.map(row => row.filename));
    });
  });
};

// Run a single migration file
const runMigration = (db, filename) => {
  return new Promise((resolve, reject) => {
    const filepath = path.join(MIGRATIONS_DIR, filename);
    const sql = fs.readFileSync(filepath, 'utf8');
    
    console.log(`Running migration: ${filename}`);
    
    db.exec(sql, (err) => {
      if (err) {
        console.error(`Error in migration ${filename}:`, err.message);
        reject(err);
      } else {
        // Record the migration
        db.run('INSERT INTO migrations (filename) VALUES (?)', [filename], (err) => {
          if (err) reject(err);
          else {
            console.log(`✓ Migration ${filename} applied successfully`);
            resolve();
          }
        });
      }
    });
  });
};

// Main migration runner
const runMigrations = async () => {
  const db = new sqlite3.Database(DB_PATH);
  
  try {
    // Create migrations table
    await createMigrationsTable(db);
    
    // Get applied migrations
    const appliedMigrations = await getAppliedMigrations(db);
    
    // Get all migration files
    const migrationFiles = fs.readdirSync(MIGRATIONS_DIR)
      .filter(file => file.endsWith('.sql') && file !== '000_consolidated_schema.sql')
      .sort();
    
    // Find pending migrations
    const pendingMigrations = migrationFiles.filter(file => !appliedMigrations.includes(file));
    
    if (pendingMigrations.length === 0) {
      console.log('No pending migrations found.');
      return;
    }
    
    console.log(`Found ${pendingMigrations.length} pending migration(s)`);
    
    // Run pending migrations in order
    for (const migration of pendingMigrations) {
      await runMigration(db, migration);
    }
    
    console.log('\nAll migrations completed successfully!');
    
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  } finally {
    db.close();
  }
};

// Run migrations
console.log('Starting database migrations...');
console.log(`Database: ${DB_PATH}\n`);

runMigrations();