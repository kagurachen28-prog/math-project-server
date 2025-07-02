#!/usr/bin/env node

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
    const examData = JSON.parse(fs.readFileSync(path.join(yearDir, `exam-${year}.json`)));
    
    // Insert exam
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO exam_official (id, competition_id, year, paper_type, duration_minutes, metadata)
         VALUES (?, ?, ?, ?, ?, ?)`,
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
          `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
           VALUES (?, ?, ?, ?, ?)`,
          [detail.exam_id, detail.exam_type, detail.language, detail.title, detail.description],
          err => err ? reject(err) : resolve()
        );
      });
    }
    
    // Load and insert problems
    const problemTypes = ['individual', 'team', 'speed', 'puzzle'];
    let questionOrder = 1;
    
    for (const type of problemTypes) {
      const problemFile = path.join(yearDir, `${type}-problems.json`);
      if (fs.existsSync(problemFile)) {
        const problems = JSON.parse(fs.readFileSync(problemFile));
        
        for (const problem of problems) {
          // Insert problem
          await new Promise((resolve, reject) => {
            db.run(
              `INSERT INTO problems (id, content, metadata, knowledge_tags, difficulty_level, category)
               VALUES (?, ?, ?, ?, ?, ?)`,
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
              `INSERT INTO exam_problems (exam_id, exam_type, problem_id, question_order, section)
               VALUES (?, ?, ?, ?, ?)`,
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
    
    console.log(`Successfully imported BMMT ${year}`);
  } catch (error) {
    // Rollback on error
    await new Promise((resolve) => {
      db.run('ROLLBACK', () => resolve());
    });
    console.error(`Error importing BMMT ${year}:`, error);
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
