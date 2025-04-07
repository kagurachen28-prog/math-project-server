const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const db = new sqlite3.Database('./knowledge.db');

// Read problems from JSON file
const problemsData = fs.readFileSync('./data/Problems.json', 'utf8');
const problems = JSON.parse(problemsData);

// Create questions table and import data
db.serialize(() => {
  // Create table if not exists
  db.run(`CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT,
    problem_index INTEGER,
    difficulty REAL,
    question TEXT,
    options TEXT,
    answer TEXT,
    solution TEXT
  )`);

  db.run('DELETE FROM questions'); // Clear existing data

  const stmt = db.prepare(
    'INSERT INTO questions (category, problem_index, difficulty, question, options, answer, solution) VALUES (?, ?, ?, ?, ?, ?, ?)'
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
  db.get('SELECT COUNT(*) as count FROM questions', (err, row) => {
    if (err) {
      console.error('Error counting questions:', err.message);
    } else {
      console.log(`Successfully imported ${row.count} problems`);
    }
    db.close();
  });
});