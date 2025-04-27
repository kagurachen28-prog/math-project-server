/**
 * Categories Model
 * 
 * This model provides access to the language-neutral categories table
 * for the internationalized knowledge points system.
 */

const db = require('../data/db');

/**
 * Represents the Categories model
 */
class Categories {
  /**
   * Get all categories
   * @returns {Promise<Array>} Array of category objects with their keys
   */
  static async getAll() {
    return new Promise((resolve, reject) => {
      const query = 'SELECT key FROM categories ORDER BY key';
      
      db.all(query, [], (err, rows) => {
        if (err) {
          console.error('Error retrieving categories:', err.message);
          return reject(err);
        }
        resolve(rows);
      });
    });
  }

  /**
   * Get a specific category by key
   * @param {string} key - The category key
   * @returns {Promise<Object|null>} The category object or null if not found
   */
  static async getByKey(key) {
    return new Promise((resolve, reject) => {
      const query = 'SELECT key FROM categories WHERE key = ?';
      
      db.get(query, [key], (err, row) => {
        if (err) {
          console.error('Error retrieving category:', err.message);
          return reject(err);
        }
        resolve(row || null);
      });
    });
  }

  /**
   * Check if a category exists
   * @param {string} key - The category key
   * @returns {Promise<boolean>} True if category exists, false otherwise
   */
  static async exists(key) {
    const category = await this.getByKey(key);
    return category !== null;
  }

  /**
   * Create a new category
   * @param {string} key - The category key
   * @returns {Promise<Object>} The newly created category
   */
  static async create(key) {
    return new Promise((resolve, reject) => {
      const query = 'INSERT INTO categories (key) VALUES (?)';
      
      db.run(query, [key], function(err) {
        if (err) {
          console.error('Error creating category:', err.message);
          return reject(err);
        }
        resolve({ key });
      });
    });
  }

  /**
   * Delete a category by key (this will cascade delete related subcategories and knowledge points)
   * @param {string} key - The category key
   * @returns {Promise<boolean>} True if successful, false if category not found
   */
  static async delete(key) {
    return new Promise((resolve, reject) => {
      const query = 'DELETE FROM categories WHERE key = ?';
      
      db.run(query, [key], function(err) {
        if (err) {
          console.error('Error deleting category:', err.message);
          return reject(err);
        }
        resolve(this.changes > 0);
      });
    });
  }
}

module.exports = Categories;