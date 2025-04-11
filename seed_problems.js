const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const db = new sqlite3.Database('./knowledge.db');

// Read problems from JSON file
const problemsData = fs.readFileSync('./data/Problems.json', 'utf8');
const problems = JSON.parse(problemsData);

// Create questions table and import data
db.serialize(() => {
  // Drop existing table first to ensure schema changes take effect
  db.run(`DROP TABLE IF EXISTS problems`, (err) => {
      console.log('dropping problems table:');
    if (err) {
      console.error('Error dropping problems table:', err.message);
      return;
    }
    
    // Create table with new schema (answer is now nullable)
    db.run(`CREATE TABLE IF NOT EXISTS problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      problem_index INTEGER NOT NULL,
      difficulty REAL,
      question TEXT,
      options TEXT,
      answer TEXT,
      solution TEXT NOT NULL,  -- JSON string
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      console.log('creating problems table:');
      if (err) {
        console.error('Error creating problems table:', err.message);
        return;
      }

      const stmt = db.prepare(
        'INSERT INTO problems (category, problem_index, difficulty, question, options, answer, solution) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );

      // Insert all problems
      problems.forEach(problem => {
          stmt.run(
            problem.category,
            problem.index,
            problem.difficulty,
            problem.question,
            JSON.stringify(problem.options),
            problem.answer,
            JSON.stringify(problem.solution)
          );
      });

      stmt.finalize();

      // Verify count
      db.get('SELECT COUNT(*) as count FROM problems', (err, row) => {
        console.log(row);
        if (err) {
          console.error('Error counting questions:', err.message);
        } else {
          console.log(`Successfully imported ${row.count} problems`);
        }
        db.close();
      });
    });
  });
});