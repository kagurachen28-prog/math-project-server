#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const migrationsDir = path.join(__dirname, '../migrations');
const backupDir = path.join(__dirname, '../migrations/archive');

// List of migration files to archive (already executed)
const executedMigrations = [
  'add_is_admin_column.sql',
  'add_user_progress_tables.sql', 
  'redesign_competition_rules_and_ai_exams.sql',
  'populate_competition_rules.sql',
  'add_welcome_page_tables.sql',
  'optimize_problems_table.sql',
  'add_category_progress_trigger.sql',
  'init_user_category_progress.sql',
  'add_user_formula_progress.sql',
  'add_exam_mock_table.sql',
  'add_formula_learning_history.sql',
  'add_exam_details_table.sql',
  'fix_exam_details_table.sql'
];

console.log('🧹 Migration Cleanup Script');
console.log('============================');

// Create archive directory if it doesn't exist
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
  console.log('✅ Created archive directory');
}

// Archive executed migrations
let archivedCount = 0;
executedMigrations.forEach(migration => {
  const sourcePath = path.join(migrationsDir, migration);
  const targetPath = path.join(backupDir, migration);
  
  if (fs.existsSync(sourcePath)) {
    fs.renameSync(sourcePath, targetPath);
    console.log(`📦 Archived: ${migration}`);
    archivedCount++;
  } else {
    console.log(`⚠️  Not found: ${migration}`);
  }
});

console.log(`\n✅ Cleanup complete! Archived ${archivedCount} migration files.`);
console.log('📁 Archived files are in: migrations/archive/');
console.log('📄 Active schema is in: migrations/000_consolidated_schema.sql');
console.log('📖 Documentation is in: migrations/README.md');

console.log('\n🔍 Remaining files in migrations/:');
const remainingFiles = fs.readdirSync(migrationsDir)
  .filter(file => file.endsWith('.sql') || file.endsWith('.md'))
  .sort();
  
remainingFiles.forEach(file => {
  console.log(`   - ${file}`);
});

if (remainingFiles.length === 2) { // Should only have 000_consolidated_schema.sql and README.md
  console.log('\n🎉 Migration directory is now clean!');
} else {
  console.log('\n⚠️  There are additional files that may need review.');
}