const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const db = new sqlite3.Database('./knowledge.db');

// Read data from JSON file
const rawData = fs.readFileSync('./data/MathFormulasAndStrategy.json');
const formulasData = JSON.parse(rawData);

db.serialize(() => {
  // Create table if not exists
  db.run(`CREATE TABLE IF NOT EXISTS knowledge_points (
    id INTEGER PRIMARY KEY,
    category TEXT,
    subcategory TEXT,
    title TEXT,
    description TEXT,
    detailedDescription TEXT,
    examples TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS exam_history (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL,
    exam_date DATE NOT NULL,
    exam_start_time DATETIME NOT NULL,
    exam_end_time DATETIME NOT NULL,
    problems TEXT NOT NULL,
    score REAL NOT NULL
  )`);

  db.run('DELETE FROM knowledge_points'); // Clear existing data

  const stmt = db.prepare(
    'INSERT INTO knowledge_points (id, category, subcategory, title, description, detailedDescription, examples) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  // Insert all data from JSON
  formulasData.forEach((item, index) => {
    stmt.run(
      index + 1,
      item.category,
      item.subcategory,
      item.title,
      item.description,
      JSON.stringify(item.detailedDescription),
      JSON.stringify(item.examples)
    );
  });

  stmt.finalize();

  // Verify count
  db.get('SELECT COUNT(*) as count FROM knowledge_points', (err, row) => {
    if (err) {
      console.error(err.message);
    } else {
      console.log(`Successfully imported ${row.count} knowledge points`);
    }
    db.close();
  });
});