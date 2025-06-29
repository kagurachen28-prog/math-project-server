#!/usr/bin/env node

/**
 * BMMT (Berkeley Math Tournament) Import Template Generator
 * 
 * This script generates JSON templates for importing BMMT problems into the database.
 * Since the problems are in PDF format, you'll need to manually extract them and fill in the templates.
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// BMMT competition ID from database
const COMPETITION_ID = 12;
const COMPETITION_ABBREVIATION = 'BmMT';

// Problem types in BMMT
const PROBLEM_TYPES = {
  INDIVIDUAL: 'Individual',
  TEAM: 'Team',
  SPEED: 'Speed',
  PUZZLE: 'Puzzle',
  CIPHERING: 'Ciphering',
  PARTNER: 'Partner',
  RELAY: 'Relay',
  PACER: 'Pacer',
  COUNTDOWN: 'Countdown'
};

// Difficulty mapping (BMMT problems typically range from medium to very hard)
const DIFFICULTY_MAP = {
  'Individual': { min: 3, max: 4 }, // 3-4 (medium to hard)
  'Team': { min: 4, max: 5 },      // 4-5 (hard to very hard)
  'Speed': { min: 2, max: 3 },     // 2-3 (easy to medium)
  'Puzzle': { min: 4, max: 5 },    // 4-5 (hard to very hard)
  'Ciphering': { min: 2, max: 4 }, // 2-4 (easy to hard)
  'Partner': { min: 3, max: 4 },   // 3-4 (medium to hard)
  'Relay': { min: 3, max: 4 },     // 3-4 (medium to hard)
  'Pacer': { min: 2, max: 4 },     // 2-4 (easy to hard)
  'Countdown': { min: 3, max: 4 }  // 3-4 (medium to hard)
};

// Generate a problem template
function generateProblemTemplate(year, type, problemNumber) {
  const problemId = uuidv4();
  const difficultyRange = DIFFICULTY_MAP[type] || { min: 3, max: 4 };
  
  return {
    id: problemId,
    content: {
      problem: {
        description: `[PASTE PROBLEM DESCRIPTION FROM PDF HERE]`,
        images: [], // Add image URLs if any diagrams exist
        type: "multiple_choice", // or "free_response"
        options: [
          // For multiple choice questions
          { id: "A", content: "[Option A]" },
          { id: "B", content: "[Option B]" },
          { id: "C", content: "[Option C]" },
          { id: "D", content: "[Option D]" },
          { id: "E", content: "[Option E]" }
        ]
      },
      solution: {
        answer: "[ANSWER]", // For multiple choice: "A", "B", etc. For free response: the answer value
        explanation: "[PASTE SOLUTION EXPLANATION FROM PDF HERE]",
        steps: [
          // Add solution steps if available
          { description: "[Step 1]" },
          { description: "[Step 2]" }
        ]
      }
    },
    metadata: {
      source: {
        competition: COMPETITION_ABBREVIATION,
        year: year,
        round: type,
        problem_number: problemNumber,
        original_filename: `BMMT-${year}_${type}_Problem.pdf`
      },
      difficulty_level: difficultyRange.min, // Adjust based on actual difficulty
      topics: [], // Add topics like "algebra", "geometry", "number_theory", etc.
      techniques: [], // Add techniques used in solution
      time_estimate: 0, // Estimated time in minutes
      educational_value: {
        concepts: [], // Key concepts tested
        common_mistakes: [], // Common mistakes to avoid
        prerequisites: [] // Required knowledge
      }
    },
    knowledge_tags: [], // e.g., ["quadratic_equations", "triangles", "modular_arithmetic"]
    category: "competition" // Fixed category for all competition problems
  };
}

// Generate exam template
function generateExamTemplate(year, paperType = 'Final') {
  const examId = uuidv4();
  
  return {
    exam: {
      id: examId,
      competition_id: COMPETITION_ID,
      year: year,
      paper_type: paperType,
      duration_minutes: 60, // Adjust based on actual duration
      metadata: {
        total_problems: 0, // Update after adding problems
        scoring_rules: "Standard BMMT scoring",
        special_instructions: ""
      }
    },
    exam_details: [
      {
        exam_id: examId,
        exam_type: "official",
        language: "en",
        title: `BMMT ${year} ${paperType}`,
        description: `Berkeley Math Tournament ${year} ${paperType} round`
      }
    ],
    problems: [] // Will be filled with problem references
  };
}

// Generate templates for a specific year
function generateYearTemplates(year) {
  const yearDir = path.join(__dirname, `bmmt-import`, `${year}`);
  
  // Create directory structure
  if (!fs.existsSync(yearDir)) {
    fs.mkdirSync(yearDir, { recursive: true });
  }
  
  // Generate templates for each problem type
  const types = ['Individual', 'Team', 'Speed', 'Puzzle'];
  
  types.forEach(type => {
    const problems = [];
    const numProblems = type === 'Individual' ? 20 : 10; // Adjust based on actual count
    
    for (let i = 1; i <= numProblems; i++) {
      problems.push(generateProblemTemplate(year, type, i));
    }
    
    // Save problems template
    const problemsFile = path.join(yearDir, `${type.toLowerCase()}-problems.json`);
    fs.writeFileSync(problemsFile, JSON.stringify(problems, null, 2));
    console.log(`Created template: ${problemsFile}`);
  });
  
  // Generate exam template
  const examTemplate = generateExamTemplate(year);
  const examFile = path.join(yearDir, `exam-${year}.json`);
  fs.writeFileSync(examFile, JSON.stringify(examTemplate, null, 2));
  console.log(`Created exam template: ${examFile}`);
}

// Generate import script template
function generateImportScript() {
  const scriptContent = `#!/usr/bin/env node

/**
 * BMMT Import Script
 * Run this after filling in the problem templates
 */

const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'knowledge.db');

async function importYear(year) {
  const yearDir = path.join(__dirname, 'bmmt-import', String(year));
  const db = new sqlite3.Database(DB_PATH);
  
  try {
    // Begin transaction
    await new Promise((resolve, reject) => {
      db.run('BEGIN TRANSACTION', err => err ? reject(err) : resolve());
    });
    
    // Load exam data
    const examData = JSON.parse(fs.readFileSync(path.join(yearDir, \`exam-\${year}.json\`)));
    
    // Insert exam
    await new Promise((resolve, reject) => {
      db.run(
        \`INSERT INTO exam_official (id, competition_id, year, paper_type, duration_minutes, metadata)
         VALUES (?, ?, ?, ?, ?, ?)\`,
        [
          examData.exam.id,
          examData.exam.competition_id,
          examData.exam.year,
          examData.exam.paper_type,
          examData.exam.duration_minutes,
          JSON.stringify(examData.exam.metadata)
        ],
        err => err ? reject(err) : resolve()
      );
    });
    
    // Insert exam details
    for (const detail of examData.exam_details) {
      await new Promise((resolve, reject) => {
        db.run(
          \`INSERT INTO exam_details (exam_id, exam_type, language, title, description)
           VALUES (?, ?, ?, ?, ?)\`,
          [detail.exam_id, detail.exam_type, detail.language, detail.title, detail.description],
          err => err ? reject(err) : resolve()
        );
      });
    }
    
    // Load and insert problems
    const problemTypes = ['individual', 'team', 'speed', 'puzzle'];
    let questionOrder = 1;
    
    for (const type of problemTypes) {
      const problemFile = path.join(yearDir, \`\${type}-problems.json\`);
      if (fs.existsSync(problemFile)) {
        const problems = JSON.parse(fs.readFileSync(problemFile));
        
        for (const problem of problems) {
          // Insert problem
          await new Promise((resolve, reject) => {
            db.run(
              \`INSERT INTO problems (id, content, metadata, knowledge_tags, difficulty_level, category)
               VALUES (?, ?, ?, ?, ?, ?)\`,
              [
                problem.id,
                JSON.stringify(problem.content),
                JSON.stringify(problem.metadata),
                JSON.stringify(problem.knowledge_tags),
                problem.metadata.difficulty_level,
                problem.category
              ],
              err => err ? reject(err) : resolve()
            );
          });
          
          // Link problem to exam
          await new Promise((resolve, reject) => {
            db.run(
              \`INSERT INTO exam_problems (exam_id, exam_type, problem_id, question_order, section)
               VALUES (?, ?, ?, ?, ?)\`,
              [
                examData.exam.id,
                'official',
                problem.id,
                questionOrder++,
                type.charAt(0).toUpperCase() + type.slice(1)
              ],
              err => err ? reject(err) : resolve()
            );
          });
        }
      }
    }
    
    // Commit transaction
    await new Promise((resolve, reject) => {
      db.run('COMMIT', err => err ? reject(err) : resolve());
    });
    
    console.log(\`Successfully imported BMMT \${year}\`);
  } catch (error) {
    // Rollback on error
    await new Promise((resolve) => {
      db.run('ROLLBACK', () => resolve());
    });
    console.error(\`Error importing BMMT \${year}:\`, error);
  } finally {
    db.close();
  }
}

// Main execution
async function main() {
  const years = [2024, 2023, 2022, 2021]; // Add years you want to import
  
  for (const year of years) {
    await importYear(year);
  }
}

main().catch(console.error);
`;

  const scriptFile = path.join(__dirname, 'bmmt-import', 'import-bmmt.js');
  fs.writeFileSync(scriptFile, scriptContent);
  console.log(`Created import script: ${scriptFile}`);
}

// Main execution
function main() {
  const baseDir = path.join(__dirname, 'bmmt-import');
  
  // Create base directory
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  
  // Generate templates for recent years
  const years = [2024, 2023, 2022, 2021];
  
  years.forEach(year => {
    console.log(`\nGenerating templates for BMMT ${year}...`);
    generateYearTemplates(year);
  });
  
  // Generate import script
  generateImportScript();
  
  console.log('\n=== Template Generation Complete ===');
  console.log('\nNext steps:');
  console.log('1. Open the PDF files from the BMMT folder');
  console.log('2. Fill in the problem templates in bmmt-import/<year>/');
  console.log('3. For each problem, copy:');
  console.log('   - Problem description');
  console.log('   - Answer choices (if multiple choice)');
  console.log('   - Correct answer');
  console.log('   - Solution explanation');
  console.log('4. Update metadata like difficulty, topics, and techniques');
  console.log('5. Run the import script: node bmmt-import/import-bmmt.js');
  
  // Generate a sample filled problem for reference
  const sampleProblem = {
    id: uuidv4(),
    content: {
      problem: {
        description: "Find the value of $x$ if $2x + 5 = 13$.",
        images: [],
        type: "free_response"
      },
      solution: {
        answer: "4",
        explanation: "We solve the equation $2x + 5 = 13$ by first subtracting 5 from both sides to get $2x = 8$, then dividing by 2 to get $x = 4$.",
        steps: [
          { description: "Subtract 5 from both sides: $2x + 5 - 5 = 13 - 5$" },
          { description: "Simplify: $2x = 8$" },
          { description: "Divide both sides by 2: $x = 4$" }
        ]
      }
    },
    metadata: {
      source: {
        competition: "BmMT",
        year: 2024,
        round: "Individual",
        problem_number: 1,
        original_filename: "BMMT-2024_Individual_Problem.pdf"
      },
      difficulty_level: 2,
      topics: ["algebra", "linear_equations"],
      techniques: ["algebraic_manipulation"],
      time_estimate: 2,
      educational_value: {
        concepts: ["solving linear equations", "algebraic operations"],
        common_mistakes: ["forgetting to divide both sides", "arithmetic errors"],
        prerequisites: ["basic algebra", "equation solving"]
      }
    },
    knowledge_tags: ["linear_equations", "algebra_basics"],
    category: "competition"
  };
  
  const sampleFile = path.join(baseDir, 'sample-problem.json');
  fs.writeFileSync(sampleFile, JSON.stringify(sampleProblem, null, 2));
  console.log(`\nCreated sample problem: ${sampleFile}`);
}

// Run the script
main();