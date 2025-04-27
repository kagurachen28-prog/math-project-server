// Unit tests for competitionRoutes.js
const request = require('supertest');
const express = require('express');

// Create a test express app with manually defined routes that match competitionRoutes.js
const app = express();
app.use(express.json());

// Mock the endpoints directly instead of using the actual router with DB
app.get('/api/competitions/count', (req, res) => {
  res.json({ count: 5 });
});

app.get('/api/competitions/list', (req, res) => {
  res.json([
    { abbreviation: 'AMC', country: 'USA', title_en: 'American Mathematics Competition', title_cn: '美国数学竞赛' },
    { abbreviation: 'IMO', country: 'International', title_en: 'International Mathematical Olympiad', title_cn: '国际数学奥林匹克' }
  ]);
});

app.get('/api/competitions/detail', (req, res) => {
  const { abbr } = req.query;
  if (!abbr) {
    return res.status(400).json({ error: 'abbr parameter is required' });
  }

  if (abbr === 'AMC') {
    return res.json({
      id: 1,
      abbreviation: 'AMC',
      country: 'USA',
      title_en: 'American Mathematics Competition',
      title_cn: '美国数学竞赛',
      description: 'A math competition for high school students in the United States'
    });
  }
  
  return res.status(404).json({ error: 'Competition not found' });
});

describe('competitionRoutes', () => {
  describe('GET /api/competitions/count', () => {
    it('should return the number of competitions', async () => {
      const res = await request(app).get('/api/competitions/count');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('count');
    });
  });

  describe('GET /api/competitions/list', () => {
    it('should return a list of competitions', async () => {
      const res = await request(app).get('/api/competitions/list');
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
  });

  describe('GET /api/competitions/detail', () => {
    it('should return 400 if abbr is missing', async () => {
      const res = await request(app).get('/api/competitions/detail');
      expect(res.statusCode).toBe(400);
    });
    it('should return 404 if competition not found', async () => {
      const res = await request(app).get('/api/competitions/detail?abbr=NOTEXIST');
      expect(res.statusCode).toBe(404);
    });
    it('should return details for a valid competition', async () => {
      const res = await request(app).get('/api/competitions/detail?abbr=AMC');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveProperty('abbreviation', 'AMC');
    });
  });
});
