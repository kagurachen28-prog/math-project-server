/**
 * Validation script to verify all data has been migrated properly before dropping backup tables
 * Run this script before cleaning up backup tables to ensure data integrity
 */

const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

/**
 * Validates that categories migration is complete
 * @returns {Promise<{success: boolean, counts: {original: number, new: number}, message: string}>}
 */
async function validateCategories() {
  return new Promise((resolve) => {
    db.get('SELECT COUNT(*) as count FROM categories_backup', [], (err, originalRow) => {
      if (err) {
        return resolve({ 
          success: false, 
          counts: { original: 0, new: 0 },
          message: `Error counting original categories: ${err.message}`
        });
      }
      
      db.get('SELECT COUNT(*) as count FROM categories', [], (err, newRow) => {
        if (err) {
          return resolve({ 
            success: false, 
            counts: { original: originalRow.count, new: 0 },
            message: `Error counting new categories: ${err.message}`
          });
        }
        
        const success = newRow.count >= originalRow.count;
        
        resolve({
          success,
          counts: { original: originalRow.count, new: newRow.count },
          message: success 
            ? 'Categories migration validation: SUCCESS' 
            : 'Categories migration validation: FAILED - count mismatch'
        });
      });
    });
  });
}

/**
 * Validates that subcategories migration is complete
 * @returns {Promise<{success: boolean, counts: {original: number, new: number}, message: string}>}
 */
async function validateSubcategories() {
  return new Promise((resolve) => {
    db.get('SELECT COUNT(*) as count FROM subcategories_backup', [], (err, originalRow) => {
      if (err) {
        return resolve({ 
          success: false, 
          counts: { original: 0, new: 0 },
          message: `Error counting original subcategories: ${err.message}`
        });
      }
      
      db.get('SELECT COUNT(*) as count FROM subcategories', [], (err, newRow) => {
        if (err) {
          return resolve({ 
            success: false, 
            counts: { original: originalRow.count, new: 0 },
            message: `Error counting new subcategories: ${err.message}`
          });
        }
        
        const success = newRow.count >= originalRow.count;
        
        resolve({
          success,
          counts: { original: originalRow.count, new: newRow.count },
          message: success 
            ? 'Subcategories migration validation: SUCCESS' 
            : 'Subcategories migration validation: FAILED - count mismatch'
        });
      });
    });
  });
}

/**
 * Validates that knowledge points migration is complete
 * @returns {Promise<{success: boolean, counts: {original: number, new: number}, message: string}>}
 */
async function validateKnowledgePoints() {
  return new Promise((resolve) => {
    db.get('SELECT COUNT(*) as count FROM knowledge_points_backup', [], (err, originalRow) => {
      if (err) {
        return resolve({ 
          success: false, 
          counts: { original: 0, new: 0 },
          message: `Error counting original knowledge points: ${err.message}`
        });
      }
      
      db.get('SELECT COUNT(*) as count FROM knowledge_points', [], (err, newRow) => {
        if (err) {
          return resolve({ 
            success: false, 
            counts: { original: originalRow.count, new: 0 },
            message: `Error counting new knowledge points: ${err.message}`
          });
        }
        
        const success = newRow.count >= originalRow.count;
        
        resolve({
          success,
          counts: { original: originalRow.count, new: newRow.count },
          message: success 
            ? 'Knowledge points migration validation: SUCCESS' 
            : 'Knowledge points migration validation: FAILED - count mismatch'
        });
      });
    });
  });
}

/**
 * Validates that i18n data is present
 * @returns {Promise<{success: boolean, counts: {en: number, cn: number}, message: string}>}
 */
async function validateI18nData() {
  return new Promise((resolve) => {
    db.get('SELECT COUNT(*) as count FROM knowledge_points_i18n WHERE lang_code = "en"', [], (err, enRow) => {
      if (err) {
        return resolve({ 
          success: false, 
          counts: { en: 0, cn: 0 },
          message: `Error counting English translations: ${err.message}`
        });
      }
      
      db.get('SELECT COUNT(*) as count FROM knowledge_points_i18n WHERE lang_code = "cn"', [], (err, cnRow) => {
        if (err) {
          return resolve({ 
            success: false, 
            counts: { en: enRow.count, cn: 0 },
            message: `Error counting Chinese translations: ${err.message}`
          });
        }
        
        // Check if we have at least some Chinese translations
        const success = enRow.count > 0 && cnRow.count > 0;
        
        resolve({
          success,
          counts: { en: enRow.count, cn: cnRow.count },
          message: success 
            ? 'I18n data validation: SUCCESS' 
            : 'I18n data validation: FAILED - missing translations'
        });
      });
    });
  });
}

/**
 * Run all validations
 */
async function validateAll() {
  try {
    console.log('Starting migration validation...');
    
    const categoriesResult = await validateCategories();
    console.log(categoriesResult.message);
    console.log(`Original categories: ${categoriesResult.counts.original}, New categories: ${categoriesResult.counts.new}`);
    
    const subcategoriesResult = await validateSubcategories();
    console.log(subcategoriesResult.message);
    console.log(`Original subcategories: ${subcategoriesResult.counts.original}, New subcategories: ${subcategoriesResult.counts.new}`);
    
    const knowledgePointsResult = await validateKnowledgePoints();
    console.log(knowledgePointsResult.message);
    console.log(`Original knowledge points: ${knowledgePointsResult.counts.original}, New knowledge points: ${knowledgePointsResult.counts.new}`);
    
    const i18nResult = await validateI18nData();
    console.log(i18nResult.message);
    console.log(`English translations: ${i18nResult.counts.en}, Chinese translations: ${i18nResult.counts.cn}`);
    
    const allSuccess = categoriesResult.success && 
                      subcategoriesResult.success && 
                      knowledgePointsResult.success && 
                      i18nResult.success;
    
    if (allSuccess) {
      console.log('\n✅ ALL VALIDATIONS PASSED - Safe to drop backup tables');
      console.log('Run cleanup script to drop backup tables');
    } else {
      console.log('\n❌ VALIDATION FAILED - Do NOT drop backup tables');
      console.log('Review validation results and fix any issues before proceeding');
    }
  } catch (error) {
    console.error('Error during validation:', error);
  } finally {
    db.close();
  }
}

// Run the validation
validateAll();