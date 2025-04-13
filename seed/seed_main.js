#!/usr/bin/env node

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Import all seeders
const seedUsers = require('./seed_users');
const seedKnowledgePoints = require('./seed_knowledge');
const seedMockProblems = require('./seed_mock_problems');
const seedCompetitions = require('./seed_competitions');
const seedExams = require('./seed_exams');
const seedPastPapers = require('./seed_past_papers');

// Available seeders mapping
const seeders = {
  'users': seedUsers,
  'knowledge': seedKnowledgePoints,
  'mock_problems': seedMockProblems,
  'competitions': seedCompetitions,
  'exams': seedExams,
  'past_papers': seedPastPapers,
  'all': null // Special key to run all seeders
};

// Parse command line arguments
const argv = process.argv.slice(2);
const usage = `
Usage: node seed_main.js [options] [tables]

Options:
  --drop       Drop tables before seeding
  --sample     Include sample data where applicable
  --help       Show this help message

Tables (comma-separated, no spaces):
  users        Seed the users table
  knowledge    Seed the knowledge_points table
  mock_problems Seed the mock_problems table
  competitions Seed the competitions table
  exams        Seed the exams table
  past_papers  Seed the past_papers table
  all          Seed all tables (default)

Examples:
  node seed_main.js --drop all
  node seed_main.js --sample users,knowledge
  node seed_main.js mock_problems,competitions
`;

// Show help and exit
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(usage);
  process.exit(0);
}

// Parse options
const options = {
  dropTables: argv.includes('--drop'),
  sampleData: argv.includes('--sample')
};

// Determine which tables to seed
let tablesToSeed = [];
const tableArgs = argv.filter(arg => !arg.startsWith('--')).join('').split(',');

if (tableArgs.length === 0 || tableArgs.includes('all')) {
  tablesToSeed = Object.keys(seeders).filter(table => table !== 'all');
} else {
  tablesToSeed = tableArgs.filter(table => seeders[table]);
  
  // Check for invalid table names
  const invalidTables = tableArgs.filter(table => !seeders[table]);
  if (invalidTables.length > 0) {
    console.error(`Error: Unknown table(s): ${invalidTables.join(', ')}`);
    console.log(usage);
    process.exit(1);
  }
}

// Make sure the database directory exists
const dbPath = path.join(__dirname, '../knowledge.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize database connection
const db = new sqlite3.Database(dbPath);

// Run all selected seeders in sequence
async function runSeeders() {
  console.log(`Starting database seeding with options:`, options);
  console.log(`Tables to seed: ${tablesToSeed.join(', ')}`);
  
  const results = {};
  
  for (const table of tablesToSeed) {
    try {
      // Special case for users with sample data option
      if (table === 'users') {
        const count = await seedUsers(db, options.dropTables, options.sampleData);
        results[table] = count;
      } else {
        const count = await seeders[table](db, options.dropTables);
        results[table] = count;
      }
    } catch (err) {
      console.error(`Error seeding ${table} table:`, err);
      results[table] = 'ERROR';
    }
  }
  
  // Print summary
  console.log('\nSeeding completed:');
  for (const [table, count] of Object.entries(results)) {
    console.log(`- ${table}: ${count === 'ERROR' ? 'FAILED' : `${count} records`}`);
  }
  
  // Close database connection
  db.close();
}

// Execute the seeders
runSeeders().catch(err => {
  console.error('Fatal error during seeding:', err);
  db.close();
  process.exit(1);
}); 