/**
 * Knowledge Points Data Transformation Layer
 * 
 * This module provides transformation functions between the old and new knowledge points systems.
 * It helps maintain compatibility and synchronization between both systems.
 */

const db = require('../data/db');
const Categories = require('./categories');
const Subcategories = require('./subcategories');
const KnowledgePointsI18n = require('./knowledge_points_i18n');

/**
 * Generates a key from a string (same logic as used in the migration script)
 * @param {string} str - Input string to convert to a key
 * @returns {string} - Formatted key string
 */
function generateKey(str) {
  if (!str) return '';
  
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .replace(/\s+/g, '_')        // Replace spaces with underscores
    .slice(0, 50)                // Limit length
    .trim();
}

/**
 * Transforms a knowledge point from the old format to the new i18n format
 * @param {Object} oldKnowledgePoint - Knowledge point from the old system
 * @returns {Object} - Knowledge point in the new i18n format
 */
function transformToI18nFormat(oldKnowledgePoint) {
  const categoryKey = generateKey(oldKnowledgePoint.category);
  const subcategoryKey = generateKey(oldKnowledgePoint.subcategory);
  const contentKey = `${categoryKey}_${subcategoryKey}_${oldKnowledgePoint.id}`;
  
  return {
    id: null, // Will be assigned by the database
    category_key: categoryKey,
    subcategory_key: subcategoryKey,
    content_key: contentKey,
    original_id: oldKnowledgePoint.id
  };
}

/**
 * Transforms a knowledge point from the new i18n format to the old format
 * (for backward compatibility)
 * @param {Object} i18nKnowledgePoint - Knowledge point from the i18n system
 * @param {Object} originalData - Original data from the old system if available
 * @returns {Promise<Object>} - Knowledge point in the old format
 */
async function transformToOldFormat(i18nKnowledgePoint, originalData = null) {
  // If we have original data, use it
  if (originalData) {
    return originalData;
  }
  
  // If we have original_id, try to fetch the original
  if (i18nKnowledgePoint.original_id) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM knowledge_points WHERE id = ?',
        [i18nKnowledgePoint.original_id],
        (err, row) => {
          if (err) return reject(err);
          if (row) return resolve(row);
          
          // If original not found, create a fallback based on the i18n data
          resolve(createFallbackFromI18n(i18nKnowledgePoint));
        }
      );
    });
  }
  
  // Create a fallback representation based on the i18n data
  return createFallbackFromI18n(i18nKnowledgePoint);
}

/**
 * Creates a fallback representation in the old format from i18n data
 * @param {Object} i18nKnowledgePoint - Knowledge point from the i18n system
 * @returns {Object} - Knowledge point in the old format
 */
function createFallbackFromI18n(i18nKnowledgePoint) {
  // This is a placeholder - in a real implementation, you would use
  // more sophisticated logic or potentially fetch translated content
  return {
    id: i18nKnowledgePoint.id,
    category: i18nKnowledgePoint.category_key.replace(/_/g, ' '),
    subcategory: i18nKnowledgePoint.subcategory_key.replace(/_/g, ' '),
    title: `Content ${i18nKnowledgePoint.content_key}`,
    description: `Description for ${i18nKnowledgePoint.content_key}`,
    detailedDescription: '{}',
    examples: '[]'
  };
}

/**
 * Synchronizes a knowledge point update from the old system to the i18n system
 * @param {number} oldId - ID of the knowledge point in the old system
 * @param {Object} updates - Updates made to the knowledge point
 * @returns {Promise<Object>} - The updated knowledge point in i18n format
 */
async function syncFromOldToI18n(oldId, updates) {
  // First check if the i18n version already exists
  const i18nKnowledgePoint = await KnowledgePointsI18n.getByOriginalId(oldId);
  
  if (i18nKnowledgePoint) {
    // If we have changes to category or subcategory, we need to update keys
    let categoryKey = i18nKnowledgePoint.category_key;
    let subcategoryKey = i18nKnowledgePoint.subcategory_key;
    
    if (updates.category) {
      categoryKey = generateKey(updates.category);
      
      // Ensure category exists
      const categoryExists = await Categories.exists(categoryKey);
      if (!categoryExists) {
        await Categories.create(categoryKey);
      }
    }
    
    if (updates.subcategory) {
      subcategoryKey = generateKey(updates.subcategory);
      
      // Ensure subcategory exists
      const subcategoryExists = await Subcategories.exists(subcategoryKey, categoryKey);
      if (!subcategoryExists) {
        await Subcategories.create(subcategoryKey, categoryKey);
      }
    }
    
    // Create new content key if needed
    let contentKey = i18nKnowledgePoint.content_key;
    if (updates.category || updates.subcategory) {
      contentKey = `${categoryKey}_${subcategoryKey}_${oldId}`;
    }
    
    // Update the i18n knowledge point
    return await KnowledgePointsI18n.update(i18nKnowledgePoint.id, {
      categoryKey,
      subcategoryKey,
      contentKey
    });
  } else {
    // The i18n version doesn't exist, create it
    // First get the full knowledge point from the old system
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM knowledge_points WHERE id = ?', [oldId], async (err, row) => {
        if (err) return reject(err);
        if (!row) return reject(new Error('Knowledge point not found'));
        
        // Apply updates to the row
        const updatedRow = { ...row, ...updates };
        
        // Transform to i18n format
        const i18nFormat = transformToI18nFormat(updatedRow);
        
        // Ensure category and subcategory exist
        const categoryExists = await Categories.exists(i18nFormat.category_key);
        if (!categoryExists) {
          await Categories.create(i18nFormat.category_key);
        }
        
        const subcategoryExists = await Subcategories.exists(
          i18nFormat.subcategory_key, 
          i18nFormat.category_key
        );
        if (!subcategoryExists) {
          await Subcategories.create(i18nFormat.subcategory_key, i18nFormat.category_key);
        }
        
        // Create the i18n knowledge point
        const createdKnowledgePoint = await KnowledgePointsI18n.create(i18nFormat);
        resolve(createdKnowledgePoint);
      });
    });
  }
}

/**
 * Synchronizes a knowledge point update from the i18n system to the old system
 * @param {number} i18nId - ID of the knowledge point in the i18n system
 * @param {Object} updates - Updates made to the knowledge point
 * @returns {Promise<Object>} - The updated knowledge point in old format
 */
async function syncFromI18nToOld(i18nId, updates) {
  // Get the i18n knowledge point
  const i18nKnowledgePoint = await KnowledgePointsI18n.getById(i18nId);
  if (!i18nKnowledgePoint) {
    throw new Error('i18n knowledge point not found');
  }
  
  // Check if there's an original knowledge point
  if (!i18nKnowledgePoint.original_id) {
    // This is an i18n-only knowledge point, no need to sync to old system
    return transformToOldFormat(i18nKnowledgePoint);
  }
  
  // Prepare updates for the old system
  const oldUpdates = {};
  
  if (updates.categoryKey) {
    oldUpdates.category = updates.categoryKey.replace(/_/g, ' ');
  }
  
  if (updates.subcategoryKey) {
    oldUpdates.subcategory = updates.subcategoryKey.replace(/_/g, ' ');
  }
  
  // Only update if we have changes
  if (Object.keys(oldUpdates).length > 0) {
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE knowledge_points 
         SET ${Object.keys(oldUpdates).map(key => `${key} = ?`).join(', ')} 
         WHERE id = ?`,
        [...Object.values(oldUpdates), i18nKnowledgePoint.original_id],
        function(err) {
          if (err) return reject(err);
          
          // Get the updated knowledge point
          db.get(
            'SELECT * FROM knowledge_points WHERE id = ?',
            [i18nKnowledgePoint.original_id],
            (err, row) => {
              if (err) return reject(err);
              if (!row) return reject(new Error('Original knowledge point not found after update'));
              resolve(row);
            }
          );
        }
      );
    });
  }
  
  // No updates to sync, just return the original
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT * FROM knowledge_points WHERE id = ?',
      [i18nKnowledgePoint.original_id],
      (err, row) => {
        if (err) return reject(err);
        if (!row) return reject(new Error('Original knowledge point not found'));
        resolve(row);
      }
    );
  });
}

/**
 * Creates a new knowledge point in both systems
 * @param {Object} oldFormatData - Knowledge point data in old format
 * @returns {Promise<Object>} - Object containing both old and i18n formats
 */
async function createInBothSystems(oldFormatData) {
  // First create in the old system
  return new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO knowledge_points 
       (category, subcategory, title, description, detailedDescription, examples) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        oldFormatData.category,
        oldFormatData.subcategory,
        oldFormatData.title,
        oldFormatData.description,
        oldFormatData.detailedDescription || '{}',
        oldFormatData.examples || '[]'
      ],
      async function(err) {
        if (err) return reject(err);
        
        const oldId = this.lastID;
        
        // Get the inserted knowledge point
        db.get('SELECT * FROM knowledge_points WHERE id = ?', [oldId], async (err, row) => {
          if (err) return reject(err);
          if (!row) return reject(new Error('Failed to retrieve inserted knowledge point'));
          
          try {
            // Transform to i18n format
            const i18nFormat = transformToI18nFormat(row);
            
            // Ensure category and subcategory exist
            const categoryExists = await Categories.exists(i18nFormat.category_key);
            if (!categoryExists) {
              await Categories.create(i18nFormat.category_key);
            }
            
            const subcategoryExists = await Subcategories.exists(
              i18nFormat.subcategory_key, 
              i18nFormat.category_key
            );
            if (!subcategoryExists) {
              await Subcategories.create(i18nFormat.subcategory_key, i18nFormat.category_key);
            }
            
            // Create the i18n knowledge point
            const i18nKnowledgePoint = await KnowledgePointsI18n.create(i18nFormat);
            
            resolve({
              old: row,
              i18n: i18nKnowledgePoint
            });
          } catch (err) {
            reject(err);
          }
        });
      }
    );
  });
}

/**
 * Deletes a knowledge point from both systems
 * @param {number} oldId - ID of the knowledge point in the old system
 * @returns {Promise<Object>} - Result of the deletion
 */
async function deleteFromBothSystems(oldId) {
  // First check if there's an i18n version
  const i18nKnowledgePoint = await KnowledgePointsI18n.getByOriginalId(oldId);
  
  const results = {
    oldSystem: false,
    i18nSystem: false
  };
  
  // Delete from old system
  const oldResult = await new Promise((resolve, reject) => {
    db.run('DELETE FROM knowledge_points WHERE id = ?', [oldId], function(err) {
      if (err) return reject(err);
      resolve(this.changes > 0);
    });
  });
  
  results.oldSystem = oldResult;
  
  // Delete from i18n system if it exists
  if (i18nKnowledgePoint) {
    results.i18nSystem = await KnowledgePointsI18n.delete(i18nKnowledgePoint.id);
  }
  
  return results;
}

module.exports = {
  transformToI18nFormat,
  transformToOldFormat,
  syncFromOldToI18n,
  syncFromI18nToOld,
  createInBothSystems,
  deleteFromBothSystems
};