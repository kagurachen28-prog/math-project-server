/**
 * Subcategories Model
 * 
 * This model provides access to the language-neutral subcategories table
 * for the internationalized knowledge points system.
 */

const db = require('../data/db');

/**
 * Represents the Subcategories model
 */
class Subcategories {
  /**
   * Get all subcategories
   * @returns {Promise<Array>} Array of subcategory objects
   */
  static async getAll() {
    return new Promise((resolve, reject) => {
      const query = 'SELECT key, category_key FROM subcategories ORDER BY key';
      
      db.all(query, [], (err, rows) => {
        if (err) {
          console.error('Error retrieving subcategories:', err.message);
          return reject(err);
        }
        resolve(rows);
      });
    });
  }

  /**
   * Get all subcategories for a specific category
   * @param {string} categoryKey - The category key
   * @returns {Promise<Array>} Array of subcategory objects
   */
  static async getByCategoryKey(categoryKey) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT key, category_key FROM subcategories WHERE category_key = ? ORDER BY key';
      
      db.all(query, [categoryKey], (err, rows) => {
        if (err) {
          console.error('Error retrieving subcategories for category:', err.message);
          return reject(err);
        }
        resolve(rows);
      });
    });
  }

  /**
   * Get a specific subcategory by key and category key
   * @param {string} key - The subcategory key
   * @param {string} categoryKey - The category key
   * @returns {Promise<Object|null>} The subcategory object or null if not found
   */
  static async getByKey(key, categoryKey) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT key, category_key FROM subcategories WHERE key = ? AND category_key = ?';
      
      db.get(query, [key, categoryKey], (err, row) => {
        if (err) {
          console.error('Error retrieving subcategory:', err.message);
          return reject(err);
        }
        resolve(row || null);
      });
    });
  }

  /**
   * Check if a subcategory exists
   * @param {string} key - The subcategory key
   * @param {string} categoryKey - The category key
   * @returns {Promise<boolean>} True if subcategory exists, false otherwise
   */
  static async exists(key, categoryKey) {
    const subcategory = await this.getByKey(key, categoryKey);
    return subcategory !== null;
  }

  /**
   * Create a new subcategory
   * @param {string} key - The subcategory key
   * @param {string} categoryKey - The category key
   * @returns {Promise<Object>} The newly created subcategory
   */
  static async create(key, categoryKey) {
    return new Promise((resolve, reject) => {
      const query = 'INSERT INTO subcategories (key, category_key) VALUES (?, ?)';
      
      db.run(query, [key, categoryKey], function(err) {
        if (err) {
          console.error('Error creating subcategory:', err.message);
          return reject(err);
        }
        resolve({ key, category_key: categoryKey });
      });
    });
  }

  /**
   * Delete a subcategory by key and category key
   * @param {string} key - The subcategory key
   * @param {string} categoryKey - The category key
   * @returns {Promise<boolean>} True if successful, false if subcategory not found
   */
  static async delete(key, categoryKey) {
    return new Promise((resolve, reject) => {
      const query = 'DELETE FROM subcategories WHERE key = ? AND category_key = ?';
      
      db.run(query, [key, categoryKey], function(err) {
        if (err) {
          console.error('Error deleting subcategory:', err.message);
          return reject(err);
        }
        resolve(this.changes > 0);
      });
    });
  }
}

module.exports = Subcategories;