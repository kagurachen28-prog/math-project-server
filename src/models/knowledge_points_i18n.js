/**
 * Knowledge Points i18n Model
 * 
 * This model provides access to the language-neutral knowledge points table
 * for the internationalized knowledge points system.
 */

const db = require('../data/db');

/**
 * Represents the Knowledge Points i18n model
 */
class KnowledgePointsI18n {
  /**
   * Get all knowledge points
   * @returns {Promise<Array>} Array of knowledge point objects
   */
  static async getAll() {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, 
          category_key, 
          subcategory_key, 
          content_key, 
          original_id,
          created_at,
          updated_at
        FROM knowledge_points_i18n 
        ORDER BY id
      `;
      
      db.all(query, [], (err, rows) => {
        if (err) {
          console.error('Error retrieving knowledge points:', err.message);
          return reject(err);
        }
        resolve(rows);
      });
    });
  }

  /**
   * Get knowledge points by category
   * @param {string} categoryKey - The category key
   * @returns {Promise<Array>} Array of knowledge point objects
   */
  static async getByCategoryKey(categoryKey) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, 
          category_key, 
          subcategory_key, 
          content_key, 
          original_id,
          created_at,
          updated_at
        FROM knowledge_points_i18n 
        WHERE category_key = ? 
        ORDER BY id
      `;
      
      db.all(query, [categoryKey], (err, rows) => {
        if (err) {
          console.error('Error retrieving knowledge points by category:', err.message);
          return reject(err);
        }
        resolve(rows);
      });
    });
  }

  /**
   * Get knowledge points by subcategory
   * @param {string} categoryKey - The category key
   * @param {string} subcategoryKey - The subcategory key
   * @returns {Promise<Array>} Array of knowledge point objects
   */
  static async getBySubcategoryKey(categoryKey, subcategoryKey) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, 
          category_key, 
          subcategory_key, 
          content_key, 
          original_id,
          created_at,
          updated_at
        FROM knowledge_points_i18n 
        WHERE category_key = ? AND subcategory_key = ? 
        ORDER BY id
      `;
      
      db.all(query, [categoryKey, subcategoryKey], (err, rows) => {
        if (err) {
          console.error('Error retrieving knowledge points by subcategory:', err.message);
          return reject(err);
        }
        resolve(rows);
      });
    });
  }

  /**
   * Get a knowledge point by ID
   * @param {number} id - The knowledge point ID
   * @returns {Promise<Object|null>} The knowledge point object or null if not found
   */
  static async getById(id) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, 
          category_key, 
          subcategory_key, 
          content_key, 
          original_id,
          created_at,
          updated_at
        FROM knowledge_points_i18n 
        WHERE id = ?
      `;
      
      db.get(query, [id], (err, row) => {
        if (err) {
          console.error('Error retrieving knowledge point by ID:', err.message);
          return reject(err);
        }
        resolve(row || null);
      });
    });
  }

  /**
   * Get a knowledge point by content key
   * @param {string} contentKey - The content key
   * @returns {Promise<Object|null>} The knowledge point object or null if not found
   */
  static async getByContentKey(contentKey) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, 
          category_key, 
          subcategory_key, 
          content_key, 
          original_id,
          created_at,
          updated_at
        FROM knowledge_points_i18n 
        WHERE content_key = ?
      `;
      
      db.get(query, [contentKey], (err, row) => {
        if (err) {
          console.error('Error retrieving knowledge point by content key:', err.message);
          return reject(err);
        }
        resolve(row || null);
      });
    });
  }

  /**
   * Get a knowledge point by original ID (from the old structure)
   * @param {number} originalId - The original knowledge point ID
   * @returns {Promise<Object|null>} The knowledge point object or null if not found
   */
  static async getByOriginalId(originalId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          id, 
          category_key, 
          subcategory_key, 
          content_key, 
          original_id,
          created_at,
          updated_at
        FROM knowledge_points_i18n 
        WHERE original_id = ?
      `;
      
      db.get(query, [originalId], (err, row) => {
        if (err) {
          console.error('Error retrieving knowledge point by original ID:', err.message);
          return reject(err);
        }
        resolve(row || null);
      });
    });
  }

  /**
   * Create a new knowledge point
   * @param {Object} knowledgePoint - The knowledge point data
   * @param {string} knowledgePoint.categoryKey - The category key
   * @param {string} knowledgePoint.subcategoryKey - The subcategory key
   * @param {string} knowledgePoint.contentKey - The content key
   * @param {number} [knowledgePoint.originalId] - The original knowledge point ID (optional)
   * @returns {Promise<Object>} The newly created knowledge point
   */
  static async create({ categoryKey, subcategoryKey, contentKey, originalId = null }) {
    return new Promise((resolve, reject) => {
      const query = `
        INSERT INTO knowledge_points_i18n 
        (category_key, subcategory_key, content_key, original_id) 
        VALUES (?, ?, ?, ?)
      `;
      
      db.run(query, [categoryKey, subcategoryKey, contentKey, originalId], function(err) {
        if (err) {
          console.error('Error creating knowledge point:', err.message);
          return reject(err);
        }
        
        // Get the newly created knowledge point
        KnowledgePointsI18n.getById(this.lastID)
          .then(resolve)
          .catch(reject);
      });
    });
  }

  /**
   * Update a knowledge point
   * @param {number} id - The knowledge point ID
   * @param {Object} updates - The fields to update
   * @param {string} [updates.categoryKey] - The category key
   * @param {string} [updates.subcategoryKey] - The subcategory key
   * @param {string} [updates.contentKey] - The content key
   * @returns {Promise<Object|null>} The updated knowledge point or null if not found
   */
  static async update(id, { categoryKey, subcategoryKey, contentKey }) {
    return new Promise((resolve, reject) => {
      // Build the query dynamically based on which fields are provided
      const updates = [];
      const values = [];
      
      if (categoryKey !== undefined) {
        updates.push('category_key = ?');
        values.push(categoryKey);
      }
      
      if (subcategoryKey !== undefined) {
        updates.push('subcategory_key = ?');
        values.push(subcategoryKey);
      }
      
      if (contentKey !== undefined) {
        updates.push('content_key = ?');
        values.push(contentKey);
      }
      
      // If no updates provided, just return the current knowledge point
      if (updates.length === 0) {
        return KnowledgePointsI18n.getById(id).then(resolve).catch(reject);
      }
      
      // Add updated_at timestamp
      updates.push('updated_at = CURRENT_TIMESTAMP');
      
      // Add ID to values array
      values.push(id);
      
      const query = `
        UPDATE knowledge_points_i18n 
        SET ${updates.join(', ')} 
        WHERE id = ?
      `;
      
      db.run(query, values, function(err) {
        if (err) {
          console.error('Error updating knowledge point:', err.message);
          return reject(err);
        }
        
        if (this.changes === 0) {
          // No rows affected, knowledge point not found
          return resolve(null);
        }
        
        // Get the updated knowledge point
        KnowledgePointsI18n.getById(id)
          .then(resolve)
          .catch(reject);
      });
    });
  }

  /**
   * Delete a knowledge point by ID
   * @param {number} id - The knowledge point ID
   * @returns {Promise<boolean>} True if successful, false if knowledge point not found
   */
  static async delete(id) {
    return new Promise((resolve, reject) => {
      const query = 'DELETE FROM knowledge_points_i18n WHERE id = ?';
      
      db.run(query, [id], function(err) {
        if (err) {
          console.error('Error deleting knowledge point:', err.message);
          return reject(err);
        }
        resolve(this.changes > 0);
      });
    });
  }
}

module.exports = KnowledgePointsI18n;