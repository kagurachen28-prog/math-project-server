const { convertKeysToCamelCase } = require('../utils/caseConverter');

/**
 * Knowledge Read Status Service
 * Handles the business logic for tracking user's learning progress
 * SQLite version using better-sqlite3
 */

class KnowledgeReadStatusService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Toggle the read status for a knowledge point
   * @param {number} userId - The user ID
   * @param {number} knowledgePointId - The knowledge point ID
   * @param {boolean} isRead - The read status to set
   * @returns {Object} Result object with success status
   */
  toggleReadStatus(userId, knowledgePointId, isRead) {
    console.log('toggleReadStatus called:', { userId, knowledgePointId, isRead });
    try {
      // Check if record exists
      const existingStmt = this.db.prepare(`
        SELECT id FROM knowledge_read_status 
        WHERE user_id = ? AND knowledge_point_id = ?
      `);
      const existing = existingStmt.get(userId, knowledgePointId);
      console.log('Existing record:', existing);

      let result;
      if (existing) {
        // Update existing record
        const updateStmt = this.db.prepare(`
          UPDATE knowledge_read_status 
          SET is_read = ?, updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ? AND knowledge_point_id = ?
        `);
        updateStmt.run(isRead ? 1 : 0, userId, knowledgePointId);
        
        // Get updated record
        const selectStmt = this.db.prepare(`
          SELECT * FROM knowledge_read_status 
          WHERE user_id = ? AND knowledge_point_id = ?
        `);
        result = selectStmt.get(userId, knowledgePointId);
      } else {
        // Insert new record
        const insertStmt = this.db.prepare(`
          INSERT INTO knowledge_read_status (user_id, knowledge_point_id, is_read)
          VALUES (?, ?, ?)
        `);
        const info = insertStmt.run(userId, knowledgePointId, isRead ? 1 : 0);
        console.log('Insert result:', info);
        
        // Get inserted record
        const selectStmt = this.db.prepare(`
          SELECT * FROM knowledge_read_status WHERE id = ?
        `);
        result = selectStmt.get(info.lastInsertRowid);
      }

      // Convert snake_case to camelCase for API response
      const convertedResult = convertKeysToCamelCase(result);
      return {
        success: true,
        data: {
          ...convertedResult,
          isRead: result.is_read === 1
        }
      };
    } catch (error) {
      console.error('Error toggling read status:', error);
      return {
        success: false,
        message: 'Failed to update read status',
        error: error.message
      };
    }
  }

  /**
   * Get batch read status for multiple knowledge points
   * @param {number} userId - The user ID
   * @param {Array<number>} knowledgePointIds - Array of knowledge point IDs
   * @returns {Object} Result object with read status data
   */
  getBatchReadStatus(userId, knowledgePointIds) {
    console.log('getBatchReadStatus called:', { userId, knowledgePointIds: knowledgePointIds.length });
    try {
      if (!knowledgePointIds || knowledgePointIds.length === 0) {
        return {
          success: true,
          data: []
        };
      }

      // Create placeholders for the query
      const placeholders = knowledgePointIds.map(() => '?').join(',');
      
      const stmt = this.db.prepare(`
        SELECT knowledge_point_id, is_read
        FROM knowledge_read_status
        WHERE user_id = ? 
        AND knowledge_point_id IN (${placeholders})
      `);

      const results = stmt.all(userId, ...knowledgePointIds);
      console.log('Batch query results:', results.length, 'records found');

      // Format the response to match the expected client format with camelCase
      const data = results.map(row => ({
        knowledgePointId: row.knowledge_point_id,
        isRead: row.is_read === 1
      }));
      console.log('Formatted data sample:', data.slice(0, 5));

      return {
        success: true,
        data: data
      };
    } catch (error) {
      console.error('Error getting batch read status:', error);
      return {
        success: false,
        message: 'Failed to get read status',
        error: error.message,
        data: []
      };
    }
  }

  /**
   * Get learning progress statistics for a user
   * @param {number} userId - The user ID
   * @param {string} category - Optional category filter
   * @returns {Object} Progress statistics
   */
  getUserProgress(userId, category = null) {
    try {
      let stmt;
      
      if (category) {
        stmt = this.db.prepare(`
          SELECT 
            COUNT(DISTINCT kp.id) as total,
            COUNT(DISTINCT CASE WHEN krs.is_read = 1 THEN kp.id END) as learned
          FROM knowledge_points kp
          LEFT JOIN knowledge_read_status krs 
            ON kp.id = krs.knowledge_point_id 
            AND krs.user_id = ?
          WHERE kp.category = ?
        `);
        var result = stmt.get(userId, category);
      } else {
        stmt = this.db.prepare(`
          SELECT 
            COUNT(DISTINCT kp.id) as total,
            COUNT(DISTINCT CASE WHEN krs.is_read = 1 THEN kp.id END) as learned
          FROM knowledge_points kp
          LEFT JOIN knowledge_read_status krs 
            ON kp.id = krs.knowledge_point_id 
            AND krs.user_id = ?
        `);
        var result = stmt.get(userId);
      }

      const { total, learned } = result;

      return {
        success: true,
        data: {
          total: parseInt(total),
          learned: parseInt(learned),
          percentage: total > 0 ? Math.round((learned / total) * 100) : 0
        }
      };
    } catch (error) {
      console.error('Error getting user progress:', error);
      return {
        success: false,
        message: 'Failed to get progress',
        error: error.message
      };
    }
  }

  /**
   * Reset all learning progress for a user in a specific category
   * @param {number} userId - The user ID
   * @param {string} category - The category to reset
   * @returns {Object} Result object
   */
  resetCategoryProgress(userId, category) {
    try {
      const stmt = this.db.prepare(`
        DELETE FROM knowledge_read_status
        WHERE user_id = ?
        AND knowledge_point_id IN (
          SELECT id FROM knowledge_points WHERE category = ?
        )
      `);

      stmt.run(userId, category);

      return {
        success: true,
        message: 'Progress reset successfully'
      };
    } catch (error) {
      console.error('Error resetting progress:', error);
      return {
        success: false,
        message: 'Failed to reset progress',
        error: error.message
      };
    }
  }
}

module.exports = KnowledgeReadStatusService;