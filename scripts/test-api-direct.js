#!/usr/bin/env node

/**
 * Direct API test using an existing user
 */

const express = require('express');
const request = require('supertest');
const path = require('path');

// Mock the authentication middleware
const mockAuth = (req, res, next) => {
  req.user = { id: 3, email: 'xingjingx@gmail.com' }; // Use existing user
  next();
};

// Load routes directly
const welcomeDashboardRoutes = require('../src/router/welcomeDashboardRoutes');
const formulaProgressRoutes = require('../src/router/formulaProgressRoutes');

// Create test app
const app = express();
app.use(express.json());
app.use(mockAuth); // Apply mock authentication
app.use('/api', welcomeDashboardRoutes);
app.use('/api', formulaProgressRoutes);

async function runTests() {
  console.log('=== Testing API Endpoints Directly ===\n');
  
  // Test 1: Welcome Dashboard
  console.log('1. Testing GET /api/welcome-dashboard');
  try {
    const response = await request(app)
      .get('/api/welcome-dashboard')
      .expect(200);
    
    console.log('✓ Status: 200');
    console.log('✓ Response structure:', Object.keys(response.body));
    
    if (response.body.data && response.body.data.categories) {
      console.log('✓ Categories found:', response.body.data.categories.length);
      
      // Check if formulas have is_learned property
      response.body.data.categories.forEach(cat => {
        if (cat.formulas && cat.formulas.length > 0) {
          console.log(`  - ${cat.name}: ${cat.formulas.length} formulas`);
          console.log(`    First formula has is_learned: ${'is_learned' in cat.formulas[0]}`);
          if ('is_learned' in cat.formulas[0]) {
            console.log(`    is_learned value: ${cat.formulas[0].is_learned}`);
          }
        }
      });
    }
  } catch (error) {
    console.error('✗ Error:', error.message);
  }
  
  // Test 2: Formula Progress
  console.log('\n2. Testing GET /api/formulas/progress/algebra');
  try {
    const response = await request(app)
      .get('/api/formulas/progress/algebra')
      .expect(200);
    
    console.log('✓ Status: 200');
    console.log('✓ Response structure:', Object.keys(response.body));
    
    if (response.body.data && response.body.data.formulas) {
      console.log('✓ Formulas found:', response.body.data.formulas.length);
      
      // Check first formula
      if (response.body.data.formulas.length > 0) {
        const firstFormula = response.body.data.formulas[0];
        console.log('  First formula:');
        console.log(`    - Name: ${firstFormula.formula_name}`);
        console.log(`    - Has is_learned: ${'is_learned' in firstFormula}`);
        console.log(`    - is_learned value: ${firstFormula.is_learned}`);
      }
    }
  } catch (error) {
    console.error('✗ Error:', error.message);
  }
  
  // Test 3: Mark formula as learned
  console.log('\n3. Testing POST /api/formulas/progress');
  try {
    const response = await request(app)
      .post('/api/formulas/progress')
      .send({
        formulaId: 2, // Difference of Squares
        isLearned: true
      })
      .expect(200);
    
    console.log('✓ Status: 200');
    console.log('✓ Response:', response.body);
  } catch (error) {
    console.error('✗ Error:', error.message);
  }
  
  // Test 4: Check if formula is now marked as learned
  console.log('\n4. Re-checking formula progress after update');
  try {
    const response = await request(app)
      .get('/api/formulas/progress/algebra')
      .expect(200);
    
    if (response.body.data && response.body.data.formulas) {
      const formula = response.body.data.formulas.find(f => f.id === 2);
      if (formula) {
        console.log(`✓ Formula "Difference of Squares" is_learned: ${formula.is_learned}`);
      }
    }
  } catch (error) {
    console.error('✗ Error:', error.message);
  }
  
  console.log('\n=== Tests completed ===');
  process.exit(0);
}

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: err.message });
});

runTests();