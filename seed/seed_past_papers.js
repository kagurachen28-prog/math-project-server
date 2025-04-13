const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

/**
 * Seeds the past_papers table
 * @param {sqlite3.Database} db - Database connection
 * @param {boolean} dropTable - Whether to drop the table before seeding
 * @returns {Promise<number>} - Number of records inserted
 */
async function seedPastPapers(db, dropTable = false) {
  return new Promise((resolve, reject) => {
    console.log('Seeding past_papers table...');
    
    try {
      // Sample past papers data
      const pastPapers = [
        {
          year: 2023,
          title: 'AMC 10A',
          description: 'American Mathematics Competition 10A',
          difficulty: 3.5,
          duration: 75,
          competition_id: 1  // Assumes AMC has ID 1
        },
        {
          year: 2023,
          title: 'AMC 10B',
          description: 'American Mathematics Competition 10B',
          difficulty: 3.7,
          duration: 75,
          competition_id: 1
        },
        {
          year: 2022,
          title: 'IMO',
          description: 'International Mathematical Olympiad',
          difficulty: 4.8,
          duration: 270,
          competition_id: 2  // Assumes IMO has ID 2
        },
        {
          year: 2023,
          title: 'USAMO',
          description: 'USA Mathematical Olympiad',
          difficulty: 4.5,
          duration: 270,
          competition_id: 3  // Assumes USAMO has ID 3
        },
        {
          year: 2022,
          title: 'AIME I',
          description: 'American Invitational Mathematics Examination I',
          difficulty: 4.0,
          duration: 180,
          competition_id: 4  // Assumes AIME has ID 4
        }
      ];

      // Sample past paper problems
      const sampleProblems = {
        'AMC 10A': [
          {
            question_number: 1,
            question: "What is the value of $\\frac{1}{2} + \\frac{2}{3} + \\frac{3}{4} + \\frac{4}{5}$?",
            options: JSON.stringify(["$\\frac{73}{60}$", "$\\frac{163}{60}$", "$\\frac{193}{60}$", "$\\frac{223}{60}$", "$\\frac{233}{60}$"]),
            answer: "B",
            solution: JSON.stringify({
              steps: [
                "Convert to a common denominator of 60",
                "$\\frac{1}{2} = \\frac{30}{60}$, $\\frac{2}{3} = \\frac{40}{60}$, $\\frac{3}{4} = \\frac{45}{60}$, $\\frac{4}{5} = \\frac{48}{60}$",
                "Add: $\\frac{30 + 40 + 45 + 48}{60} = \\frac{163}{60}$"
              ]
            }),
            points: 1
          },
          {
            question_number: 2,
            question: "If $a + b = 10$ and $ab = 21$, what is the value of $a^2 + b^2$?",
            options: JSON.stringify(["41", "58", "79", "100", "121"]),
            answer: "C",
            solution: JSON.stringify({
              steps: [
                "Use the identity $a^2 + b^2 = (a + b)^2 - 2ab$",
                "Substitute $a + b = 10$ and $ab = 21$",
                "$a^2 + b^2 = 10^2 - 2(21) = 100 - 42 = 58$"
              ]
            }),
            points: 1
          }
        ],
        'AMC 10B': [
          {
            question_number: 1,
            question: "What is the area of a triangle with vertices at (0,0), (5,0), and (0,3)?",
            options: JSON.stringify(["7.5", "8", "8.5", "9", "10"]),
            answer: "A",
            solution: JSON.stringify({
              steps: [
                "Use the formula Area = (1/2) × base × height",
                "Base = 5, Height = 3",
                "Area = (1/2) × 5 × 3 = 7.5"
              ]
            }),
            points: 1
          }
        ],
        'IMO': [
          {
            question_number: 1,
            question: "Let $n$ be a positive integer. Find the number of ways to write $n$ as a sum of at least one positive integer, where the order matters. Two sums are considered different if they have different number of summands or if there is a position where the corresponding summands are different.",
            options: null,
            answer: "2^(n-1)",
            solution: JSON.stringify({
              steps: [
                "For each of the (n-1) spaces between integers from 1 to n, we can either place a separator or not",
                "This gives us 2^(n-1) different ways to partition n",
                "Example: For n=5, we have 2^4 = 16 ways: 5, 4+1, 3+2, 3+1+1, 2+3, 2+2+1, 2+1+2, 2+1+1+1, 1+4, 1+3+1, 1+2+2, 1+2+1+1, 1+1+3, 1+1+2+1, 1+1+1+2, 1+1+1+1+1"
              ]
            }),
            points: 7
          }
        ]
      };

      // Create past_papers table
      db.serialize(() => {
        // Drop tables if requested
        if (dropTable) {
          db.run(`DROP TABLE IF EXISTS past_paper_problems`);
          db.run(`DROP TABLE IF EXISTS paper_problems`);
          db.run(`DROP TABLE IF EXISTS user_paper_attempts`);
          db.run(`DROP TABLE IF EXISTS past_papers`);
        }
        
        db.run(`CREATE TABLE IF NOT EXISTS past_papers (
          paper_id INTEGER PRIMARY KEY AUTOINCREMENT,
          year INTEGER NOT NULL,
          title TEXT NOT NULL,
          description TEXT,
          difficulty REAL,
          duration INTEGER,
          competition_id INTEGER,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY(competition_id) REFERENCES competitions(id)
        )`, (err) => {
          if (err) {
            console.error('Error creating past_papers table:', err.message);
            return reject(err);
          }

          // Create past_paper_problems table
          db.run(`CREATE TABLE IF NOT EXISTS past_paper_problems (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            paper_id INTEGER NOT NULL,
            question_number INTEGER NOT NULL,
            question TEXT NOT NULL,
            options TEXT,
            answer TEXT NOT NULL,
            solution TEXT NOT NULL,
            points INTEGER DEFAULT 1,
            image_1 TEXT,
            image_2 TEXT,
            image_3 TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
          )`, (err) => {
            if (err) {
              console.error('Error creating past_paper_problems table:', err.message);
              return reject(err);
            }
          });

          // Create paper_problems table
          db.run(`CREATE TABLE IF NOT EXISTS paper_problems (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            paper_id INTEGER NOT NULL,
            problem_type TEXT NOT NULL,
            problem_id INTEGER NOT NULL,
            question_order INTEGER NOT NULL,
            points INTEGER DEFAULT 1,
            FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
          )`, (err) => {
            if (err) {
              console.error('Error creating paper_problems table:', err.message);
              return reject(err);
            }
          });

          db.run(`CREATE TABLE IF NOT EXISTS user_paper_attempts (
            attempt_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            paper_id INTEGER NOT NULL,
            answers TEXT NOT NULL,
            score INTEGER NOT NULL,
            total_points INTEGER NOT NULL,
            completed BOOLEAN DEFAULT 1,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id),
            FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
          )`, (err) => {
            if (err) {
              console.error('Error creating user_paper_attempts table:', err.message);
              return reject(err);
            }
          });

          // Prepare insert statement for past_papers
          const paperStmt = db.prepare(`INSERT OR IGNORE INTO past_papers (
            year, title, description, difficulty, duration, competition_id
          ) VALUES (?, ?, ?, ?, ?, ?)`);

          // Insert each past paper
          const paperIds = {};
          
          pastPapers.forEach(paper => {
            paperStmt.run(
              paper.year,
              paper.title,
              paper.description,
              paper.difficulty,
              paper.duration,
              paper.competition_id,
              function(err) {
                if (err) {
                  console.error(`Error inserting paper ${paper.title}:`, err.message);
                  return;
                }
                
                // Store the paper ID for problem association
                const paperId = this.lastID;
                paperIds[paper.title] = paperId;
                
                // Insert problems for this paper if any exist
                if (sampleProblems[paper.title]) {
                  const problemStmt = db.prepare(`INSERT INTO past_paper_problems (
                    paper_id, question_number, question, options, answer, solution, points
                  ) VALUES (?, ?, ?, ?, ?, ?, ?)`);
                  
                  sampleProblems[paper.title].forEach(problem => {
                    problemStmt.run(
                      paperId,
                      problem.question_number,
                      problem.question,
                      problem.options,
                      problem.answer,
                      problem.solution,
                      problem.points
                    );
                  });
                  
                  problemStmt.finalize();
                }
              }
            );
          });
          
          paperStmt.finalize();

          // Verify count
          db.get("SELECT COUNT(*) as count FROM past_papers", (err, row) => {
            if (err) {
              console.error('Error counting past papers:', err.message);
              return reject(err);
            }
            
            const paperCount = row.count;
            
            db.get("SELECT COUNT(*) as count FROM past_paper_problems", (err, row) => {
              if (err) {
                console.error('Error counting past paper problems:', err.message);
                return reject(err);
              }
              
              console.log(`Imported ${paperCount} past papers with ${row.count} problems`);
              resolve(paperCount);
            });
          });
        });
      });
    } catch (err) {
      console.error('Error seeding past papers:', err.message);
      reject(err);
    }
  });
}

// Export the function to be used by the main seed file
module.exports = seedPastPapers;

// Allow direct execution of this seed file
if (require.main === module) {
  const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'));
  seedPastPapers(db, true)
    .then(count => {
      console.log(`Direct execution completed: ${count} records`);
      db.close();
    })
    .catch(err => {
      console.error('Seed failed:', err);
      db.close();
      process.exit(1);
    });
} 