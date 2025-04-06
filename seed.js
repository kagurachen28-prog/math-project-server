const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const db = new sqlite3.Database('./knowledge.db');

// Read data from JSON file
const rawData = fs.readFileSync('./MathFormulasAndStrategy.json');
const formulasData = JSON.parse(rawData);

db.serialize(() => {
  db.run('DELETE FROM knowledge_points'); // Clear existing data

  const stmt = db.prepare(
    'INSERT INTO knowledge_points (category, subcategory, title, description) VALUES (?, ?, ?, ?)'
  );

  // Insert all data from JSON
  formulasData.forEach(item => {
    stmt.run(item.category, item.subcategory, item.title, item.description);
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