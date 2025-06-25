#!/usr/bin/env node

/**
 * Test script to verify formula progress API functionality
 */

const axios = require('axios');
const Database = require('better-sqlite3');
const path = require('path');

const API_BASE = 'http://localhost:8888/api';
const db = new Database(path.join(__dirname, '..', 'knowledge.db'));

// Test user credentials
const testEmail = 'test@example.com';
const testPassword = 'test123';

async function login() {
  try {
    const response = await axios.post(`${API_BASE}/login`, {
      email: testEmail,
      password: testPassword
    });
    return response.data.token;
  } catch (error) {
    console.error('Login failed:', error.response?.data || error.message);
    throw error;
  }
}

async function testFormulaProgress(token) {
  console.log('\n=== Testing Formula Progress API ===\n');
  
  // Get first formula from database
  const formula = db.prepare('SELECT id, category_key, formula_name FROM category_formulas LIMIT 1').get();
  if (!formula) {
    console.error('No formulas found in database');
    return;
  }
  
  console.log(`Testing with formula: ${formula.formula_name} (ID: ${formula.id})`);
  
  // Test 1: Mark formula as learned
  console.log('\n1. Testing POST /api/formulas/progress (mark as learned)');
  try {
    const response = await axios.post(
      `${API_BASE}/formulas/progress`,
      {
        formulaId: formula.id,
        isLearned: true
      },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    console.log('✓ Response:', response.data);
  } catch (error) {
    console.error('✗ Error:', error.response?.data || error.message);
  }
  
  // Test 2: Check if formula is marked as learned in database
  console.log('\n2. Checking database record');
  const progress = db.prepare(
    'SELECT * FROM user_formula_progress WHERE formula_id = ?'
  ).get(formula.id);
  console.log('Database record:', progress);
  
  // Test 3: Get formula progress for category
  console.log(`\n3. Testing GET /api/formulas/progress/${formula.category_key}`);
  try {
    const response = await axios.get(
      `${API_BASE}/formulas/progress/${formula.category_key}`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    console.log('✓ Response:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.error('✗ Error:', error.response?.data || error.message);
  }
  
  // Test 4: Get overall formula stats
  console.log('\n4. Testing GET /api/formulas/stats');
  try {
    const response = await axios.get(
      `${API_BASE}/formulas/stats`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    console.log('✓ Response:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.error('✗ Error:', error.response?.data || error.message);
  }
  
  // Test 5: Mark formula as unlearned
  console.log('\n5. Testing POST /api/formulas/progress (mark as unlearned)');
  try {
    const response = await axios.post(
      `${API_BASE}/formulas/progress`,
      {
        formulaId: formula.id,
        isLearned: false
      },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    console.log('✓ Response:', response.data);
  } catch (error) {
    console.error('✗ Error:', error.response?.data || error.message);
  }
}

async function testWelcomeDashboard(token) {
  console.log('\n\n=== Testing Welcome Dashboard API ===\n');
  
  // Test 1: Get welcome dashboard data
  console.log('1. Testing GET /api/welcome-dashboard');
  try {
    const response = await axios.get(
      `${API_BASE}/welcome-dashboard`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    console.log('✓ Response received');
    console.log('Categories with formulas:', response.data.data.categories.map(cat => ({
      name: cat.name,
      formulaCount: cat.formulas.length,
      hasLearnedStatus: cat.formulas.length > 0 ? 'is_learned' in cat.formulas[0] : false
    })));
  } catch (error) {
    console.error('✗ Error:', error.response?.data || error.message);
  }
  
  // Test 2: Update daily stats
  console.log('\n2. Testing POST /api/welcome-dashboard/update-stats');
  try {
    const response = await axios.post(
      `${API_BASE}/welcome-dashboard/update-stats`,
      {
        problemSolved: true,
        studyMinutes: 30,
        knowledgePointLearned: true
      },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    console.log('✓ Response:', response.data);
  } catch (error) {
    console.error('✗ Error:', error.response?.data || error.message);
  }
}

async function main() {
  try {
    console.log('Starting API tests...\n');
    
    // First ensure test user exists
    console.log('Ensuring test user exists...');
    try {
      db.prepare(`
        INSERT INTO users (email, password, provider, provider_id, name)
        VALUES (?, ?, 'local', ?, ?)
        ON CONFLICT(provider, provider_id) DO UPDATE SET
          updated_at = CURRENT_TIMESTAMP
      `).run(testEmail, testPassword, testEmail, 'Test User');
    } catch (error) {
      console.log('User might already exist');
    }
    
    // Login
    console.log('Logging in...');
    const token = await login();
    console.log('✓ Login successful\n');
    
    // Run tests
    await testFormulaProgress(token);
    await testWelcomeDashboard(token);
    
    console.log('\n=== All tests completed ===');
  } catch (error) {
    console.error('\nFatal error:', error.message);
    process.exit(1);
  } finally {
    db.close();
  }
}

main();