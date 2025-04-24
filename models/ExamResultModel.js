/**
 * Exam Result Model
 * 
 * This model handles database operations for the exam_results table
 * with schema validation for all operations.
 */

const BaseModel = require('./BaseModel');
const db = require('../data/db');
const { v4: uuidv4 } = require('uuid');

class ExamResultModel extends BaseModel {
  /**
   * Create a new ExamResultModel instance
   */
  constructor() {
    super('exam_results', 'exam_result'); // tableName = 'exam_results', schemaName = 'exam_result'
  }

  /**
   * Submit a new exam result
   * 
   * @param {Object} resultData - Exam result data
   * @returns {Promise<Object>} Created exam result
   */
  async submitResult(resultData) {
    // Clone data to avoid modifying the original
    const data = { ...resultData };
    
    // Generate UUID if not provided
    if (!data.id) {
      data.id = uuidv4();
    }
    
    // Set initial status if not provided
    if (!data.status) {
      data.status = 'completed';
    }
    
    // Set timestamps
    if (!data.start_time) {
      data.start_time = new Date().toISOString();
    }
    
    if (!data.submit_time && data.status !== 'in_progress') {
      data.submit_time = new Date().toISOString();
    }
    
    // Create the result
    return await this.create(data);
  }

  /**
   * Get results for a specific user
   * 
   * @param {number} userId - User ID
   * @param {Object} filters - Additional filters
   * @returns {Promise<Array>} Array of exam results
   */
  async getResultsByUser(userId, filters = {}) {
    let whereClause = 'user_id = ?';
    let params = [userId];
    
    // Add status filter if provided
    if (filters.status) {
      whereClause += ' AND status = ?';
      params.push(filters.status);
    }
    
    // Add exam filter if provided
    if (filters.exam_id) {
      whereClause += ' AND exam_id = ?';
      params.push(filters.exam_id);
    }
    
    return await this.findAll(whereClause, params);
  }

  /**
   * Get results for a specific exam
   * 
   * @param {string} examId - Exam ID (UUID)
   * @param {Object} filters - Additional filters
   * @returns {Promise<Array>} Array of exam results
   */
  async getResultsByExam(examId, filters = {}) {
    let whereClause = 'exam_id = ?';
    let params = [examId];
    
    // Add status filter if provided
    if (filters.status) {
      whereClause += ' AND status = ?';
      params.push(filters.status);
    }
    
    return await this.findAll(whereClause, params);
  }

  /**
   * Grade an exam result
   * 
   * @param {string} resultId - Result ID (UUID)
   * @param {Object} gradingData - Grading information
   * @param {number} gradingData.total_score - Total score
   * @param {number} gradingData.passing_score - Passing score
   * @param {number} gradingData.graded_by - User ID of grader
   * @returns {Promise<Object>} Updated exam result
   */
  async gradeResult(resultId, gradingData) {
    const result = await this.findById(resultId);
    
    if (!result) {
      throw new Error(`Exam result with ID ${resultId} not found`);
    }
    
    // Prepare update data
    const updateData = {
      ...gradingData,
      status: 'graded',
      graded_at: new Date().toISOString()
    };
    
    // Calculate if passed if not explicitly set
    if (updateData.is_passed === undefined && 
        updateData.total_score !== undefined && 
        updateData.passing_score !== undefined) {
      updateData.is_passed = updateData.total_score >= updateData.passing_score;
    }
    
    // Update the result
    return await this.update(resultId, updateData);
  }

  /**
   * Get detailed exam result with problem-level data
   * 
   * @param {string} resultId - Result ID (UUID)
   * @returns {Promise<Object>} Detailed exam result
   */
  async getDetailedResult(resultId) {
    const result = await this.findById(resultId);
    
    if (!result) {
      return null;
    }
    
    // Optionally fetch associated exam and user data
    try {
      // Get exam data (requires ExamModel)
      const examPromise = new Promise((resolve, reject) => {
        db.get('SELECT * FROM exam_official WHERE id = ?', [result.exam_id], (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve(row || null);
          }
        });
      });
      
      // Get user data (requires UserModel)
      const userPromise = new Promise((resolve, reject) => {
        db.get('SELECT id, name, email FROM users WHERE id = ?', [result.user_id], (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve(row || null);
          }
        });
      });
      
      // Wait for both promises
      const [exam, user] = await Promise.all([examPromise, userPromise]);
      
      // Enrich the result with related data
      if (exam) {
        result.exam = exam;
      }
      
      if (user) {
        result.user = user;
      }
    } catch (error) {
      console.error('Error fetching related data for exam result:', error);
      // Continue without the related data
    }
    
    return result;
  }

  /**
   * Get analytics for exam results
   * 
   * @param {Object} filters - Filters for analytics
   * @param {string} filters.exam_id - Filter by exam ID
   * @param {number} filters.user_id - Filter by user ID
   * @returns {Promise<Object>} Analytics data
   */
  async getAnalytics(filters = {}) {
    let whereClause = 'status = "graded"';
    let params = [];
    
    if (filters.exam_id) {
      whereClause += ' AND exam_id = ?';
      params.push(filters.exam_id);
    }
    
    if (filters.user_id) {
      whereClause += ' AND user_id = ?';
      params.push(filters.user_id);
    }
    
    // Get results matching filters
    const results = await this.findAll(whereClause, params);
    
    // Calculate analytics
    const analytics = {
      count: results.length,
      average_score: 0,
      pass_rate: 0,
      score_distribution: {
        "0-20": 0,
        "21-40": 0,
        "41-60": 0,
        "61-80": 0,
        "81-100": 0
      }
    };
    
    if (results.length > 0) {
      // Calculate average score
      const totalScore = results.reduce((sum, result) => sum + (result.total_score || 0), 0);
      analytics.average_score = totalScore / results.length;
      
      // Calculate pass rate
      const passedCount = results.filter(result => result.is_passed).length;
      analytics.pass_rate = (passedCount / results.length) * 100;
      
      // Calculate score distribution
      results.forEach(result => {
        const score = result.total_score || 0;
        
        if (score <= 20) {
          analytics.score_distribution["0-20"]++;
        } else if (score <= 40) {
          analytics.score_distribution["21-40"]++;
        } else if (score <= 60) {
          analytics.score_distribution["41-60"]++;
        } else if (score <= 80) {
          analytics.score_distribution["61-80"]++;
        } else {
          analytics.score_distribution["81-100"]++;
        }
      });
    }
    
    return analytics;
  }
}

module.exports = new ExamResultModel();