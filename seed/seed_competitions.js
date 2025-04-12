const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

// Initialize database
const db = new sqlite3.Database('knowledge.db');

// Read competitions data
const competitions = JSON.parse(fs.readFileSync('./data/Competitions.json', 'utf8'));

// Create competitions table
db.serialize(() => {
  db.run(`DROP TABLE IF EXISTS competitions`);
  db.run(`CREATE TABLE competitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    country TEXT,
    title_en TEXT,
    title_cn TEXT,
    description_en TEXT,
    description_cn TEXT,
    abbreviation TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  // Prepare insert statement
  const stmt = db.prepare(`INSERT OR IGNORE INTO competitions (
    country, title_en, title_cn, description_en, description_cn, abbreviation
  ) VALUES (?, ?, ?, ?, ?, ?)`);

  // Insert each competition
  competitions.forEach(comp => {
    stmt.run(
      comp.country,
      comp.title.en,
      comp.title.cn,
      comp.description.en,
      comp.description.cn,
      comp.abbreviation
    );
  });

  stmt.finalize();

  db.get("SELECT COUNT(*) as count FROM competitions", (err, row) => {
    console.log(`Imported ${row.count} competitions`);
  });
});

db.close();
