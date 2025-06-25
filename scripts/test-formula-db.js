#!/usr/bin/env node

/**
 * Test formula progress directly in database
 */

const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'knowledge.db'));

// Use existing user ID 3
const userId = 3;

console.log('=== Testing Formula Progress Database Operations ===\n');

// 1. Check formula data
console.log('1. Formula data in database:');
const formulas = db.prepare('SELECT id, category_key, formula_name FROM category_formulas LIMIT 5').all();
console.log(formulas);

// 2. Test inserting progress
const formulaId = formulas[0]?.id;
if (formulaId) {
  console.log(`\n2. Testing progress for formula ID ${formulaId}:`);
  
  // Insert progress
  try {
    const stmt = db.prepare(`
      INSERT INTO user_formula_progress (user_id, formula_id, is_learned, learned_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id, formula_id) DO UPDATE SET
        is_learned = excluded.is_learned,
        learned_at = CASE 
          WHEN excluded.is_learned = 1 THEN excluded.learned_at 
          ELSE NULL 
        END,
        updated_at = CURRENT_TIMESTAMP
    `);
    
    stmt.run(userId, formulaId, 1, new Date().toISOString());
    console.log('✓ Progress inserted successfully');
  } catch (error) {
    console.error('✗ Error inserting progress:', error.message);
  }
  
  // Check progress
  const progress = db.prepare('SELECT * FROM user_formula_progress WHERE user_id = ? AND formula_id = ?').get(userId, formulaId);
  console.log('Progress record:', progress);
}

// 3. Test formula query with join
console.log('\n3. Testing formula query with user progress:');
const formulasWithProgress = db.prepare(`
  SELECT 
    cf.id,
    cf.formula_name,
    cf.category_key,
    COALESCE(ufp.is_learned, 0) as is_learned,
    ufp.learned_at
  FROM category_formulas cf
  LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
  LIMIT 10
`).all(userId);

console.log('Formulas with progress status:');
formulasWithProgress.forEach(f => {
  console.log(`- ${f.formula_name} (${f.category_key}): is_learned = ${f.is_learned}`);
});

// 4. Test category statistics
console.log('\n4. Category statistics:');
const stats = db.prepare(`
  SELECT 
    cf.category_key,
    COUNT(DISTINCT cf.id) as total_formulas,
    COUNT(DISTINCT CASE WHEN ufp.is_learned = 1 THEN cf.id END) as learned_formulas
  FROM category_formulas cf
  LEFT JOIN user_formula_progress ufp ON cf.id = ufp.formula_id AND ufp.user_id = ?
  GROUP BY cf.category_key
`).all(userId);

console.log(stats);

// 5. Check user_category_progress table
console.log('\n5. User category progress:');
const categoryProgress = db.prepare('SELECT * FROM user_category_progress WHERE user_id = ?').all(userId);
console.log(categoryProgress);

// 6. Check daily stats table
console.log('\n6. User daily stats:');
const dailyStats = db.prepare('SELECT * FROM user_daily_stats WHERE user_id = ? ORDER BY date DESC LIMIT 5').all(userId);
console.log(dailyStats);

db.close();
console.log('\n=== Test completed ===');