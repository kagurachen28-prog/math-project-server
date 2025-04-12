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

const app = express();
const port = 8888;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Authentication middleware
const authenticate = (req, res, next) => {
  // Skip authentication for login endpoint
  if (req.path === '/api/login') {
    return next();
  }
  
  // Check for authenticated session first
  if (req.isAuthenticated()) {
    return next();
  }
  
  // Check for JWT token
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret');
      req.user = decoded; // Attach decoded user to request
      return next();
    } catch (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
  }
  
  // Fall back to Basic Auth
  const credentials = auth(req);
  console.log(credentials);
  if (!credentials ||
      credentials.username !== 'admin' ||
      credentials.pass !== 'password') {
    res.set('WWW-Authenticate', 'Basic realm="example"');
    return res.status(401).send('Authentication required');
  }
  next();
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
  }
}));

// API endpoint for controlled image access with subfolders
app.get('/api/images/*', authenticate, (req, res) => {
  const relativePath = req.params[0];
  
  // Normalize and validate the path
  const normalizedPath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(imagesDir, normalizedPath);
  
  // Verify the path is within the images directory
  if (!fullPath.startsWith(imagesDir + path.sep)) {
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
    
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.set('Content-Type', contentType);
    
    // Stream the image file
    const stream = fs.createReadStream(fullPath);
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
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating users table', err.message);
    } else {
      console.log('Users table ready');
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS problems (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    problem_index INTEGER NOT NULL,
    difficulty REAL,
    question TEXT NOT NULL,
    options TEXT NOT NULL,  -- JSON string
    answer TEXT,
    solution TEXT NOT NULL,  -- JSON string
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('Error creating problems table', err.message);
    } else {
      console.log('Problems table ready');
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
}

// Configure session
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true in production with HTTPS
}));

// Initialize passport
app.use(passport.initialize());
app.use(passport.session());

// Import and use auth routes
const authRoutes = require('./routes/authRoutes');
app.use('/', authRoutes);

// Import and use knowledge routes
const knowledgeRoutes = require('./routes/knowledgeRoutes');
app.use('/', authenticate, knowledgeRoutes);

// Import and use problems routes
const problemsRoutes = require('./routes/problemsRoutes');
app.use('/', authenticate, problemsRoutes);

// Import and use competition routes (no authentication)
const competitionRoutes = require('./routes/competitionRoutes');
app.use('/', competitionRoutes);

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
      questions.some(q => !Number.isInteger(q))) {
    return res.status(400).json({ error: 'Invalid submission data format' });
  }

  // Calculate score
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Get correct answers using parameterized query
    const placeholders = questions.map(() => '?').join(',');
    db.all(
      `SELECT problem_index, answer FROM problems
       WHERE problem_index IN (${placeholders})`,
      questions.map(q => parseInt(q, 10)), // Explicit type conversion
      (err, rows) => {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: err.message });
        }

        // Calculate score logic here
        
        db.run('COMMIT');
      }
    );
  });
});

// Exam submission endpoint
app.post('/api/exam/submit', authenticate, (req, res) => {
  const { questions, answers } = req.body;
  
  // Validate input types and format
  if (!Array.isArray(questions) || !Array.isArray(answers) ||
      questions.length !== answers.length || questions.length === 0 ||
      questions.some(q => !Number.isInteger(q))) {
    return res.status(400).json({ error: 'Invalid submission data format' });
  }

  // Calculate score
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Get correct answers using parameterized query
    const placeholders = questions.map(() => '?').join(',');
    db.all(
      `SELECT problem_index, answer FROM problems
       WHERE problem_index IN (${placeholders})`,
      questions.map(q => parseInt(q, 10)),
      (err, rows) => {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: err.message });
        }

        // Calculate score
        const correctAnswers = new Map(rows.map(row => [row.problem_index, row.answer]));
        const score = answers.reduce((acc, answer, index) => {
          return acc + (answer === correctAnswers.get(questions[index]) ? 1 : 0);
        }, 0);

        // Store exam results
        db.run(
          `INSERT INTO exams (user_id, questions, answers, score, total_questions)
           VALUES (?, ?, ?, ?, ?)`,
          [req.user.id, JSON.stringify(questions), JSON.stringify(answers), score, questions.length],
          (err) => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: err.message });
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
