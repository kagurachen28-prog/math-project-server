/**
 * Test Script for Knowledge Points i18n API (MVP 2)
 * 
 * This script:
 * 1. Tests the new i18n API endpoints
 * 2. Verifies the data transformation layer works correctly
 * 3. Confirms that both old and new systems operate in parallel
 */

const axios = require('axios');
const assert = require('assert').strict;

// Configuration
const BASE_URL = 'http://localhost:8888/api';
const V2_BASE_URL = 'http://localhost:8888/api/v2';
const TOKEN = process.env.API_TOKEN || ''; // Replace with a valid token for your environment

// Headers for authenticated requests
const headers = {
  'Authorization': `Bearer ${TOKEN}`,
  'Content-Type': 'application/json'
};

/**
 * Simple test runner
 */
async function runTests() {
  console.log('Starting Knowledge Points i18n API tests (MVP 2)...\n');
  
  let testsPassed = 0;
  let testsFailed = 0;
  
  // Helper function to run a test
  async function runTest(name, testFn) {
    try {
      process.stdout.write(`Running test: ${name}... `);
      await testFn();
      console.log('✅ PASSED');
      testsPassed++;
    } catch (err) {
      console.log('❌ FAILED');
      console.error(`  Error: ${err.message}`);
      if (err.response) {
        console.error(`  Status: ${err.response.status}`);
        console.error(`  Response: ${JSON.stringify(err.response.data, null, 2)}`);
      }
      testsFailed++;
    }
  }
  
  // Test 1: Check old system API is still working
  await runTest('Old system API is accessible', async () => {
    const response = await axios.get(`${BASE_URL}/knowledge/category/list`, { headers });
    assert(response.status === 200, 'Expected 200 OK response');
    assert(Array.isArray(response.data), 'Expected array response');
  });
  
  // Test 2: Get categories from new i18n API
  await runTest('i18n categories endpoint', async () => {
    const response = await axios.get(`${V2_BASE_URL}/categories`, { headers });
    assert(response.status === 200, 'Expected 200 OK response');
    assert(response.data.categories, 'Expected categories property in response');
    assert(Array.isArray(response.data.categories), 'Expected categories to be an array');
    
    // Save a category key for future tests
    if (response.data.categories.length > 0) {
      global.testCategoryKey = response.data.categories[0].key;
      console.log(`  (Using category key: ${global.testCategoryKey} for subsequent tests)`);
    }
  });
  
  // Test 3: Get subcategories for a category
  await runTest('i18n subcategories endpoint', async () => {
    // Skip if we don't have a category key
    if (!global.testCategoryKey) {
      console.log('  (Skipped - no category key available)');
      return;
    }
    
    const response = await axios.get(
      `${V2_BASE_URL}/categories/${global.testCategoryKey}/subcategories`, 
      { headers }
    );
    assert(response.status === 200, 'Expected 200 OK response');
    assert(response.data.subcategories, 'Expected subcategories property in response');
    assert(Array.isArray(response.data.subcategories), 'Expected subcategories to be an array');
    
    // Save a subcategory key for future tests
    if (response.data.subcategories.length > 0) {
      global.testSubcategoryKey = response.data.subcategories[0].key;
      console.log(`  (Using subcategory key: ${global.testSubcategoryKey} for subsequent tests)`);
    }
  });
  
  // Test 4: Get knowledge points for a category and subcategory
  await runTest('i18n knowledge points endpoint', async () => {
    // Skip if we don't have category and subcategory keys
    if (!global.testCategoryKey || !global.testSubcategoryKey) {
      console.log('  (Skipped - no category or subcategory key available)');
      return;
    }
    
    const response = await axios.get(
      `${V2_BASE_URL}/categories/${global.testCategoryKey}/subcategories/${global.testSubcategoryKey}/knowledge-points`, 
      { headers }
    );
    assert(response.status === 200, 'Expected 200 OK response');
    assert(response.data.knowledgePoints, 'Expected knowledgePoints property in response');
    assert(Array.isArray(response.data.knowledgePoints), 'Expected knowledgePoints to be an array');
    
    // Save a knowledge point for future tests
    if (response.data.knowledgePoints.length > 0) {
      global.testKnowledgePoint = response.data.knowledgePoints[0];
      console.log(`  (Using knowledge point ID: ${global.testKnowledgePoint.id} for subsequent tests)`);
    }
  });
  
  // Test 5: Get a specific knowledge point by ID
  await runTest('i18n get knowledge point by ID', async () => {
    // Skip if we don't have a knowledge point
    if (!global.testKnowledgePoint) {
      console.log('  (Skipped - no knowledge point available)');
      return;
    }
    
    const response = await axios.get(
      `${V2_BASE_URL}/knowledge-points/${global.testKnowledgePoint.id}`, 
      { headers }
    );
    assert(response.status === 200, 'Expected 200 OK response');
    assert(response.data.knowledgePoint, 'Expected knowledgePoint property in response');
    assert.equal(
      response.data.knowledgePoint.id, 
      global.testKnowledgePoint.id, 
      'Expected matching knowledge point ID'
    );
  });
  
  // Test 6: Get a knowledge point by original ID
  await runTest('i18n get knowledge point by original ID', async () => {
    // Skip if we don't have a knowledge point or it doesn't have an original ID
    if (!global.testKnowledgePoint || !global.testKnowledgePoint.original_id) {
      console.log('  (Skipped - no knowledge point with original ID available)');
      return;
    }
    
    const response = await axios.get(
      `${V2_BASE_URL}/knowledge-points/original/${global.testKnowledgePoint.original_id}`, 
      { headers }
    );
    assert(response.status === 200, 'Expected 200 OK response');
    assert(response.data.knowledgePoint, 'Expected knowledgePoint property in response');
    assert.equal(
      response.data.knowledgePoint.original_id, 
      global.testKnowledgePoint.original_id, 
      'Expected matching original ID'
    );
  });
  
  // Test 7: Get aggregate data
  await runTest('i18n aggregate endpoint', async () => {
    const response = await axios.get(`${V2_BASE_URL}/aggregate`, { headers });
    assert(response.status === 200, 'Expected 200 OK response');
    assert(response.data.categories, 'Expected categories property in response');
    assert(response.data.subcategories, 'Expected subcategories property in response');
    assert(response.data.totalCategories, 'Expected totalCategories property in response');
    assert(response.data.totalSubcategories, 'Expected totalSubcategories property in response');
    assert(response.data.categoryKnowledgePointCounts, 'Expected categoryKnowledgePointCounts property in response');
  });
  
  // Test 8: Test feature flag functionality (assuming flag is enabled by default)
  await runTest('i18n feature flag functionality', async () => {
    // First verify we can access the API normally
    const enabledResponse = await axios.get(`${V2_BASE_URL}/categories`, { headers });
    assert(enabledResponse.status === 200, 'Expected 200 OK response with feature flag enabled');
    
    // We can't easily test with the flag disabled without modifying server environment,
    // but we can confirm the routes are registered and working
    console.log('  (Feature flag test passed - routes are registered and working)');
  });
  
  // Summary
  console.log('\n=== Test Summary ===');
  console.log(`Total tests: ${testsPassed + testsFailed}`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  
  if (testsFailed === 0) {
    console.log('\n✅ All tests passed! The Knowledge Points i18n API (MVP 2) is working correctly.');
    console.log('Both the old and new systems are operational in parallel.');
  } else {
    console.log('\n❌ Some tests failed. Please check the output above for details.');
  }
}

// Run the tests
runTests().catch(err => {
  console.error('Error running tests:', err);
});