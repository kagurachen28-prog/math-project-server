const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../data/math_problems.db');

// In-memory cache for frequently used configurations
const configCache = new Map();
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

// Simple problem selection algorithm based on difficulty and criteria
async function generateExamWithAI(config) {
  const {
    title,
    competition_id,
    question_count,
    difficulty_distribution,
    topics,
    exclude_topics,
    ai_model,
    custom_prompt,
    time_limit,
    year_range
  } = config;
  
  const db = new sqlite3.Database(DB_PATH);
  
  return new Promise((resolve, reject) => {
    // Build query to select problems based on criteria
    let baseQuery = `
      SELECT 
        p.id as problem_id,
        p.title,
        p.question,
        p.answer,
        p.difficulty,
        p.topic,
        p.competition_id,
        p.year,
        ps.solution,
        ps.explanation,
        c.name as competition_name
      FROM problems p
      LEFT JOIN problem_solutions ps ON p.id = ps.problem_id
      LEFT JOIN competitions c ON p.competition_id = c.id
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by competition if specified
    if (competition_id && competition_id !== 'any') {
      baseQuery += ' AND p.competition_id = ?';
      params.push(competition_id);
    }
    
    // Filter by topics if specified
    if (topics && topics.length > 0) {
      const topicPlaceholders = topics.map(() => '?').join(',');
      baseQuery += ` AND p.topic IN (${topicPlaceholders})`;
      params.push(...topics);
    }
    
    // Exclude topics if specified
    if (exclude_topics && exclude_topics.length > 0) {
      const excludePlaceholders = exclude_topics.map(() => '?').join(',');
      baseQuery += ` AND p.topic NOT IN (${excludePlaceholders})`;
      params.push(...exclude_topics);
    }
    
    // Filter by year range if specified
    if (year_range) {
      if (year_range.start) {
        baseQuery += ' AND p.year >= ?';
        params.push(year_range.start);
      }
      if (year_range.end) {
        baseQuery += ' AND p.year <= ?';
        params.push(year_range.end);
      }
    }
    
    // Fetch all matching problems
    db.all(baseQuery, params, async (err, allProblems) => {
      if (err) {
        db.close();
        return reject(err);
      }
      
      try {
        // Group problems by difficulty
        const problemsByDifficulty = {
          1: [], // Easy
          2: [], // Medium
          3: [], // Hard
          4: [], // Very Hard
          5: []  // Expert
        };
        
        allProblems.forEach(problem => {
          const diff = problem.difficulty || 2;
          if (problemsByDifficulty[diff]) {
            problemsByDifficulty[diff].push(problem);
          }
        });
        
        // Select problems based on difficulty distribution
        const selectedProblems = [];
        const distribution = {
          easy: difficulty_distribution?.easy || 8,
          medium: difficulty_distribution?.medium || 12,
          hard: difficulty_distribution?.hard || 5
        };
        
        // Helper function to randomly select n items from array
        const selectRandom = (arr, n) => {
          const shuffled = [...arr].sort(() => 0.5 - Math.random());
          return shuffled.slice(0, Math.min(n, arr.length));
        };
        
        // Select easy problems (difficulty 1-2)
        const easyProblems = [
          ...problemsByDifficulty[1],
          ...problemsByDifficulty[2]
        ];
        selectedProblems.push(...selectRandom(easyProblems, distribution.easy));
        
        // Select medium problems (difficulty 2-3)
        const mediumProblems = [
          ...problemsByDifficulty[2],
          ...problemsByDifficulty[3]
        ];
        selectedProblems.push(...selectRandom(
          mediumProblems.filter(p => !selectedProblems.includes(p)),
          distribution.medium
        ));
        
        // Select hard problems (difficulty 3-5)
        const hardProblems = [
          ...problemsByDifficulty[3],
          ...problemsByDifficulty[4],
          ...problemsByDifficulty[5]
        ];
        selectedProblems.push(...selectRandom(
          hardProblems.filter(p => !selectedProblems.includes(p)),
          distribution.hard
        ));
        
        // If we don't have enough problems, fill with any available
        if (selectedProblems.length < question_count) {
          const remainingProblems = allProblems.filter(p => !selectedProblems.includes(p));
          selectedProblems.push(...selectRandom(
            remainingProblems,
            question_count - selectedProblems.length
          ));
        }
        
        // Format problems for exam
        const formattedProblems = selectedProblems.map((problem, index) => ({
          problem_id: problem.problem_id,
          problem_index: index + 1,
          order_index: index + 1,
          title: problem.title,
          question: problem.question,
          answer: problem.answer,
          difficulty: problem.difficulty,
          topic: problem.topic,
          points: 5, // Default 5 points per problem
          solution: problem.solution || problem.explanation || '',
          competition_name: problem.competition_name,
          year: problem.year
        }));
        
        // Calculate statistics
        const actualDifficultyStats = {
          easy: formattedProblems.filter(p => p.difficulty <= 2).length,
          medium: formattedProblems.filter(p => p.difficulty === 3).length,
          hard: formattedProblems.filter(p => p.difficulty >= 4).length
        };
        
        const topicsCovered = [...new Set(formattedProblems.map(p => p.topic).filter(Boolean))];
        
        // Calculate quality score based on how well we matched the requested distribution
        const requestedTotal = distribution.easy + distribution.medium + distribution.hard;
        const actualTotal = formattedProblems.length;
        const matchScore = Math.min(actualTotal / Math.max(requestedTotal, 1), 1);
        const qualityScore = Math.round(matchScore * 5 * 10) / 10; // 0-5 scale
        
        db.close();
        
        resolve({
          exam_id: uuidv4(),
          title,
          competition_id,
          problems: formattedProblems,
          model_name: ai_model || 'rule-based',
          generation_time: 0.5,
          credits_used: 0, // No credits for rule-based generation
          quality_score: qualityScore,
          difficulty_stats: actualDifficultyStats,
          topics_covered: topicsCovered,
          total_problems_available: allProblems.length,
          selection_criteria: {
            competition: competition_id,
            topics: topics,
            excluded_topics: exclude_topics,
            year_range: year_range
          }
        });
      } catch (error) {
        db.close();
        reject(error);
      }
    });
  });
}

// Helper function to create cache key from config
function createCacheKey(config) {
  const key = {
    competition_id: config.competition_id,
    question_count: config.question_count,
    difficulty_distribution: config.difficulty_distribution,
    topics: config.topics?.sort(),
    exclude_topics: config.exclude_topics?.sort()
  };
  return JSON.stringify(key);
}

// Check if cached result exists and is still valid
function getCachedResult(cacheKey) {
  const cached = configCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

// Save result to cache
function cacheResult(cacheKey, data) {
  configCache.set(cacheKey, {
    data: data,
    timestamp: Date.now(),
    usage_count: (configCache.get(cacheKey)?.usage_count || 0) + 1
  });
  
  // Limit cache size to 100 entries
  if (configCache.size > 100) {
    // Remove oldest entry
    const oldestKey = [...configCache.entries()]
      .sort((a, b) => a[1].timestamp - b[1].timestamp)[0][0];
    configCache.delete(oldestKey);
  }
}

/**
 * Generate exam using AI
 * POST /api/exam-generator/generate
 */
router.post('/generate', async (req, res) => {
  try {
    const config = req.body;
    const cacheKey = createCacheKey(config);
    
    // Validate required fields
    if (!config.title || !config.question_count || !config.ai_model) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }
    
    // Check cache first
    let generatedExam;
    const cachedResult = getCachedResult(cacheKey);
    
    if (cachedResult && !config.force_regenerate) {
      // Use cached problems but generate new exam ID
      generatedExam = {
        ...cachedResult,
        exam_id: uuidv4(),
        title: config.title,
        from_cache: true,
        cache_hit: true
      };
    } else {
      // Generate new exam
      generatedExam = await generateExamWithAI(config);
      
      // Cache the result (excluding unique identifiers)
      const cacheData = {
        ...generatedExam,
        exam_id: undefined,
        title: undefined
      };
      cacheResult(cacheKey, cacheData);
    }
    
    // Save generation record to database
    const db = new sqlite3.Database(DB_PATH);
    const generationId = uuidv4();
    
    db.run(`
      INSERT INTO exam_ai_generated (
        id, competition_id, year, paper_type, duration_minutes,
        total_score, user_id, is_public, prompt, model_version,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `, [
      generationId,
      config.competition_id,
      new Date().getFullYear(),
      'AI Generated',
      config.time_limit || 75,
      config.question_count * 5,
      config.user_id,
      0,
      config.custom_prompt || `Generated ${config.question_count} problems`,
      config.ai_model
    ], function(err) {
      if (err) {
        db.close();
        console.error('Error saving generation record:', err);
        return res.status(500).json({
          success: false,
          message: 'Failed to save generation record'
        });
      }
      
      // Save exam details
      db.run(`
        INSERT INTO exam_details (exam_id, exam_type, language, title, description)
        VALUES (?, ?, ?, ?, ?)
      `, [
        generationId,
        'ai_generated',
        'en',
        config.title,
        config.description || 'AI-generated exam'
      ], (err) => {
        db.close();
        
        if (err) {
          console.error('Error saving exam details:', err);
        }
        
        res.json({
          success: true,
          data: {
            ...generatedExam,
            exam_data: {
              id: generationId,
              title: config.title,
              competition_id: config.competition_id,
              duration_minutes: config.time_limit,
              type: 'ai_generated'
            }
          }
        });
      });
    });
  } catch (error) {
    console.error('Error generating exam:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate exam'
    });
  }
});

/**
 * Get generation history
 * GET /api/exam-generator/history
 */
router.get('/history', (req, res) => {
  const userId = req.query.user_id || req.headers['x-user-id'];
  const limit = parseInt(req.query.limit) || 10;
  
  const db = new sqlite3.Database(DB_PATH);
  
  let sql = `
    SELECT 
      e.id, e.competition_id, e.year, e.duration_minutes,
      e.total_score, e.model_version as model_name, e.created_at as generated_at,
      ed.title, ed.description,
      (SELECT COUNT(*) FROM exam_problems WHERE exam_id = e.id AND exam_type = 'ai_generated') as question_count
    FROM exam_ai_generated e
    LEFT JOIN exam_details ed ON e.id = ed.exam_id AND ed.exam_type = 'ai_generated' AND ed.language = 'en'
    WHERE 1=1
  `;
  
  const params = [];
  
  if (userId) {
    sql += ' AND e.user_id = ?';
    params.push(userId);
  }
  
  sql += ' ORDER BY e.created_at DESC LIMIT ?';
  params.push(limit);
  
  db.all(sql, params, (err, rows) => {
    db.close();
    
    if (err) {
      console.error('Error fetching generation history:', err);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch generation history'
      });
    }
    
    res.json({
      success: true,
      history: rows
    });
  });
});

/**
 * Get available AI models
 * GET /api/exam-generator/models
 */
router.get('/models', (req, res) => {
  res.json({
    success: true,
    models: [
      {
        id: 'gpt-4',
        name: 'GPT-4',
        description: 'Most capable model for complex problems',
        cost_per_problem: 2,
        capabilities: ['algebra', 'geometry', 'calculus', 'word_problems']
      },
      {
        id: 'gpt-3.5-turbo',
        name: 'GPT-3.5 Turbo',
        description: 'Fast and efficient for standard problems',
        cost_per_problem: 1,
        capabilities: ['algebra', 'geometry', 'basic_calculus']
      },
      {
        id: 'claude-3',
        name: 'Claude 3',
        description: 'Excellent for mathematical reasoning',
        cost_per_problem: 2,
        capabilities: ['algebra', 'geometry', 'proofs', 'logic']
      },
      {
        id: 'gemini-pro',
        name: 'Gemini Pro',
        description: 'Google\'s advanced AI model',
        cost_per_problem: 1.5,
        capabilities: ['algebra', 'geometry', 'statistics']
      }
    ]
  });
});

/**
 * Get generation templates
 * GET /api/exam-generator/templates
 */
router.get('/templates', (req, res) => {
  res.json({
    success: true,
    templates: [
      {
        id: 'amc8-standard',
        name: 'AMC 8 Standard',
        description: 'Standard AMC 8 exam format',
        config: {
          question_count: 25,
          time_limit: 40,
          difficulty_distribution: { easy: 10, medium: 10, hard: 5 }
        }
      },
      {
        id: 'amc10-standard',
        name: 'AMC 10 Standard',
        description: 'Standard AMC 10 exam format',
        config: {
          question_count: 25,
          time_limit: 75,
          difficulty_distribution: { easy: 8, medium: 12, hard: 5 }
        }
      },
      {
        id: 'quick-practice',
        name: 'Quick Practice',
        description: '10-question practice set',
        config: {
          question_count: 10,
          time_limit: 30,
          difficulty_distribution: { easy: 3, medium: 5, hard: 2 }
        }
      }
    ]
  });
});

/**
 * Get cache statistics
 * GET /api/exam-generator/cache-stats
 */
router.get('/cache-stats', (req, res) => {
  const stats = {
    cache_size: configCache.size,
    cache_entries: [...configCache.entries()].map(([key, value]) => ({
      key: key,
      usage_count: value.usage_count,
      timestamp: new Date(value.timestamp).toISOString(),
      age_minutes: Math.round((Date.now() - value.timestamp) / 60000)
    })).sort((a, b) => b.usage_count - a.usage_count),
    popular_configs: [...configCache.entries()]
      .sort((a, b) => b[1].usage_count - a[1].usage_count)
      .slice(0, 5)
      .map(([key, value]) => ({
        config: JSON.parse(key),
        usage_count: value.usage_count
      }))
  };
  
  res.json({
    success: true,
    stats
  });
});

/**
 * Clear cache
 * POST /api/exam-generator/clear-cache
 */
router.post('/clear-cache', (req, res) => {
  const sizeBefore = configCache.size;
  configCache.clear();
  
  res.json({
    success: true,
    message: `Cache cleared. Removed ${sizeBefore} entries.`
  });
});

/**
 * Save user configuration
 * POST /api/exam-generator/save-config
 */
router.post('/save-config', (req, res) => {
  const { name, config, user_id } = req.body;
  
  if (!name || !config || !user_id) {
    return res.status(400).json({
      success: false,
      message: 'Missing required fields'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  const configId = uuidv4();
  
  // Create saved_configs table if it doesn't exist
  db.run(`
    CREATE TABLE IF NOT EXISTS saved_exam_configs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      config TEXT NOT NULL,
      usage_count INTEGER DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      db.close();
      return res.status(500).json({
        success: false,
        message: 'Failed to create table'
      });
    }
    
    // Save configuration
    db.run(`
      INSERT INTO saved_exam_configs (id, user_id, name, config)
      VALUES (?, ?, ?, ?)
    `, [configId, user_id, name, JSON.stringify(config)], function(err) {
      db.close();
      
      if (err) {
        return res.status(500).json({
          success: false,
          message: 'Failed to save configuration'
        });
      }
      
      res.json({
        success: true,
        data: {
          id: configId,
          name,
          config
        }
      });
    });
  });
});

/**
 * Get saved configurations
 * GET /api/exam-generator/saved-configs
 */
router.get('/saved-configs', (req, res) => {
  const userId = req.query.user_id;
  
  if (!userId) {
    return res.status(400).json({
      success: false,
      message: 'User ID required'
    });
  }
  
  const db = new sqlite3.Database(DB_PATH);
  
  db.all(`
    SELECT id, name, config, usage_count, created_at, updated_at
    FROM saved_exam_configs
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT 20
  `, [userId], (err, rows) => {
    db.close();
    
    if (err) {
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch configurations'
      });
    }
    
    const configs = rows.map(row => ({
      ...row,
      config: JSON.parse(row.config)
    }));
    
    res.json({
      success: true,
      configurations: configs
    });
  });
});

module.exports = router;