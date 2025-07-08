/**
 * ExamRepository.js
 * Repository for handling exam data operations
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// Database connection path
const DB_PATH = path.join(__dirname, '../../data/knowledge.db');

/**
 * Helper function to get the appropriate exam table name
 * @param {string} type - Exam type (official, mock, ai_generated)
 * @returns {string} Table name
 */
function getExamTable(type) {
  switch(type) {
    case 'mock': return 'exam_mock';
    case 'ai_generated': 
    case 'ai': return 'exam_ai_generated';
    case 'official':
    default: return 'exam_official';
  }
}

/**
 * Execute a SQL query with parameters and return a promise
 * @param {string} sql - SQL query
 * @param {Array} params - Query parameters
 * @param {string} method - Query method (all, get, run)
 * @returns {Promise} Promise resolving to query results
 */
function executeQuery(sql, params = [], method = 'all') {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH);
    db[method](sql, params, function(err, result) {
      db.close();
      if (err) return reject(err);
      resolve(method === 'run' ? this : result);
    });
  });
}

const ExamRepository = {
  /**
   * Get the count of exams matching criteria
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Count object
   */
  async getExamCount({ type = 'official', year, competitionId }) {
    const examTable = getExamTable(type);
    let sql = `SELECT COUNT(*) as count FROM ${examTable} WHERE 1=1`;
    const params = [];
    
    if (year) {
      sql += ' AND year = ?';
      params.push(year);
    }
    
    if (competitionId) {
      sql += ' AND competition_id = ?';
      params.push(competitionId);
    }
    
    const result = await executeQuery(sql, params, 'get');
    return { count: result.count };
  },

  /**
   * Get a paginated list of exams
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Paginated exams and count
   */
  async getExams({ type = 'official', page = 1, limit = 10, year, competitionId, lang = 'en' }) {
    const offset = (page - 1) * limit;
    const examTable = getExamTable(type);
    
    let sql = `
      SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
             e.total_score, e.pass_score, e.created_at, e.updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE 1=1
    `;
    
    const params = [type, lang];
    
    if (year) {
      sql += ' AND e.year = ?';
      params.push(year);
    }
    
    if (competitionId) {
      sql += ' AND e.competition_id = ?';
      params.push(competitionId);
    }
    
    sql += ' ORDER BY e.year DESC, e.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const exams = await executeQuery(sql, params);
    const countResult = await this.getExamCount({ type, year, competitionId });
    
    return {
      data: exams,
      pagination: {
        total: countResult.count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(countResult.count / limit)
      }
    };
  },

  /**
   * Get details of a specific exam
   * @param {string} id - Exam ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Exam details with sections and problems
   */
  async getExamById(id, { type = 'official', lang = 'en' }) {
    const examTable = getExamTable(type);
    
    // Get exam basic info and details
    const sql = `
      SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
             e.total_score, e.pass_score, e.created_at, e.updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE e.id = ?
    `;
    
    const exam = await executeQuery(sql, [type, lang, id], 'get');
    
    if (!exam) {
      return null;
    }
    
    // Get exam sections
    const sections = await executeQuery(
      `SELECT id, section_index, title, instructions, max_score, time_minutes
       FROM exam_sections
       WHERE exam_id = ? AND exam_type = ?
       ORDER BY section_index`,
      [id, type]
    );
    
    // Get exam problems
    const problems = await executeQuery(
      `SELECT ep.id, ep.problem_id, ep.section_id, ep.problem_index, ep.points, ep.is_bonus
       FROM exam_problems ep
       WHERE ep.exam_id = ? AND ep.exam_type = ?
       ORDER BY ep.problem_index`,
      [id, type]
    );
    
    // Organize problems by section
    const sectionsWithProblems = sections.map(section => {
      section.problems = problems.filter(p => p.section_id === section.id);
      return section;
    });
    
    exam.sections = sectionsWithProblems;
    
    // Add type-specific data if needed
    if (type === 'ai_generated' || type === 'ai') {
      const aiData = await executeQuery(
        `SELECT prompt, model_version FROM exam_ai_generated WHERE id = ?`,
        [id],
        'get'
      );
      
      if (aiData) {
        exam.prompt = aiData.prompt;
        exam.model_version = aiData.model_version;
      }
    }
    
    return exam;
  },

  /**
   * Create a new exam
   * @param {Object} examData - Exam data to insert
   * @param {Object} options - Options including exam type
   * @returns {Promise<Object>} Created exam ID
   */
  async createExam(examData, { type = 'official', userId = null }) {
    const {
      competition_id,
      year,
      paper_type,
      duration_minutes,
      total_score = 100,
      pass_score,
      title,
      description,
      sections = [],
      prompt,
      model_version
    } = examData;
    
    const examTable = getExamTable(type);
    const examId = uuidv4();
    const db = new sqlite3.Database(DB_PATH);
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Prepare SQL for exam insertion based on type
        let examSQL = '';
        let examParams = [];
        
        if (type === 'official') {
          examSQL = `
            INSERT INTO exam_official (
              id, competition_id, year, paper_type, duration_minutes, 
              total_score, pass_score, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          `;
          examParams = [
            examId, competition_id, year, paper_type, 
            duration_minutes || 60, total_score, pass_score
          ];
        } else if (type === 'mock') {
          examSQL = `
            INSERT INTO exam_mock (
              id, competition_id, year, paper_type, duration_minutes, 
              total_score, pass_score, user_id, is_public,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          `;
          examParams = [
            examId, competition_id, year, paper_type, 
            duration_minutes || 60, total_score, pass_score,
            userId, false
          ];
        } else if (type === 'ai_generated' || type === 'ai') {
          examSQL = `
            INSERT INTO exam_ai_generated (
              id, competition_id, year, paper_type, duration_minutes, 
              total_score, pass_score, prompt, model_version, user_id, is_public,
              created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          `;
          examParams = [
            examId, competition_id, year, paper_type, 
            duration_minutes || 60, total_score, pass_score,
            prompt, model_version, userId, false
          ];
        }
        
        // Insert exam
        db.run(examSQL, examParams, function(err) {
          if (err) {
            console.error('Failed to create exam:', err);
            db.run('ROLLBACK');
            db.close();
            return reject(err);
          }
          
          const detailsPromises = [];
          
          // Process English details
          if (title && title.en) {
            detailsPromises.push(
              new Promise((resolve, reject) => {
                db.run(
                  `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
                   VALUES (?, ?, ?, ?, ?)`,
                  [examId, type, 'en', title.en, description ? description.en : null],
                  (err) => err ? reject(err) : resolve()
                );
              })
            );
          }
          
          // Process Chinese details
          if (title && title.zh) {
            detailsPromises.push(
              new Promise((resolve, reject) => {
                db.run(
                  `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
                   VALUES (?, ?, ?, ?, ?)`,
                  [examId, type, 'zh', title.zh, description ? description.zh : null],
                  (err) => err ? reject(err) : resolve()
                );
              })
            );
          }
          
          // Execute details inserts
          Promise.all(detailsPromises)
            .then(() => {
              // Process sections and problems
              const sectionPromises = [];
              
              sections.forEach((section, idx) => {
                sectionPromises.push(
                  new Promise((resolve, reject) => {
                    // Insert section
                    db.run(
                      `INSERT INTO exam_sections 
                      (exam_id, exam_type, section_index, title, instructions, max_score, time_minutes)
                      VALUES (?, ?, ?, ?, ?, ?, ?)`,
                      [
                        examId, 
                        type, 
                        section.section_index || idx + 1,
                        section.title,
                        section.instructions,
                        section.max_score,
                        section.time_minutes
                      ],
                      function(err) {
                        if (err) return reject(err);
                        
                        const sectionId = this.lastID;
                        const problemPromises = [];
                        
                        // Insert problems if any
                        if (section.problems && section.problems.length > 0) {
                          section.problems.forEach((problem, pIdx) => {
                            problemPromises.push(
                              new Promise((resolve, reject) => {
                                db.run(
                                  `INSERT INTO exam_problems 
                                  (exam_id, exam_type, section_id, problem_id, problem_index, points, is_bonus)
                                  VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                  [
                                    examId,
                                    type,
                                    sectionId,
                                    problem.problem_id,
                                    problem.problem_index || pIdx + 1,
                                    problem.points || 1,
                                    problem.is_bonus || false
                                  ],
                                  (err) => err ? reject(err) : resolve()
                                );
                              })
                            );
                          });
                        }
                        
                        Promise.all(problemPromises)
                          .then(() => resolve())
                          .catch(err => reject(err));
                      }
                    );
                  })
                );
              });
              
              Promise.all(sectionPromises)
                .then(() => {
                  db.run('COMMIT');
                  db.close();
                  resolve({ id: examId });
                })
                .catch(err => {
                  console.error('Failed to create exam sections or problems:', err);
                  db.run('ROLLBACK');
                  db.close();
                  reject(err);
                });
            })
            .catch(err => {
              console.error('Failed to create exam details:', err);
              db.run('ROLLBACK');
              db.close();
              reject(err);
            });
        });
      });
    });
  },

  /**
   * Update an existing exam
   * @param {string} id - Exam ID to update
   * @param {Object} examData - Updated exam data
   * @param {Object} options - Options including exam type
   * @returns {Promise<Object>} Updated exam info
   */
  async updateExam(id, examData, { type = 'official' }) {
    const {
      competition_id,
      year,
      paper_type,
      duration_minutes,
      total_score,
      pass_score,
      title,
      description,
      prompt,
      model_version
    } = examData;
    
    const examTable = getExamTable(type);
    const db = new sqlite3.Database(DB_PATH);
    
    return new Promise((resolve, reject) => {
      // Check if exam exists
      db.get(`SELECT id FROM ${examTable} WHERE id = ?`, [id], (err, row) => {
        if (err) {
          db.close();
          return reject(err);
        }
        
        if (!row) {
          db.close();
          return reject(new Error('Exam not found'));
        }
        
        db.serialize(() => {
          db.run('BEGIN TRANSACTION');
          
          // Build update SQL
          const updates = [];
          const params = [];
          
          if (competition_id !== undefined) {
            updates.push('competition_id = ?');
            params.push(competition_id);
          }
          
          if (year !== undefined) {
            updates.push('year = ?');
            params.push(year);
          }
          
          if (paper_type !== undefined) {
            updates.push('paper_type = ?');
            params.push(paper_type);
          }
          
          if (duration_minutes !== undefined) {
            updates.push('duration_minutes = ?');
            params.push(duration_minutes);
          }
          
          if (total_score !== undefined) {
            updates.push('total_score = ?');
            params.push(total_score);
          }
          
          if (pass_score !== undefined) {
            updates.push('pass_score = ?');
            params.push(pass_score);
          }
          
          // AI exam specific fields
          if (type === 'ai_generated' || type === 'ai') {
            if (prompt !== undefined) {
              updates.push('prompt = ?');
              params.push(prompt);
            }
            
            if (model_version !== undefined) {
              updates.push('model_version = ?');
              params.push(model_version);
            }
          }
          
          updates.push('updated_at = datetime("now")');
          params.push(id);
          
          // Update exam if there are fields to update
          if (updates.length > 1) { // At least updated_at
            const sql = `UPDATE ${examTable} SET ${updates.join(', ')} WHERE id = ?`;
            
            db.run(sql, params, function(err) {
              if (err) {
                console.error('Failed to update exam:', err);
                db.run('ROLLBACK');
                db.close();
                return reject(err);
              }
              
              updateDetails();
            });
          } else {
            // No basic info to update, process details
            updateDetails();
          }
          
          // Update exam details
          function updateDetails() {
            const detailsPromises = [];
            
            // Update English details
            if (title && title.en !== undefined) {
              detailsPromises.push(
                new Promise((resolve, reject) => {
                  db.get(`SELECT 1 FROM exam_details WHERE exam_id = ? AND exam_type = ? AND language = ?`, 
                    [id, type, 'en'], (err, row) => {
                      if (err) return reject(err);
                      
                      if (row) {
                        // Update existing
                        db.run(
                          `UPDATE exam_details SET title = ?, description = ? 
                           WHERE exam_id = ? AND exam_type = ? AND language = ?`,
                          [title.en, description ? description.en : null, id, type, 'en'],
                          (err) => err ? reject(err) : resolve()
                        );
                      } else {
                        // Insert new
                        db.run(
                          `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
                           VALUES (?, ?, ?, ?, ?)`,
                          [id, type, 'en', title.en, description ? description.en : null],
                          (err) => err ? reject(err) : resolve()
                        );
                      }
                    });
                })
              );
            }
            
            // Update Chinese details
            if (title && title.zh !== undefined) {
              detailsPromises.push(
                new Promise((resolve, reject) => {
                  db.get(`SELECT 1 FROM exam_details WHERE exam_id = ? AND exam_type = ? AND language = ?`, 
                    [id, type, 'zh'], (err, row) => {
                      if (err) return reject(err);
                      
                      if (row) {
                        // Update existing
                        db.run(
                          `UPDATE exam_details SET title = ?, description = ? 
                           WHERE exam_id = ? AND exam_type = ? AND language = ?`,
                          [title.zh, description ? description.zh : null, id, type, 'zh'],
                          (err) => err ? reject(err) : resolve()
                        );
                      } else {
                        // Insert new
                        db.run(
                          `INSERT INTO exam_details (exam_id, exam_type, language, title, description)
                           VALUES (?, ?, ?, ?, ?)`,
                          [id, type, 'zh', title.zh, description ? description.zh : null],
                          (err) => err ? reject(err) : resolve()
                        );
                      }
                    });
                })
              );
            }
            
            // Execute details updates
            if (detailsPromises.length > 0) {
              Promise.all(detailsPromises)
                .then(() => {
                  db.run('COMMIT');
                  db.close();
                  resolve({ id });
                })
                .catch(err => {
                  console.error('Failed to update exam details:', err);
                  db.run('ROLLBACK');
                  db.close();
                  reject(err);
                });
            } else {
              db.run('COMMIT');
              db.close();
              resolve({ id });
            }
          }
        });
      });
    });
  },

  /**
   * Delete an exam and related data
   * @param {string} id - Exam ID to delete
   * @param {Object} options - Options including exam type
   * @returns {Promise<Object>} Result with ID of deleted exam
   */
  async deleteExam(id, { type = 'official' }) {
    const examTable = getExamTable(type);
    const db = new sqlite3.Database(DB_PATH);
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Delete exam problems
        db.run(`DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = ?`, 
          [id, type], function(err) {
            if (err) {
              console.error('Failed to delete exam problems:', err);
              db.run('ROLLBACK');
              db.close();
              return reject(err);
            }
            
            // Delete exam sections
            db.run(`DELETE FROM exam_sections WHERE exam_id = ? AND exam_type = ?`, 
              [id, type], function(err) {
                if (err) {
                  console.error('Failed to delete exam sections:', err);
                  db.run('ROLLBACK');
                  db.close();
                  return reject(err);
                }
                
                // Delete exam details
                db.run(`DELETE FROM exam_details WHERE exam_id = ? AND exam_type = ?`, 
                  [id, type], function(err) {
                    if (err) {
                      console.error('Failed to delete exam details:', err);
                      db.run('ROLLBACK');
                      db.close();
                      return reject(err);
                    }
                    
                    // Delete exam
                    db.run(`DELETE FROM ${examTable} WHERE id = ?`, 
                      [id], function(err) {
                        if (err) {
                          console.error('Failed to delete exam:', err);
                          db.run('ROLLBACK');
                          db.close();
                          return reject(err);
                        }
                        
                        if (this.changes === 0) {
                          db.run('ROLLBACK');
                          db.close();
                          return reject(new Error('Exam not found'));
                        }
                        
                        db.run('COMMIT');
                        db.close();
                        resolve({ id });
                      });
                  });
              });
          });
      });
    });
  },

  /**
   * Get exams by competition ID
   * @param {string} competitionId - Competition ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Exams for the competition
   */
  async getExamsByCompetition(competitionId, { type = 'official', year, lang = 'en' }) {
    const examTable = getExamTable(type);
    
    let sql = `
      SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
             e.total_score, e.pass_score, e.created_at, e.updated_at,
             ed.title, ed.description
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      WHERE e.competition_id = ?
    `;
    
    const params = [type, lang, competitionId];
    
    if (year) {
      sql += ' AND e.year = ?';
      params.push(year);
    }
    
    sql += ' ORDER BY e.year DESC, e.created_at DESC';
    
    return executeQuery(sql, params);
  },

  /**
   * Get exams by year
   * @param {string} year - Year to filter by
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Exams for the year
   */
  async getExamsByYear(year, { type = 'official', lang = 'en' }) {
    const examTable = getExamTable(type);
    
    const sql = `
      SELECT e.id, e.competition_id, e.year, e.paper_type, e.duration_minutes,
             e.total_score, e.pass_score, e.created_at, e.updated_at,
             ed.title, ed.description,
             c.name as competition_name
      FROM ${examTable} e
      LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = ? AND ed.language = ?
      LEFT JOIN competitions c ON e.competition_id = c.id
      WHERE e.year = ?
      ORDER BY e.created_at DESC
    `;
    
    return executeQuery(sql, [type, lang, year]);
  },

  /**
   * Get all years that have exams
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Distinct years
   */
  async getExamYears({ type = 'official', competitionId }) {
    const examTable = getExamTable(type);
    
    let sql = `SELECT DISTINCT year FROM ${examTable} WHERE 1=1`;
    const params = [];
    
    if (competitionId) {
      sql += ' AND competition_id = ?';
      params.push(competitionId);
    }
    
    sql += ' ORDER BY year DESC';
    
    const years = await executeQuery(sql, params);
    return years.map(y => y.year);
  }
};

module.exports = ExamRepository;