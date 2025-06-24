#!/usr/bin/env node

/**
 * Script to check if a user has admin authentication
 * Usage: node scripts/check-admin-auth.js <email> <password>
 */

const fetch = require('node-fetch');

// Get email and password from command line arguments
const email = process.argv[2];
const password = process.argv[3];

if (!email || !password) {
  console.error('Usage: node scripts/check-admin-auth.js <email> <password>');
  process.exit(1);
}

const API_BASE = 'http://localhost:8888/api';

async function checkAdminAuth() {
  try {
    // Step 1: Login
    console.log(`\n1. Logging in as ${email}...`);
    const loginResponse = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    if (!loginResponse.ok) {
      const error = await loginResponse.text();
      console.error('Login failed:', error);
      process.exit(1);
    }

    const loginData = await loginResponse.json();
    console.log('Login successful!');
    console.log('Token received:', loginData.token ? 'Yes' : 'No');
    console.log('User roles:', loginData.user.roles);

    // Step 2: Check admin status
    console.log('\n2. Checking admin status...');
    const adminCheckResponse = await fetch(`${API_BASE}/admin/check-admin`, {
      headers: {
        'Authorization': `Bearer ${loginData.token}`
      }
    });

    if (!adminCheckResponse.ok) {
      const error = await adminCheckResponse.text();
      console.error('Admin check failed:', error);
      console.log('Status code:', adminCheckResponse.status);
      process.exit(1);
    }

    const adminData = await adminCheckResponse.json();
    console.log('Admin check successful!');
    console.log('Is Admin:', adminData.isAdmin);
    console.log('User details:', JSON.stringify(adminData.user, null, 2));

    // Step 3: Try to access admin dashboard
    console.log('\n3. Attempting to access admin dashboard...');
    const dashboardResponse = await fetch(`${API_BASE}/admin/dashboard`, {
      headers: {
        'Authorization': `Bearer ${loginData.token}`
      }
    });

    if (!dashboardResponse.ok) {
      const error = await dashboardResponse.text();
      console.error('Dashboard access failed:', error);
      console.log('Status code:', dashboardResponse.status);
    } else {
      const dashboardData = await dashboardResponse.json();
      console.log('Dashboard access successful!');
      console.log('Total users:', dashboardData.overview.totalUsers);
      console.log('Server status:', dashboardData.overview.serverStatus);
    }

    // Step 4: Decode and display JWT token
    console.log('\n4. JWT Token Contents:');
    const tokenParts = loginData.token.split('.');
    if (tokenParts.length === 3) {
      const payload = JSON.parse(Buffer.from(tokenParts[1], 'base64').toString());
      console.log(JSON.stringify(payload, null, 2));
    }

    console.log('\n✅ Admin authentication check complete!');

  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

// Check if node-fetch is installed
try {
  require.resolve('node-fetch');
} catch (e) {
  console.error('node-fetch is not installed. Installing it now...');
  const { execSync } = require('child_process');
  execSync('npm install node-fetch@2', { stdio: 'inherit' });
}

checkAdminAuth();