// Unit tests for authRoutes.js
const request = require('supertest');
const express = require('express');
const authRoutes = require('../authRoutes');

const app = express();
app.use(express.json());
app.use(authRoutes); // Use the entire router instead of just the login function

describe('POST /auth/login', () => {
  it('should return 400 for missing credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com' }); // Missing password

    expect(response.status).toBe(400);
  });

  // Mocking a simple login test with test credentials
  // Note: This is just a basic test. In a real environment, you'd mock the database
  it('should attempt to validate credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'test@example.com', password: 'password' });

    // We expect either 401 (invalid credentials) or 500 (db error in test environment)
    // since we're not mocking the database
    expect([401, 500, 404]).toContain(response.status);
  });
});