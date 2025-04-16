const request = require('supertest');
const express = require('express');
const { login } = require('../authRoutes');

const app = express();
app.use(express.json());
app.post('/login', login);

describe('POST /login', () => {
  it('should return 200 for valid credentials', async () => {
    const response = await request(app)
      .post('/login')
      .send({ username: 'test', password: 'password' });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Login successful');
  });

  it('should return 401 for invalid credentials', async () => {
    const response = await request(app)
      .post('/login')
      .send({ username: 'wrong', password: 'credentials' });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid credentials');
  });
});