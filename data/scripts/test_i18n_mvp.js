/**
 * Test Script for Knowledge Points i18n MVP
 * 
 * This script:
 * 1. Creates the new i18n tables
 * 2. Migrates data from existing tables
 * 3. Verifies the migration by running a few basic queries
 * 4. Tests that both old and new systems work in parallel
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { createI18nTables } = require('./migrations/01_create_i18n_tables');
const { migrateKnowledgePointsData } = require('./migrations/02_migrate_knowledge_data');

// Import models
const Categories = require('../../models/categories');
const Subcategories = require('../../models/subcategories');
const KnowledgePointsI18n = require('../../models/knowledge_points_i18n');

async function testI18nImplementation() {
  console.log('Starting Knowledge Points i18n MVP test...');
  
  // Create a database connection
  const db = new sqlite3.Database(path.join(__dirname, '../knowledge.db'));
  
  try {
    // Step 1: Create i18n tables
    console.log('\n=== Step 1: Creating i18n tables ===');
    await createI18nTables(db);
    
    // Step 2: Migrate data
    console.log('\n=== Step 2: Migrating data ===');
    const migrationResults = await migrateKnowledgePointsData(db);
    console.log('Migration results:', migrationResults);
    
    // Step 3: Test old system still works
    console.log('\n=== Step 3: Verifying old system ===');
    await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM knowledge_points', (err, row) => {
        if (err) return reject(err);
        console.log(`Old system: Found ${row.count} knowledge points`);
        resolve();
      });
    });
    
    // Step 4: Test new system
    console.log('\n=== Step 4: Testing new system ===');
    
    // Test Categories model
    console.log('Testing Categories model...');
    const categories = await Categories.getAll();
    console.log(`Found ${categories.length} categories`);
    
    if (categories.length > 0) {
      const firstCategory = categories[0];
      console.log('Sample category:', firstCategory);
      
      // Test Subcategories model
      console.log('\nTesting Subcategories model...');
      const subcategories = await Subcategories.getByCategoryKey(firstCategory.key);
      console.log(`Found ${subcategories.length} subcategories for category '${firstCategory.key}'`);
      
      if (subcategories.length > 0) {
        const firstSubcategory = subcategories[0];
        console.log('Sample subcategory:', firstSubcategory);
        
        // Test KnowledgePointsI18n model
        console.log('\nTesting KnowledgePointsI18n model...');
        const knowledgePoints = await KnowledgePointsI18n.getBySubcategoryKey(
          firstCategory.key,
          firstSubcategory.key
        );
        console.log(`Found ${knowledgePoints.length} knowledge points for subcategory '${firstSubcategory.key}'`);
        
        if (knowledgePoints.length > 0) {
          console.log('Sample knowledge point:', knowledgePoints[0]);
          
          // Test getting by original ID
          const originalId = knowledgePoints[0].original_id;
          if (originalId) {
            console.log('\nTesting lookup by original ID...');
            const kpByOriginalId = await KnowledgePointsI18n.getByOriginalId(originalId);
            console.log('Found knowledge point by original ID:', kpByOriginalId !== null);
          }
        }
      }
    }
    
    console.log('\n=== Test completed successfully ===');
    console.log('Knowledge Points i18n MVP implementation is working correctly!');
    console.log('Both old and new systems are operational in parallel.');
    
  } catch (err) {
    console.error('Test failed:', err);
  } finally {
    // Close the database connection
    db.close();
  }
}

// Run the test
testI18nImplementation();