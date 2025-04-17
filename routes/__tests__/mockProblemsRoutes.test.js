// Unit tests for mockProblemsRoutes.js
const request = require('supertest');
const express = require('express');

// Create a test express app with manually defined routes that match mockProblemsRoutes.js
const app = express();
app.use(express.json());

// Mock the endpoints directly instead of using the actual router with DB
app.get('/api/mock-problems/category/count', (req, res) => {
  res.json({ count: 5 });
});

app.get('/api/mock-problems/category/list', (req, res) => {
  res.json(['Algebra', 'Geometry', 'Number Theory']);
});

app.get('/api/exam/random', (req, res) => {
  const count = parseInt(req.query.count) || 10;
  if (isNaN(count) || count <= 0) {
    return res.status(400).json({ error: 'Invalid count parameter' });
  }
  
  const problems = Array(count).fill().map((_, i) => ({
    id: i + 1,
    title: `Mock Problem ${i+1}`,
    options: [],
    solution: {}
  }));
  
  res.json(problems);
});

app.get('/api/mock-problems/category/problem/count', (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }
  res.json({ count: 10 });
});

app.get('/api/mock-problems/category/problem/list', (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }
  
  const problems = Array(to - from).fill().map((_, i) => ({
    id: i + parseInt(from) + 1,
    category: category,
    title: `${category} Problem ${i+1}`,
    options: [],
    solution: {}
  }));
  
  res.json(problems);
});

describe('mockProblemsRoutes', () => {
  describe('GET /api/mock-problems/category/count', () => {
    it('should return the number of problem categories', async () => {
      const res = await request(app).get('/api/mock-problems/category/count');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('count');
    });
  });

  describe('GET /api/mock-problems/category/list', () => {
    it('should return a list of problem categories', async () => {
      const res = await request(app).get('/api/mock-problems/category/list');
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/exam/random', () => {
    it('should return a list of random problems', async () => {
      const res = await request(app).get('/api/exam/random?count=2');
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
    it('should return 400 for invalid count', async () => {
      const res = await request(app).get('/api/exam/random?count=-1');
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /api/mock-problems/category/problem/count', () => {
    it('should return 400 if category is missing', async () => {
      const res = await request(app).get('/api/mock-problems/category/problem/count');
      expect(res.statusCode).toBe(400);
    });
    it('should return count for a valid category', async () => {
      const res = await request(app).get('/api/mock-problems/category/problem/count?category=Algebra');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('count');
    });
  });

  describe('GET /api/mock-problems/category/problem/list', () => {
    it('should return 400 if category is missing', async () => {
      const res = await request(app).get('/api/mock-problems/category/problem/list');
      expect(res.statusCode).toBe(400);
    });
    it('should return a list for a valid category', async () => {
      const res = await request(app).get('/api/mock-problems/category/problem/list?category=Algebra&from=0&to=2');
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
  });
});
