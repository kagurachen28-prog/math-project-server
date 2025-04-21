/**
 * Knowledge Points Model
 * 
 * This model provides access to the internationalized knowledge points system.
 */

const db = require('../data/db');

class KnowledgePoint {
  /**
   * Get all categories
   * @returns {Promise<Array>} Array of category names
   */
  static async getAllCategories() {
    return new Promise((resolve, reject) => {
      db.all('SELECT DISTINCT category_key FROM knowledge_points ORDER BY category_key', [], (err, rows) => {
        if (err) {
          console.error('Error retrieving categories:', err.message);
          return reject(err);
        }
        
        const categories = rows.map(row => row.category_key);
        resolve(categories);
      });
    });
  }
  
  /**
   * Get subcategories by category
   * @param {string} category - The category name
   * @returns {Promise<Array>} Array of subcategory names
   */
  static async getSubcategoriesByCategory(category) {
    return new Promise((resolve, reject) => {
      db.all(
        'SELECT DISTINCT subcategory_key FROM knowledge_points WHERE category_key = ? ORDER BY subcategory_key',
        [category],
        (err, rows) => {
          if (err) {
            console.error('Error retrieving subcategories:', err.message);
            return reject(err);
          }
          
          const subcategories = rows.map(row => row.subcategory_key);
          resolve(subcategories);
        }
      );
    });
  }
  
  /**
   * Get knowledge points by category and subcategory, with i18n support
   * @param {string} category - The category name 
   * @param {string} subcategory - The subcategory name
   * @param {string} langCode - The language code (default: 'en')
   * @returns {Promise<Array>} Array of knowledge point objects
   */
  static async getKnowledgePoints(category, subcategory, langCode = 'en') {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT 
          kp.id, kp.category_key, kp.subcategory_key,
          i18n.title, i18n.description, i18n.detailed_description, i18n.examples
         FROM knowledge_points kp
         JOIN knowledge_points_i18n i18n ON kp.id = i18n.knowledge_point_id
         WHERE kp.category_key = ? AND kp.subcategory_key = ? AND i18n.lang_code = ?
         ORDER BY kp.id`,
        [category, subcategory, langCode],
        (err, rows) => {
          if (err) {
            console.error('Error retrieving knowledge points:', err.message);
            return reject(err);
          }
          resolve(rows);
        }
      );
    });
  }
  
  /**
   * Get a knowledge point by ID, with i18n support
   * @param {number} id - The knowledge point ID
   * @param {string} langCode - The language code (default: 'en')
   * @returns {Promise<Object|null>} The knowledge point object or null if not found
   */
  static async getKnowledgePointById(id, langCode = 'en') {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT 
          kp.id, kp.category_key, kp.subcategory_key,
          i18n.title, i18n.description, i18n.detailed_description, i18n.examples
         FROM knowledge_points kp
         JOIN knowledge_points_i18n i18n ON kp.id = i18n.knowledge_point_id
         WHERE kp.id = ? AND i18n.lang_code = ?`,
        [id, langCode],
        (err, row) => {
          if (err) {
            console.error('Error retrieving knowledge point:', err.message);
            return reject(err);
          }
          resolve(row || null);
        }
      );
    });
  }
  
  /**
   * Create a new knowledge point with translations
   * @param {Object} knowledgePoint - The knowledge point data
   * @param {Object} translations - Object containing translations by language code
   * @returns {Promise<Object>} The newly created knowledge point
   */
  static async create(knowledgePoint, translations) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // Insert into knowledge_points table
        db.run(
          'INSERT INTO knowledge_points (category_key, subcategory_key) VALUES (?, ?)',
          [knowledgePoint.category, knowledgePoint.subcategory],
          function(err) {
            if (err) {
              console.error('Error creating knowledge point:', err.message);
              db.run('ROLLBACK');
              return reject(err);
            }
            
            const knowledgePointId = this.lastID;
            const insertPromises = [];
            
            // Insert translations for each language
            for (const langCode in translations) {
              const translation = translations[langCode];
              
              insertPromises.push(
                new Promise((resolveInsert, rejectInsert) => {
                  db.run(
                    `INSERT INTO knowledge_points_i18n 
                      (knowledge_point_id, lang_code, title, description, detailed_description, examples)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [
                      knowledgePointId, 
                      langCode, 
                      translation.title, 
                      translation.description, 
                      translation.detailed_description,
                      translation.examples
                    ],
                    (err) => {
                      if (err) {
                        console.error(`Error creating ${langCode} translation:`, err.message);
                        return rejectInsert(err);
                      }
                      resolveInsert();
                    }
                  );
                })
              );
            }
            
            // After all translations are inserted, commit transaction
            Promise.all(insertPromises)
              .then(() => {
                db.run('COMMIT', (err) => {
                  if (err) {
                    console.error('Error committing transaction:', err.message);
                    db.run('ROLLBACK');
                    return reject(err);
                  }
                  
                  // Return the newly created knowledge point
                  KnowledgePoint.getKnowledgePointById(knowledgePointId, Object.keys(translations)[0])
                    .then(resolve)
                    .catch(reject);
                });
              })
              .catch((err) => {
                console.error('Error inserting translations:', err.message);
                db.run('ROLLBACK');
                reject(err);
              });
          }
        );
      });
    });
  }
  
  /**
   * Update a knowledge point's translations
   * @param {number} id - The knowledge point ID
   * @param {Object} translations - Object containing translations by language code to update
   * @returns {Promise<boolean>} True if successful
   */
  static async updateTranslations(id, translations) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        const updatePromises = [];
        
        // Update translations for each language
        for (const langCode in translations) {
          const translation = translations[langCode];
          
          updatePromises.push(
            new Promise((resolveUpdate, rejectUpdate) => {
              // Check if translation exists
              db.get(
                'SELECT COUNT(*) as count FROM knowledge_points_i18n WHERE knowledge_point_id = ? AND lang_code = ?',
                [id, langCode],
                (err, row) => {
                  if (err) {
                    return rejectUpdate(err);
                  }
                  
                  if (row && row.count > 0) {
                    // Update existing translation
                    db.run(
                      `UPDATE knowledge_points_i18n 
                       SET title = ?, description = ?, detailed_description = ?, examples = ?, updated_at = CURRENT_TIMESTAMP
                       WHERE knowledge_point_id = ? AND lang_code = ?`,
                      [
                        translation.title,
                        translation.description,
                        translation.detailed_description,
                        translation.examples,
                        id,
                        langCode
                      ],
                      (err) => {
                        if (err) {
                          return rejectUpdate(err);
                        }
                        resolveUpdate();
                      }
                    );
                  } else {
                    // Insert new translation
                    db.run(
                      `INSERT INTO knowledge_points_i18n 
                        (knowledge_point_id, lang_code, title, description, detailed_description, examples)
                       VALUES (?, ?, ?, ?, ?, ?)`,
                      [
                        id,
                        langCode,
                        translation.title,
                        translation.description,
                        translation.detailed_description,
                        translation.examples
                      ],
                      (err) => {
                        if (err) {
                          return rejectUpdate(err);
                        }
                        resolveUpdate();
                      }
                    );
                  }
                }
              );
            })
          );
        }
        
        // After all translations are updated, commit transaction
        Promise.all(updatePromises)
          .then(() => {
            db.run('COMMIT', (err) => {
              if (err) {
                console.error('Error committing transaction:', err.message);
                db.run('ROLLBACK');
                return reject(err);
              }
              resolve(true);
            });
          })
          .catch((err) => {
            console.error('Error updating translations:', err.message);
            db.run('ROLLBACK');
            reject(err);
          });
      });
    });
  }
  
  /**
   * Delete a knowledge point and all its translations
   * @param {number} id - The knowledge point ID
   * @returns {Promise<boolean>} True if successful
   */
  static async delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM knowledge_points WHERE id = ?', [id], function(err) {
        if (err) {
          console.error('Error deleting knowledge point:', err.message);
          return reject(err);
        }
        
        // Foreign key cascade will delete associated translations
        resolve(this.changes > 0);
      });
    });
  }

  /**
   * Get knowledge points by category with pagination
   * @param {string} category - The category name
   * @param {string} langCode - The language code (default: 'en')
   * @param {number} start - Starting index for pagination (default: 0)
   * @param {number} limit - Number of items to return (default: 20)
   * @returns {Promise<Object>} Object containing knowledge points array and pagination info
   */
  static async getKnowledgePointsByCategory(category, langCode = 'en', start = 0, limit = 20) {
    return new Promise((resolve, reject) => {
      // First get the total count
      db.get(
        `SELECT COUNT(*) as total
         FROM knowledge_points kp
         WHERE kp.category_key = ?`,
        [category],
        (countErr, countRow) => {
          if (countErr) {
            console.error('Error counting knowledge points:', countErr.message);
            return reject(countErr);
          }
          
          const total = countRow.total;
          
          // Then get the paginated data
          db.all(
            `SELECT 
              kp.id, kp.category_key, kp.subcategory_key,
              i18n.title, i18n.description, i18n.detailed_description, i18n.examples
             FROM knowledge_points kp
             JOIN knowledge_points_i18n i18n ON kp.id = i18n.knowledge_point_id
             WHERE kp.category_key = ? AND i18n.lang_code = ?
             ORDER BY kp.id
             LIMIT ? OFFSET ?`,
            [category, langCode, limit, start],
            (err, rows) => {
              if (err) {
                console.error('Error retrieving knowledge points:', err.message);
                return reject(err);
              }
              
              resolve({
                knowledge_points: rows,
                pagination: {
                  total,
                  start,
                  limit,
                  hasMore: start + rows.length < total
                }
              });
            }
          );
        }
      );
    });
  }
  
  /**
   * Get knowledge points by category and subcategory with pagination
   * @param {string} category - The category name
   * @param {string} subcategory - The subcategory name
   * @param {string} langCode - The language code (default: 'en')
   * @param {number} start - Starting index for pagination (default: 0)
   * @param {number} limit - Number of items to return (default: 20)
   * @returns {Promise<Object>} Object containing knowledge points array and pagination info
   */
  static async getKnowledgePointsBySubcategory(category, subcategory, langCode = 'en', start = 0, limit = 20) {
    return new Promise((resolve, reject) => {
      // First get the total count
      db.get(
        `SELECT COUNT(*) as total
         FROM knowledge_points kp
         WHERE kp.category_key = ? AND kp.subcategory_key = ?`,
        [category, subcategory],
        (countErr, countRow) => {
          if (countErr) {
            console.error('Error counting knowledge points:', countErr.message);
            return reject(countErr);
          }
          
          const total = countRow.total;
          
          // Then get the paginated data
          db.all(
            `SELECT 
              kp.id, kp.category_key, kp.subcategory_key,
              i18n.title, i18n.description, i18n.detailed_description, i18n.examples
             FROM knowledge_points kp
             JOIN knowledge_points_i18n i18n ON kp.id = i18n.knowledge_point_id
             WHERE kp.category_key = ? AND kp.subcategory_key = ? AND i18n.lang_code = ?
             ORDER BY kp.id
             LIMIT ? OFFSET ?`,
            [category, subcategory, langCode, limit, start],
            (err, rows) => {
              if (err) {
                console.error('Error retrieving knowledge points:', err.message);
                return reject(err);
              }
              
              resolve({
                knowledge_points: rows,
                pagination: {
                  total,
                  start,
                  limit,
                  hasMore: start + rows.length < total
                }
              });
            }
          );
        }
      );
    });
  }
}

module.exports = KnowledgePoint;