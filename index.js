require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const jwt = require('jsonwebtoken');
const bodyParser = require('body-parser');
const cors = require('cors');
const auth = require('basic-auth');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
// Comment out CSRF protection for now until we can fix the configuration
// const csrfProtection = require('csurf');
const cookieParser = require('cookie-parser');

// Import anti-crawler middleware
const { applyAntiCrawler } = require('./middleware/antiCrawler');

// Import routers from the router directory instead of routes
const authRoutes = require('./router/authRoutes');
const knowledgeRoutes = require('./router/knowledgeRoutes');
const mockProblemsRoutes = require('./router/mockProblemsRoutes');
const pastPaperProblemsRoutes = require('./router/pastPaperProblemsRoutes');
const pastPapersRoutes = require('./router/pastPapersRoutes');
const competitionRoutes = require('./router/competitionRoutes');

const app = express();
const port = 8888;

// Enable trust proxy setting for express-rate-limit behind proxies
app.set('trust proxy', 1);

// Apply anti-crawler protection BEFORE other middleware
// Use a more lenient configuration during development
const isDevelopment = process.env.NODE_ENV !== 'production';

applyAntiCrawler(app, {
  // In development mode, disable the more aggressive protections 
  enableBlacklist: !isDevelopment,
  enableTokenCheck: !isDevelopment,
  enableHoneypots: !isDevelopment,
  // Keep basic protections but with higher thresholds
  enablePatternDetection: true,
  enableUserAgentCheck: true,
  enableReferrerCheck: true,
  enableHeadersCheck: true,
  enableRateLimiting: true
});

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Enhanced CORS configuration to prevent timeout issues
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',') 
  : ['http://localhost:3000'];

// Implement a more robust CORS handling
app.use((req, res, next) => {
  const origin = req.headers.origin;

  // Allow specific origins or non-browser requests
  if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
    // For browser requests, set appropriate headers
    if (origin) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Access-Token');
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header('Access-Control-Max-Age', '3600'); // Cache preflight request for 1 hour
      res.header('Access-Control-Expose-Headers', 'X-Access-Token, Authorization');
    }
  }
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  // Continue to the next middleware
  return next();
});

// Keep the existing CORS middleware as a fallback
app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (like mobile apps, curl requests)
    if (!origin) return callback(null, true);
    
    // Check if the origin is in the allowed list
    if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      return callback(null, true);
    } else {
      console.error(`Origin ${origin} not allowed by CORS policy`);
      return callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Origin', 'Accept', 'X-Access-Token'],
  exposedHeaders: ['Authorization', 'X-Access-Token'],
  maxAge: 3600
}));

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());

// Authentication middleware
const authenticate = (req, res, next) => {
  // Skip authentication for login/register endpoints
  if (req.path === '/login' || req.path === '/register' || req.path.startsWith('/auth/') || req.path === '/public/health') {
    return next();
  }
  
  // Check for authenticated session first
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  
  // Check for JWT token
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (token) {
    try {
      // Ensure JWT_SECRET is set, never use default
      if (!process.env.JWT_SECRET) {
        console.error('JWT_SECRET environment variable not set!');
        return res.status(500).json({ error: 'Server authentication configuration error' });
      }
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded; // Attach decoded user to request

      // Check if token needs to be refreshed (if less than 24 hours remaining)
      const timeUntilExpiry = decoded.exp - Math.floor(Date.now() / 1000);
      if (timeUntilExpiry < 24 * 60 * 60) {
        const newToken = jwt.sign(
          { id: decoded.id, email: decoded.email },
          process.env.JWT_SECRET,
          { expiresIn: '7d' }
        );
        res.set('Authorization', `Bearer ${newToken}`);
      }

      return next();
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
      }
      return res.status(403).json({ error: 'Invalid token' });
    }
  }
  
  // No valid authentication
  return res.status(401).json({ error: 'Authentication required' });
};

// Create images directory if it doesn't exist
const imagesDir = path.join(__dirname, 'images');
if (!fs.existsSync(imagesDir)) {
  fs.mkdirSync(imagesDir, { recursive: true });
}

// Serve static images
app.use('/images', express.static(imagesDir, {
  fallthrough: false,
  setHeaders: (res, path) => {
    res.set('Cache-Control', 'public, max-age=86400');
    res.set('X-Content-Type-Options', 'nosniff');
  }
}));

// API endpoint for controlled image access with subfolders
app.get('/api/images/*', authenticate, (req, res) => {
  const relativePath = req.params[0];
  
  // Strict path validation
  if (!relativePath || relativePath.includes('..') || relativePath.includes('\0')) {
    return res.status(403).json({ error: 'Invalid path' });
  }
  
  // Normalize and validate the path
  const normalizedPath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(imagesDir, normalizedPath);
  
  // Verify the path is within the images directory (add path.resolve for absolute path comparison)
  if (!path.resolve(fullPath).startsWith(path.resolve(imagesDir))) {
    return res.status(403).json({ error: 'Invalid image path' });
  }

  // Check if file exists and is an image
  fs.access(fullPath, fs.constants.R_OK, (err) => {
    if (err) {
      return res.status(404).json({ error: 'Image not found' });
    }

    // Set proper content type based on file extension
    const ext = path.extname(fullPath).toLowerCase();
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml'
    };
    
    // Only allow specific image extensions
    if (!mimeTypes[ext]) {
      return res.status(403).json({ error: 'Invalid file type' });
    }
    
    const contentType = mimeTypes[ext];
    res.set('Content-Type', contentType);
    res.set('X-Content-Type-Options', 'nosniff');
    
    // Stream the image file
    const stream = fs.createReadStream(fullPath);
    stream.on('error', (err) => {
      console.error('Error streaming file:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error streaming file' });
      }
    });
    stream.pipe(res);
  });
});

// SQLite database setup
const db = new sqlite3.Database('./knowledge.db', (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.run(`CREATE TABLE IF NOT EXISTS knowledge_points (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('Error creating table', err.message);
    } else {
      console.log('Knowledge points table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    email TEXT NOT NULL,
    name TEXT,
    password TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating users table', err.message);
    } else {
      console.log('Users table ready');
      
      // 检查password列是否存在，如果不存在则添加
      db.get("PRAGMA table_info(users)", (err, rows) => {
        if (err) {
          console.error('Error checking users table schema:', err);
          return;
        }
        
        if (rows && Array.isArray(rows) && !rows.some(row => row.name === 'password')) {
          db.run('ALTER TABLE users ADD COLUMN password TEXT', (err) => {
            if (err) {
              console.error('Error adding password column to users table:', err);
            } else {
              console.log('Password column added to users table.');
            }
          });
        }
      });
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS mock_problems (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    problem_index INTEGER NOT NULL,
    difficulty REAL,
    question TEXT NOT NULL,
    options TEXT NOT NULL,  -- JSON string
    answer TEXT,
    solution TEXT NOT NULL,  -- JSON string
    image_1 TEXT,
    image_2 TEXT,
    image_3 TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('Error creating mock_problems table', err.message);
    } else {
      console.log('Mock problems table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS past_paper_problems (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    paper_id INTEGER NOT NULL,
    question_number INTEGER NOT NULL,
    question TEXT NOT NULL,
    options TEXT,  -- JSON string (null for non-multiple choice)
    answer TEXT NOT NULL,
    solution TEXT NOT NULL,  -- JSON string
    points INTEGER DEFAULT 1,
    image_1 TEXT,
    image_2 TEXT,
    image_3 TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating past_paper_problems table', err.message);
    } else {
      console.log('Past paper problems table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS exams (
    exam_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    questions TEXT NOT NULL,       -- JSON array of problem indexes
    answers TEXT NOT NULL,        -- JSON array of answers
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`, (err) => {
    if (err) {
      console.error('Error creating exams table', err.message);
    } else {
      console.log('Exams table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS past_papers (
    paper_id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    difficulty REAL,
    duration INTEGER,
    competition_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(competition_id) REFERENCES competitions(id)
  )`, (err) => {
    if (err) {
      console.error('Error creating past_papers table', err.message);
    } else {
      console.log('Past papers table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS paper_problems (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    paper_id INTEGER NOT NULL,
    problem_type TEXT NOT NULL,  -- "mock" or "past_paper"
    problem_id INTEGER NOT NULL,
    question_order INTEGER NOT NULL,
    points INTEGER DEFAULT 1,
    FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating paper_problems table', err.message);
    } else {
      console.log('Paper problems table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS user_paper_attempts (
    attempt_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    paper_id INTEGER NOT NULL,
    answers TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_points INTEGER NOT NULL,
    completed BOOLEAN DEFAULT 1,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(paper_id) REFERENCES past_papers(paper_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating user_paper_attempts table', err.message);
    } else {
      console.log('User paper attempts table ready');
    }
  });
}

// Configure session
app.use(session({
  secret: process.env.SESSION_SECRET || (function() {
    console.error('WARNING: SESSION_SECRET environment variable not set!');
    return require('crypto').randomBytes(64).toString('hex'); // Generate random for dev only
  })(),
  resave: false,
  saveUninitialized: false,
  rolling: true, // Refresh session with each request
  cookie: {
    secure: process.env.NODE_ENV === 'production', // Only use secure cookies in production
    httpOnly: true, // Prevents client-side JS from reading the cookie
    sameSite: 'strict', // CSRF protection
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
}));

// Initialize passport
app.use(passport.initialize());
app.use(passport.session());

// Apply routes with proper prefixes
// Auth routes don't need authentication
app.use('/api', authRoutes);

// Protected routes with authentication
app.use('/api', authenticate, knowledgeRoutes);
app.use('/api', authenticate, mockProblemsRoutes);
app.use('/api', authenticate, pastPaperProblemsRoutes);
app.use('/api', authenticate, pastPapersRoutes);

// Competition routes are public
app.use('/api', competitionRoutes);

// 公共健康检查端点 - 不需要认证
app.get('/api/public/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// 原来的健康检查端点(需要认证)
app.get('/api/health', authenticate, (req, res) => {
  res.json({ status: 'ok' });
});

// Payment endpoints
app.post('/api/payment/create-intent', authenticate, async (req, res) => {
  try {
    const { amount, currency = 'usd' } = req.body;
    
    if (!amount) {
      return res.status(400).json({ error: 'Amount is required' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency,
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY
    });
  } catch (err) {
    console.error('Error creating payment intent:', err);
    res.status(500).json({ error: err.message });
  }
});

// Stripe webhook handler
app.post('/api/payment/webhook',
  bodyParser.raw({ type: 'application/json' }),
  (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle payment events
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        console.log('Payment succeeded:', paymentIntent.id);
        break;
      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        console.log('Payment failed:', failedPayment.id);
        break;
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  }
);

// Start server
app.post('/api/exam/submit', authenticate, (req, res) => {
  const { questions, answers } = req.body;
  
  // Validate input types and format
  if (!Array.isArray(questions) || !Array.isArray(answers) ||
      questions.length !== answers.length || questions.length === 0 ||
      questions.some(q => !Number.isInteger(q)) ||
      questions.length > 100) { // Limit max number of questions
    return res.status(400).json({ error: 'Invalid submission data format' });
  }

  // Calculate score
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Get correct answers using parameterized query
    const placeholders = questions.map(() => '?').join(',');
    db.all(
      `SELECT problem_index, answer FROM mock_problems
       WHERE problem_index IN (${placeholders})`,
      questions.map(q => parseInt(q, 10)), // Explicit type conversion
      (err, rows) => {
        if (err) {
          db.run('ROLLBACK');
          console.error('Database error:', err);
          return res.status(500).json({ error: 'Database error' });
        }

        // Calculate score
        const correctAnswers = new Map(rows.map(row => [row.problem_index, row.answer]));
        const score = answers.reduce((acc, answer, index) => {
          return acc + (answer === correctAnswers.get(questions[index]) ? 1 : 0);
        }, 0);

        // Store exam results
        if (!req.user || !req.user.id) {
          db.run('ROLLBACK');
          return res.status(401).json({ error: 'User not authenticated' });
        }
        
        db.run(
          `INSERT INTO exams (user_id, questions, answers, score, total_questions)
           VALUES (?, ?, ?, ?, ?)`,
          [req.user.id, JSON.stringify(questions), JSON.stringify(answers), score, questions.length],
          (err) => {
            if (err) {
              db.run('ROLLBACK');
              console.error('Failed to save exam:', err);
              return res.status(500).json({ error: 'Database error' });
            }
            db.run('COMMIT');
            res.json({
              success: true,
              score: score,
              total: questions.length
            });
          }
        );
      }
    );
  });
});

// Exam history endpoint
app.get('/api/exam/history', authenticate, (req, res) => {
  db.all(
    `SELECT exam_id, timestamp, score, total_questions
     FROM exams
     WHERE user_id = ?
     ORDER BY timestamp DESC
     LIMIT 100`,
    [req.user.id],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => ({
        examId: row.exam_id,
        timestamp: row.timestamp,
        score: row.score,
        total: row.total_questions
      })));
    }
  );
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
