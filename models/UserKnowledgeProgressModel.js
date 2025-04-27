/**
 * UserKnowledgeProgressModel
 * 
 * This model provides access to the user's knowledge point progress tracking.
 */

const db = require('../data/db');
const KnowledgePoint = require('./knowledge_points');

class UserKnowledgeProgressModel {
  /**
   * Get knowledge progress for a specific user
   * @param {number} userId - The user ID
   * @returns {Promise<Array>} Array of knowledge progress objects
   */
  static async getUserKnowledgeProgress(userId) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT id, user_id, knowledge_point_id, status, proficiency_level, 
                last_reviewed_at, created_at, updated_at
         FROM user_knowledge_progress
         WHERE user_id = ?
         ORDER BY updated_at DESC`,
        [userId],
        (err, rows) => {
          if (err) {
            console.error('Error retrieving user knowledge progress:', err.message);
            return reject(err);
          }
          resolve(rows);
        }
      );
    });
  }

  /**
   * Get knowledge progress for a specific user and knowledge point
   * @param {number} userId - The user ID
   * @param {number} knowledgePointId - The knowledge point ID
   * @returns {Promise<Object|null>} The knowledge progress object or null if not found
   */
  static async getUserKnowledgeProgressForPoint(userId, knowledgePointId) {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT id, user_id, knowledge_point_id, status, proficiency_level, 
                last_reviewed_at, created_at, updated_at
         FROM user_knowledge_progress
         WHERE user_id = ? AND knowledge_point_id = ?`,
        [userId, knowledgePointId],
        (err, row) => {
          if (err) {
            console.error('Error retrieving user knowledge progress for point:', err.message);
            return reject(err);
          }
          resolve(row || null);
        }
      );
    });
  }

  /**
   * Get knowledge progress for a specific user for multiple knowledge points
   * @param {number} userId - The user ID
   * @param {Array<number>} knowledgePointIds - Array of knowledge point IDs
   * @returns {Promise<Array>} Array of knowledge progress objects
   */
  static async getUserKnowledgeProgressForPoints(userId, knowledgePointIds) {
    if (!knowledgePointIds.length) {
      return [];
    }

    return new Promise((resolve, reject) => {
      const placeholders = knowledgePointIds.map(() => '?').join(',');
      const params = [userId, ...knowledgePointIds];

      db.all(
        `SELECT id, user_id, knowledge_point_id, status, proficiency_level, 
                last_reviewed_at, created_at, updated_at
         FROM user_knowledge_progress
         WHERE user_id = ? AND knowledge_point_id IN (${placeholders})`,
        params,
        (err, rows) => {
          if (err) {
            console.error('Error retrieving user knowledge progress for points:', err.message);
            return reject(err);
          }
          resolve(rows);
        }
      );
    });
  }

  /**
   * Update or create knowledge progress for a user and knowledge point
   * @param {number} userId - The user ID
   * @param {number} knowledgePointId - The knowledge point ID
   * @param {string} status - The progress status ('not_started', 'in_progress', 'completed')
   * @param {number|null} proficiencyLevel - Optional proficiency level (1-5)
   * @returns {Promise<Object>} The updated or created knowledge progress
   */
  static async updateKnowledgeProgress(userId, knowledgePointId, status, proficiencyLevel = null) {
    return new Promise((resolve, reject) => {
      // First check if the record exists
      this.getUserKnowledgeProgressForPoint(userId, knowledgePointId)
        .then(existingProgress => {
          if (existingProgress) {
            // Update existing record
            const lastReviewedAt = status === 'completed' ? 'CURRENT_TIMESTAMP' : existingProgress.last_reviewed_at;
            
            db.run(
              `UPDATE user_knowledge_progress
               SET status = ?, proficiency_level = ?, last_reviewed_at = ${lastReviewedAt ? lastReviewedAt : 'NULL'}
               WHERE user_id = ? AND knowledge_point_id = ?`,
              [status, proficiencyLevel, userId, knowledgePointId],
              function(err) {
                if (err) {
                  console.error('Error updating knowledge progress:', err.message);
                  return reject(err);
                }
                
                // Get the updated record
                UserKnowledgeProgressModel.getUserKnowledgeProgressForPoint(userId, knowledgePointId)
                  .then(resolve)
                  .catch(reject);
              }
            );
          } else {
            // Create new record
            const lastReviewedAt = status === 'completed' ? 'CURRENT_TIMESTAMP' : null;
            
            db.run(
              `INSERT INTO user_knowledge_progress (user_id, knowledge_point_id, status, proficiency_level, last_reviewed_at)
               VALUES (?, ?, ?, ?, ${lastReviewedAt ? lastReviewedAt : 'NULL'})`,
              [userId, knowledgePointId, status, proficiencyLevel],
              function(err) {
                if (err) {
                  console.error('Error creating knowledge progress:', err.message);
                  return reject(err);
                }
                
                // Get the new record
                UserKnowledgeProgressModel.getUserKnowledgeProgressForPoint(userId, knowledgePointId)
                  .then(resolve)
                  .catch(reject);
              }
            );
          }
        })
        .catch(reject);
    });
  }

  /**
   * Get aggregated statistics about user's knowledge progress
   * @param {number} userId - The user ID
   * @returns {Promise<Object>} Statistics object with counts by status and category
   */
  static async getUserKnowledgeStatistics(userId) {
    return new Promise(async (resolve, reject) => {
      try {
        // Get all knowledge points
        const categories = await KnowledgePoint.getAllCategories();
        
        // Get all user progress
        const userProgress = await this.getUserKnowledgeProgress(userId);
        
        // Initialize statistics object
        const statistics = {
          total: {
            completed: 0,
            in_progress: 0,
            not_started: 0,
            total: 0
          },
          by_category: {}
        };
        
        // Initialize categories
        for (const category of categories) {
          statistics.by_category[category] = {
            completed: 0,
            in_progress: 0,
            not_started: 0,
            total: 0
          };
        }
        
        // Get all knowledge points with their categories
        const allKnowledgePointsPromises = categories.map(category => 
          KnowledgePoint.getKnowledgePointsByCategory(category)
        );
        
        const categoryResults = await Promise.all(allKnowledgePointsPromises);
        
        // Flatten knowledge points by category
        const knowledgePointsByCategory = {};
        categoryResults.forEach((points, index) => {
          const category = categories[index];
          knowledgePointsByCategory[category] = points;
          
          // Count total knowledge points in this category
          statistics.by_category[category].total = points.length;
          statistics.total.total += points.length;
        });
        
        // Create a map of knowledge point progress for faster lookup
        const progressMap = {};
        userProgress.forEach(progress => {
          progressMap[progress.knowledge_point_id] = progress;
        });
        
        // Calculate statistics for each category
        for (const [category, points] of Object.entries(knowledgePointsByCategory)) {
          points.forEach(point => {
            const progress = progressMap[point.id];
            const status = progress ? progress.status : 'not_started';
            
            statistics.by_category[category][status]++;
            statistics.total[status]++;
          });
        }
        
        resolve(statistics);
      } catch (error) {
        console.error('Error calculating knowledge statistics:', error.message);
        reject(error);
      }
    });
  }

  /**
   * Process batch update of knowledge progress
   * @param {number} userId - The user ID
   * @param {Array} items - Array of objects with knowledge_point_id, status, and optional proficiency_level
   * @returns {Promise<number>} Number of updated items
   */
  static async batchUpdateKnowledgeProgress(userId, items) {
    return new Promise(async (resolve, reject) => {
      try {
        const updatePromises = items.map(item => {
          return this.updateKnowledgeProgress(
            userId, 
            item.knowledge_point_id,
            item.status,
            item.proficiency_level || null
          );
        });
        
        const results = await Promise.all(updatePromises);
        resolve(results.length);
      } catch (error) {
        console.error('Error in batch update of knowledge progress:', error.message);
        reject(error);
      }
    });
  }
}

module.exports = UserKnowledgeProgressModel; 