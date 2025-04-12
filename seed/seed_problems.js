const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const https = require('https');
const db = new sqlite3.Database('./knowledge.db');

// Ensure images directory exists
if (!fs.existsSync('./images')) {
  fs.mkdirSync('./images');
}

// Download image helper function with caching
async function downloadImage(url, filename) {
  const filePath = path.join('./images', filename);
  
  // Check if file already exists
  if (fs.existsSync(filePath)) {
    console.log(`Skipping download - file exists: ${filename}`);
    return filename;
  }

  // Clean URL - remove all non-URL characters
  const cleanUrl = url.replace(/^[^a-zA-Z]+/, '').replace(/[^a-zA-Z0-9\/:.-]+$/, '');
  
  // Validate URL format
  if (!cleanUrl.startsWith('http')) {
    throw new Error(`Invalid URL format: ${url}`);
  }

  const file = fs.createWriteStream(filePath);
  return new Promise((resolve, reject) => {
    https.get(cleanUrl, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log(`Downloaded: ${filename}`);
        resolve(filename);
      });
    }).on('error', (err) => {
      fs.unlink(filePath, () => {});
      console.error(`Download failed: ${filename}`, err);
      reject(err);
    });
  });
}

// Read and validate problems from JSON file
let problems;
try {
  const problemsData = fs.readFileSync('./data/Problems.json', 'utf8');
  
  // Basic validation
  if (!problemsData.trim()) {
    throw new Error('Problems.json is empty');
  }
  
  // Try parsing
  problems = JSON.parse(problemsData);
  
  // Validate structure
  if (!Array.isArray(problems)) {
    throw new Error('Problems.json should contain an array of problems');
  }
} catch (err) {
  console.error('Error loading Problems.json:');
  console.error(err.message);
  console.error('Please check the file format and try again');
  process.exit(1);
}

// Create questions table and import data
db.serialize(() => {
  // Drop existing table first to ensure schema changes take effect
  db.run(`DROP TABLE IF EXISTS problems`, (err) => {
      console.log('dropping problems table:');
    if (err) {
      console.error('Error dropping problems table:', err.message);
      return;
    }
    
    // Create table with new schema
    db.run(`CREATE TABLE IF NOT EXISTS problems (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      problem_index INTEGER NOT NULL,
      difficulty REAL,
      question TEXT,
      options TEXT,
      answer TEXT,
      solution TEXT NOT NULL,  -- JSON string
      image_1 TEXT,
      image_2 TEXT,
      image_3 TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      console.log('creating problems table:');
      if (err) {
        console.error('Error creating problems table:', err.message);
        return;
      }

      const stmt = db.prepare(
        'INSERT INTO problems (category, problem_index, difficulty, question, options, answer, solution, image_1, image_2, image_3) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );

      // Async function to process problems
      const processProblems = async () => {
        for (const problem of problems) {
          let image1 = null, image2 = null, image3 = null;
          
          if (problem.question_images && problem.question_images.length > 0) {
            try {
              // Download first 3 images
              const downloads = [];
              for (let i = 0; i < Math.min(3, problem.question_images.length); i++) {
                const url = problem.question_images[i];
                const ext = path.extname(url.split('?')[0]) || '.jpg';
                const filename = `${problem.category}_${problem.index}_${i+1}${ext}`;
                downloads.push(downloadImage(url, filename));
              }
              
              const results = await Promise.all(downloads);
              image1 = results[0] || null;
              image2 = results[1] || null;
              image3 = results[2] || null;
            } catch (err) {
              console.error('Error downloading images:', err);
            }
          }

          stmt.run(
            problem.category,
            problem.index,
            problem.difficulty,
            problem.question,
            JSON.stringify(problem.options),
            problem.answer,
            JSON.stringify(problem.solution),
            image1,
            image2,
            image3
          );
        }
      };

      // Execute async processing
      processProblems().then(() => {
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
});
