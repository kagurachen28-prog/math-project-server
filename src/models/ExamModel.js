const db = require('../data/db');
const { v4: uuidv4 } = require('uuid');

class ExamModel {
  /**
   * Get a list of official exams with optional filtering
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Array>} Array of exam objects
   */
  static async getOfficialExams(filters = {}) {
    let query = `
      SELECT o.*, cd.title as competition_name, cd.description 
      FROM exam_official o
      LEFT JOIN competitions c ON o.competition_id = c.id
      LEFT JOIN competitions_details cd ON o.competition_id = cd.competition_id 
    `;
    
    const whereConditions = [];
    const params = [];
    
    if (filters.competition_id) {
      whereConditions.push('o.competition_id = ?');
      params.push(filters.competition_id);
    }
    
    if (filters.year) {
      whereConditions.push('o.year = ?');
      params.push(filters.year);
    }
    
    if (filters.is_archived !== undefined) {
      whereConditions.push('o.is_archived = ?');
      params.push(filters.is_archived ? 1 : 0);
    }
    
    if (filters.language) {
      whereConditions.push('cd.lang_code = ?');
      params.push(filters.language);
    } else {
      whereConditions.push('cd.lang_code = ?');
      params.push('en');
    }
    
    if (whereConditions.length) {
      query += ' WHERE ' + whereConditions.join(' AND ');
    }
    
    query += ' ORDER BY o.year DESC, o.paper_type ASC';
    
    return new Promise((resolve, reject) => {
      db.all(query, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }
  
  /**
   * Get a single official exam by ID
   * @param {string} id - Exam ID
   * @param {string} language - Preferred language (en/zh)
   * @returns {Promise<Object>} Exam object
   */
  static async getOfficialExamById(id, language = 'en') {
    const query = `
      SELECT o.*, cd.title as competition_name, cd.description 
      FROM exam_official o
      LEFT JOIN competitions c ON o.competition_id = c.id
      LEFT JOIN competitions_details cd ON o.competition_id = cd.competition_id AND cd.lang_code = ?
      WHERE o.id = ?
    `;
    
    return new Promise((resolve, reject) => {
      db.get(query, [language, id], (err, exam) => {
        if (err) return reject(err);
        if (!exam) return resolve(null);
        
        // Get problems associated with this exam
        const problemsQuery = `
          SELECT p.*, ep.problem_index, ep.points 
          FROM exam_problems ep
          JOIN problems p ON ep.problem_id = p.id
          WHERE ep.exam_id = ? AND ep.exam_type = 'official'
          ORDER BY ep.problem_index
        `;
        
        db.all(problemsQuery, [id], (err, problems) => {
          if (err) return reject(err);
          exam.problems = problems || [];
          resolve(exam);
        });
      });
    });
  }
  
  /**
   * Create a new official exam
   * @param {Object} examData - Exam data
   * @returns {Promise<Object>} Created exam
   */
  static async createOfficialExam(examData) {
    const examId = uuidv4();
    const {
      competition_id,
      year,
      paper_type,
      duration_minutes,
      question_count,
      total_score = 100,
      pass_score,
      title,
      description,
      language = 'en',
      metadata = {}
    } = examData;
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Insert exam record
        db.run(
          `INSERT INTO exam_official 
          (id, competition_id, year, paper_type, duration_minutes, question_count, 
           total_score, pass_score, metadata) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [examId, competition_id, year, paper_type, duration_minutes, question_count,
           total_score, pass_score, JSON.stringify(metadata)],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Insert exam details
            db.run(
              `INSERT INTO exam_details 
              (exam_id, exam_type, language, title, description) 
              VALUES (?, ?, ?, ?, ?)`,
              [examId, 'official', language, title, description],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                db.run('COMMIT', function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  resolve({ id: examId, ...examData });
                });
              }
            );
          }
        );
      });
    });
  }
  
  /**
   * Get a list of mock exams with optional filtering
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Array>} Array of exam objects
   */
  static async getMockExams(filters = {}) {
    let query = `
      SELECT m.*, c.name as competition_name, d.title, d.description,
             u.username as creator_name
      FROM exam_mock m
      LEFT JOIN competitions c ON m.competition_id = c.id
      LEFT JOIN exam_details d ON m.id = d.exam_id AND d.exam_type = 'mock'
      LEFT JOIN users u ON m.user_id = u.id
    `;
    
    const whereConditions = [];
    const params = [];
    
    if (filters.competition_id) {
      whereConditions.push('m.competition_id = ?');
      params.push(filters.competition_id);
    }
    
    if (filters.year) {
      whereConditions.push('m.year = ?');
      params.push(filters.year);
    }
    
    if (filters.user_id) {
      whereConditions.push('m.user_id = ?');
      params.push(filters.user_id);
    }
    
    if (filters.is_public !== undefined) {
      whereConditions.push('m.is_public = ?');
      params.push(filters.is_public ? 1 : 0);
    }
    
    if (filters.language) {
      whereConditions.push('d.language = ?');
      params.push(filters.language);
    } else {
      whereConditions.push('d.language = ?');
      params.push('en');
    }
    
    if (whereConditions.length) {
      query += ' WHERE ' + whereConditions.join(' AND ');
    }
    
    query += ' ORDER BY m.created_at DESC';
    
    return new Promise((resolve, reject) => {
      db.all(query, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }
  
  /**
   * Create a new mock exam
   * @param {Object} examData - Exam data
   * @returns {Promise<Object>} Created exam
   */
  static async createMockExam(examData) {
    const examId = uuidv4();
    const {
      competition_id,
      year,
      title,
      duration_minutes,
      question_count,
      total_score = 100,
      pass_score,
      description,
      user_id,
      is_public = false,
      language = 'en',
      metadata = {}
    } = examData;
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Insert exam record
        db.run(
          `INSERT INTO exam_mock 
          (id, competition_id, year, title, duration_minutes, question_count, 
           total_score, pass_score, user_id, is_public, metadata) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [examId, competition_id, year, title, duration_minutes, question_count,
           total_score, pass_score, user_id, is_public ? 1 : 0, JSON.stringify(metadata)],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Insert exam details
            db.run(
              `INSERT INTO exam_details 
              (exam_id, exam_type, language, title, description) 
              VALUES (?, ?, ?, ?, ?)`,
              [examId, 'mock', language, title, description],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                db.run('COMMIT', function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  resolve({ id: examId, ...examData });
                });
              }
            );
          }
        );
      });
    });
  }
  
  /**
   * Get a list of AI-generated exams with optional filtering
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Array>} Array of exam objects
   */
  static async getAIGeneratedExams(filters = {}) {
    let query = `
      SELECT a.*, c.name as competition_name, d.title, d.description,
             u.username as creator_name
      FROM exam_ai_generated a
      LEFT JOIN competitions c ON a.competition_id = c.id
      LEFT JOIN exam_details d ON a.id = d.exam_id AND d.exam_type = 'ai_generated'
      LEFT JOIN users u ON a.user_id = u.id
    `;
    
    const whereConditions = [];
    const params = [];
    
    if (filters.competition_id) {
      whereConditions.push('a.competition_id = ?');
      params.push(filters.competition_id);
    }
    
    if (filters.year) {
      whereConditions.push('a.year = ?');
      params.push(filters.year);
    }
    
    if (filters.user_id) {
      whereConditions.push('a.user_id = ?');
      params.push(filters.user_id);
    }
    
    if (filters.is_public !== undefined) {
      whereConditions.push('a.is_public = ?');
      params.push(filters.is_public ? 1 : 0);
    }
    
    if (filters.language) {
      whereConditions.push('d.language = ?');
      params.push(filters.language);
    } else {
      whereConditions.push('d.language = ?');
      params.push('en');
    }
    
    if (whereConditions.length) {
      query += ' WHERE ' + whereConditions.join(' AND ');
    }
    
    query += ' ORDER BY a.created_at DESC';
    
    return new Promise((resolve, reject) => {
      db.all(query, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  }
  
  /**
   * Create a new AI-generated exam
   * @param {Object} examData - Exam data
   * @returns {Promise<Object>} Created exam
   */
  static async createAIGeneratedExam(examData) {
    const examId = uuidv4();
    const {
      competition_id,
      year,
      title,
      duration_minutes,
      question_count,
      total_score = 100,
      pass_score,
      description,
      prompt,
      model_version,
      user_id,
      is_public = false,
      language = 'en',
      metadata = {}
    } = examData;
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Insert exam record
        db.run(
          `INSERT INTO exam_ai_generated 
          (id, competition_id, year, title, duration_minutes, question_count, 
           total_score, pass_score, prompt, model_version, user_id, is_public, metadata) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [examId, competition_id, year, title, duration_minutes, question_count,
           total_score, pass_score, prompt, model_version, user_id, is_public ? 1 : 0, JSON.stringify(metadata)],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Insert exam details
            db.run(
              `INSERT INTO exam_details 
              (exam_id, exam_type, language, title, description) 
              VALUES (?, ?, ?, ?, ?)`,
              [examId, 'ai_generated', language, title, description],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                db.run('COMMIT', function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  resolve({ id: examId, ...examData });
                });
              }
            );
          }
        );
      });
    });
  }
  
  /**
   * Add problems to an exam
   * @param {string} examId - Exam ID
   * @param {string} examType - Exam type ('official', 'mock', 'ai_generated')
   * @param {Array} problems - Array of problem IDs with indices
   * @returns {Promise<boolean>} Success status
   */
  static async addProblemsToExam(examId, examType, problems) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Clear existing problems for this exam
        db.run(
          `DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = ?`,
          [examId, examType],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Prepare statement for inserting problems
            const stmt = db.prepare(
              `INSERT INTO exam_problems 
              (exam_id, exam_type, problem_id, problem_index, points) 
              VALUES (?, ?, ?, ?, ?)`
            );
            
            // Insert each problem
            try {
              for (const prob of problems) {
                stmt.run(
                  examId, 
                  examType, 
                  prob.problem_id, 
                  prob.problem_index, 
                  prob.points || 1
                );
              }
              
              stmt.finalize();
              
              // Update question count
              db.run(
                `UPDATE ${examType === 'official' ? 'exam_official' : 
                          examType === 'mock' ? 'exam_mock' : 'exam_ai_generated'} 
                 SET question_count = ? WHERE id = ?`,
                [problems.length, examId],
                function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  
                  db.run('COMMIT', function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    resolve(true);
                  });
                }
              );
            } catch (err) {
              stmt.finalize();
              db.run('ROLLBACK');
              return reject(err);
            }
          }
        );
      });
    });
  }

  /**
   * Get statistics for exams of a specific type with optional filtering
   * @param {string} examType - Exam type ('official', 'mock', 'ai_generated')
   * @param {Object} filters - Filter criteria (competition_id, year)
   * @returns {Promise<Object>} Statistics object with counts
   */
  static async getExamStats(examType, filters = {}) {
    if (!['official', 'mock', 'ai_generated'].includes(examType)) {
      throw new Error('Invalid exam type');
    }
    
    const tableName = `exam_${examType}`;
    const whereConditions = [];
    const params = [];
    
    if (filters.competition_id) {
      whereConditions.push(`competition_id = ?`);
      params.push(filters.competition_id);
    }
    
    if (filters.year) {
      whereConditions.push(`year = ?`);
      params.push(filters.year);
    }
    
    const whereClause = whereConditions.length 
      ? ` WHERE ${whereConditions.join(' AND ')}` 
      : '';
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        // Get total count
        const totalQuery = `SELECT COUNT(*) as total FROM ${tableName}${whereClause}`;
        
        db.get(totalQuery, params, (err, totalRow) => {
          if (err) return reject(err);
          
          const stats = {
            total: totalRow.total,
            byCompetition: {},
            byYear: {}
          };
          
          // Get count by competition
          const competitionQuery = `
            SELECT competition_id, COUNT(*) as count 
            FROM ${tableName}
            ${whereClause}
            GROUP BY competition_id
          `;
          
          db.all(competitionQuery, params, (err, compRows) => {
            if (err) return reject(err);
            
            compRows.forEach(row => {
              if (row.competition_id) {
                stats.byCompetition[row.competition_id] = row.count;
              }
            });
            
            // Get count by year
            const yearQuery = `
              SELECT year, COUNT(*) as count 
              FROM ${tableName}
              ${whereClause}
              GROUP BY year
              ORDER BY year DESC
            `;
            
            db.all(yearQuery, params, (err, yearRows) => {
              if (err) return reject(err);
              
              yearRows.forEach(row => {
                if (row.year) {
                  stats.byYear[row.year] = row.count;
                }
              });
              
              resolve(stats);
            });
          });
        });
      });
    });
  }

  /**
   * Update an official exam
   * @param {string} id - Exam ID
   * @param {Object} examData - Updated exam data
   * @returns {Promise<Object>} Updated exam
   */
  static async updateOfficialExam(id, examData) {
    const {
      competition_id,
      year,
      paper_type,
      duration_minutes,
      question_count,
      total_score,
      pass_score,
      title,
      description,
      language,
      is_archived,
      metadata
    } = examData;
    
    const updates = [];
    const params = [];
    
    // Build the SET clause dynamically based on provided fields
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
    
    if (question_count !== undefined) {
      updates.push('question_count = ?');
      params.push(question_count);
    }
    
    if (total_score !== undefined) {
      updates.push('total_score = ?');
      params.push(total_score);
    }
    
    if (pass_score !== undefined) {
      updates.push('pass_score = ?');
      params.push(pass_score);
    }
    
    if (is_archived !== undefined) {
      updates.push('is_archived = ?');
      params.push(is_archived ? 1 : 0);
    }
    
    if (metadata !== undefined) {
      updates.push('metadata = ?');
      params.push(JSON.stringify(metadata));
    }
    
    // Only update if there are fields to update
    if (updates.length === 0) {
      return this.getOfficialExamById(id);
    }
    
    updates.push('updated_at = datetime("now")');
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Update exam record
        const updateQuery = `UPDATE exam_official SET ${updates.join(', ')} WHERE id = ?`;
        params.push(id);
        
        db.run(updateQuery, params, function(err) {
          if (err) {
            db.run('ROLLBACK');
            return reject(err);
          }
          
          // Update exam details if title or description are provided
          if (title !== undefined || description !== undefined) {
            const detailUpdates = [];
            const detailParams = [];
            
            if (title !== undefined) {
              detailUpdates.push('title = ?');
              detailParams.push(title);
            }
            
            if (description !== undefined) {
              detailUpdates.push('description = ?');
              detailParams.push(description);
            }
            
            // Only proceed with detail update if there are fields to update
            if (detailUpdates.length > 0) {
              const detailLang = language || 'en';
              
              const detailQuery = `
                UPDATE exam_details 
                SET ${detailUpdates.join(', ')} 
                WHERE exam_id = ? AND exam_type = 'official' AND language = ?
              `;
              detailParams.push(id, detailLang);
              
              db.run(detailQuery, detailParams, function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                db.run('COMMIT', async function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  
                  try {
                    const updatedExam = await ExamModel.getOfficialExamById(id);
                    resolve(updatedExam);
                  } catch (err) {
                    reject(err);
                  }
                });
              });
            } else {
              db.run('COMMIT', async function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                try {
                  const updatedExam = await ExamModel.getOfficialExamById(id);
                  resolve(updatedExam);
                } catch (err) {
                  reject(err);
                }
              });
            }
          } else {
            db.run('COMMIT', async function(err) {
              if (err) {
                db.run('ROLLBACK');
                return reject(err);
              }
              
              try {
                const updatedExam = await ExamModel.getOfficialExamById(id);
                resolve(updatedExam);
              } catch (err) {
                reject(err);
              }
            });
          }
        });
      });
    });
  }
  
  /**
   * Update a mock exam
   * @param {string} id - Exam ID
   * @param {Object} examData - Updated exam data
   * @returns {Promise<Object>} Updated exam
   */
  static async updateMockExam(id, examData) {
    const {
      competition_id,
      year,
      duration_minutes,
      question_count,
      total_score,
      pass_score,
      title,
      description,
      language,
      is_public,
      metadata
    } = examData;
    
    const updates = [];
    const params = [];
    
    // Build the SET clause dynamically based on provided fields
    if (competition_id !== undefined) {
      updates.push('competition_id = ?');
      params.push(competition_id);
    }
    
    if (year !== undefined) {
      updates.push('year = ?');
      params.push(year);
    }
    
    if (duration_minutes !== undefined) {
      updates.push('duration_minutes = ?');
      params.push(duration_minutes);
    }
    
    if (question_count !== undefined) {
      updates.push('question_count = ?');
      params.push(question_count);
    }
    
    if (total_score !== undefined) {
      updates.push('total_score = ?');
      params.push(total_score);
    }
    
    if (pass_score !== undefined) {
      updates.push('pass_score = ?');
      params.push(pass_score);
    }
    
    if (is_public !== undefined) {
      updates.push('is_public = ?');
      params.push(is_public ? 1 : 0);
    }
    
    if (title !== undefined) {
      updates.push('title = ?');
      params.push(title);
    }
    
    if (metadata !== undefined) {
      updates.push('metadata = ?');
      params.push(JSON.stringify(metadata));
    }
    
    // Only update if there are fields to update
    if (updates.length === 0) {
      return this.getMockExamById(id);
    }
    
    updates.push('updated_at = datetime("now")');
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Update exam record
        const updateQuery = `UPDATE exam_mock SET ${updates.join(', ')} WHERE id = ?`;
        params.push(id);
        
        db.run(updateQuery, params, function(err) {
          if (err) {
            db.run('ROLLBACK');
            return reject(err);
          }
          
          // Update exam details if description is provided
          if (description !== undefined) {
            const detailLang = language || 'en';
            
            const detailQuery = `
              UPDATE exam_details 
              SET description = ? 
              WHERE exam_id = ? AND exam_type = 'mock' AND language = ?
            `;
            
            db.run(detailQuery, [description, id, detailLang], function(err) {
              if (err) {
                db.run('ROLLBACK');
                return reject(err);
              }
              
              db.run('COMMIT', async function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                try {
                  const updatedExam = await ExamModel.getMockExamById(id);
                  resolve(updatedExam);
                } catch (err) {
                  reject(err);
                }
              });
            });
          } else {
            db.run('COMMIT', async function(err) {
              if (err) {
                db.run('ROLLBACK');
                return reject(err);
              }
              
              try {
                const updatedExam = await ExamModel.getMockExamById(id);
                resolve(updatedExam);
              } catch (err) {
                reject(err);
              }
            });
          }
        });
      });
    });
  }
  
  /**
   * Update an AI-generated exam
   * @param {string} id - Exam ID
   * @param {Object} examData - Updated exam data
   * @returns {Promise<Object>} Updated exam
   */
  static async updateAIGeneratedExam(id, examData) {
    const {
      competition_id,
      year,
      duration_minutes,
      question_count,
      total_score,
      pass_score,
      title,
      description,
      prompt,
      model_version,
      language,
      is_public,
      metadata
    } = examData;
    
    const updates = [];
    const params = [];
    
    // Build the SET clause dynamically based on provided fields
    if (competition_id !== undefined) {
      updates.push('competition_id = ?');
      params.push(competition_id);
    }
    
    if (year !== undefined) {
      updates.push('year = ?');
      params.push(year);
    }
    
    if (duration_minutes !== undefined) {
      updates.push('duration_minutes = ?');
      params.push(duration_minutes);
    }
    
    if (question_count !== undefined) {
      updates.push('question_count = ?');
      params.push(question_count);
    }
    
    if (total_score !== undefined) {
      updates.push('total_score = ?');
      params.push(total_score);
    }
    
    if (pass_score !== undefined) {
      updates.push('pass_score = ?');
      params.push(pass_score);
    }
    
    if (prompt !== undefined) {
      updates.push('prompt = ?');
      params.push(prompt);
    }
    
    if (model_version !== undefined) {
      updates.push('model_version = ?');
      params.push(model_version);
    }
    
    if (is_public !== undefined) {
      updates.push('is_public = ?');
      params.push(is_public ? 1 : 0);
    }
    
    if (title !== undefined) {
      updates.push('title = ?');
      params.push(title);
    }
    
    if (metadata !== undefined) {
      updates.push('metadata = ?');
      params.push(JSON.stringify(metadata));
    }
    
    // Only update if there are fields to update
    if (updates.length === 0) {
      return this.getAIGeneratedExamById(id);
    }
    
    updates.push('updated_at = datetime("now")');
    
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Update exam record
        const updateQuery = `UPDATE exam_ai_generated SET ${updates.join(', ')} WHERE id = ?`;
        params.push(id);
        
        db.run(updateQuery, params, function(err) {
          if (err) {
            db.run('ROLLBACK');
            return reject(err);
          }
          
          // Update exam details if description is provided
          if (description !== undefined) {
            const detailLang = language || 'en';
            
            const detailQuery = `
              UPDATE exam_details 
              SET description = ? 
              WHERE exam_id = ? AND exam_type = 'ai_generated' AND language = ?
            `;
            
            db.run(detailQuery, [description, id, detailLang], function(err) {
              if (err) {
                db.run('ROLLBACK');
                return reject(err);
              }
              
              db.run('COMMIT', async function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                try {
                  const updatedExam = await ExamModel.getAIGeneratedExamById(id);
                  resolve(updatedExam);
                } catch (err) {
                  reject(err);
                }
              });
            });
          } else {
            db.run('COMMIT', async function(err) {
              if (err) {
                db.run('ROLLBACK');
                return reject(err);
              }
              
              try {
                const updatedExam = await ExamModel.getAIGeneratedExamById(id);
                resolve(updatedExam);
              } catch (err) {
                reject(err);
              }
            });
          }
        });
      });
    });
  }
  
  /**
   * Update visibility of a mock exam
   * @param {string} id - Exam ID
   * @param {boolean} isPublic - Whether the exam should be public
   * @returns {Promise<boolean>} Success status
   */
  static async updateMockExamVisibility(id, isPublic) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE exam_mock SET is_public = ?, updated_at = datetime("now") WHERE id = ?`,
        [isPublic ? 1 : 0, id],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }
  
  /**
   * Update visibility of an AI-generated exam
   * @param {string} id - Exam ID
   * @param {boolean} isPublic - Whether the exam should be public
   * @returns {Promise<boolean>} Success status
   */
  static async updateAIGeneratedExamVisibility(id, isPublic) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE exam_ai_generated SET is_public = ?, updated_at = datetime("now") WHERE id = ?`,
        [isPublic ? 1 : 0, id],
        function(err) {
          if (err) return reject(err);
          resolve(this.changes > 0);
        }
      );
    });
  }
  
  /**
   * Delete an official exam
   * @param {string} id - Exam ID
   * @returns {Promise<boolean>} Success status
   */
  static async deleteOfficialExam(id) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Delete associated exam problems
        db.run(
          `DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = 'official'`,
          [id],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Delete associated exam details
            db.run(
              `DELETE FROM exam_details WHERE exam_id = ? AND exam_type = 'official'`,
              [id],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                // Delete the exam itself
                db.run(
                  `DELETE FROM exam_official WHERE id = ?`,
                  [id],
                  function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    db.run('COMMIT', function(err) {
                      if (err) {
                        db.run('ROLLBACK');
                        return reject(err);
                      }
                      resolve(true);
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  }
  
  /**
   * Delete a mock exam
   * @param {string} id - Exam ID
   * @returns {Promise<boolean>} Success status
   */
  static async deleteMockExam(id) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Delete associated exam problems
        db.run(
          `DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = 'mock'`,
          [id],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Delete associated exam details
            db.run(
              `DELETE FROM exam_details WHERE exam_id = ? AND exam_type = 'mock'`,
              [id],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                // Delete the exam itself
                db.run(
                  `DELETE FROM exam_mock WHERE id = ?`,
                  [id],
                  function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    db.run('COMMIT', function(err) {
                      if (err) {
                        db.run('ROLLBACK');
                        return reject(err);
                      }
                      resolve(true);
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  }
  
  /**
   * Delete an AI-generated exam
   * @param {string} id - Exam ID
   * @returns {Promise<boolean>} Success status
   */
  static async deleteAIGeneratedExam(id) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Delete associated exam problems
        db.run(
          `DELETE FROM exam_problems WHERE exam_id = ? AND exam_type = 'ai_generated'`,
          [id],
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              return reject(err);
            }
            
            // Delete associated exam details
            db.run(
              `DELETE FROM exam_details WHERE exam_id = ? AND exam_type = 'ai_generated'`,
              [id],
              function(err) {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                // Delete the exam itself
                db.run(
                  `DELETE FROM exam_ai_generated WHERE id = ?`,
                  [id],
                  function(err) {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    
                    db.run('COMMIT', function(err) {
                      if (err) {
                        db.run('ROLLBACK');
                        return reject(err);
                      }
                      resolve(true);
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  }
}

/**
 * Create exam tables if they don't exist
 * @param {Object} database - Database connection
 * @returns {Promise<boolean>} Success status
 */
ExamModel.createExamTablesIfNotExist = function(database = db) {
  return new Promise((resolve, reject) => {
    database.serialize(() => {
      database.run('BEGIN TRANSACTION');
      
      // Create exam_official table
      database.run(`
        CREATE TABLE IF NOT EXISTS exam_official (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          competition_id INTEGER,
          year INTEGER,
          month INTEGER,
          day INTEGER,
          title TEXT,
          paper_type TEXT,
          duration_minutes INTEGER,
          question_count INTEGER,
          total_score INTEGER DEFAULT 100,
          pass_score INTEGER,
          is_archived INTEGER DEFAULT 0,
          metadata TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (competition_id) REFERENCES competitions(id)
        )
      `, function(err) {
        if (err) {
          database.run('ROLLBACK');
          return reject(err);
        }
        
        // Create exam_mock table
        database.run(`
          CREATE TABLE IF NOT EXISTS exam_mock (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            competition_id INTEGER,
            year INTEGER,
            month INTEGER,
            day INTEGER,
            title TEXT,
            duration_minutes INTEGER,
            question_count INTEGER,
            total_score INTEGER DEFAULT 100,
            pass_score INTEGER,
            creator_id INTEGER,
            is_public INTEGER DEFAULT 0,
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (competition_id) REFERENCES competitions(id)
          )
        `, function(err) {
          if (err) {
            database.run('ROLLBACK');
            return reject(err);
          }
          
          // Create exam_ai_generated table
          database.run(`
            CREATE TABLE IF NOT EXISTS exam_ai_generated (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              competition_id INTEGER,
              year INTEGER,
              month INTEGER,
              day INTEGER,
              title TEXT,
              duration_minutes INTEGER,
              question_count INTEGER,
              total_score INTEGER DEFAULT 100,
              pass_score INTEGER,
              creator_id INTEGER,
              is_public INTEGER DEFAULT 0,
              model_version TEXT,
              prompt TEXT,
              metadata TEXT,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (competition_id) REFERENCES competitions(id)
            )
          `, function(err) {
            if (err) {
              database.run('ROLLBACK');
              return reject(err);
            }
            
            database.run('COMMIT', function(err) {
              if (err) {
                database.run('ROLLBACK');
                return reject(err);
              }
              resolve(true);
            });
          });
        });
      });
    });
  });
};

/**
 * Create exam_problems table if it doesn't exist
 * @param {Object} database - Database connection
 * @returns {Promise<boolean>} Success status
 */
ExamModel.createExamProblemsTableIfNotExist = function(database = db) {
  return new Promise((resolve, reject) => {
    database.run(`
      CREATE TABLE IF NOT EXISTS exam_problems (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER,
        exam_type TEXT,
        problem_id INTEGER,
        problem_index INTEGER,
        points INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (problem_id) REFERENCES problems(id)
      )
    `, function(err) {
      if (err) return reject(err);
      resolve(true);
    });
  });
};

/**
 * Create exam_permissions table if it doesn't exist
 * @param {Object} database - Database connection
 * @returns {Promise<boolean>} Success status
 */
ExamModel.createExamPermissionsTableIfNotExist = function(database = db) {
  return new Promise((resolve, reject) => {
    database.run(`
      CREATE TABLE IF NOT EXISTS exam_permissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER,
        exam_type TEXT,
        user_id INTEGER,
        permissions TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, function(err) {
      if (err) return reject(err);
      resolve(true);
    });
  });
};

module.exports = ExamModel;
module.exports.createExamTablesIfNotExist = ExamModel.createExamTablesIfNotExist;
module.exports.createExamProblemsTableIfNotExist = ExamModel.createExamProblemsTableIfNotExist;
module.exports.createExamPermissionsTableIfNotExist = ExamModel.createExamPermissionsTableIfNotExist;