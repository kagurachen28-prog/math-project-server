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

// Configure Google OAuth
// Configure Google OAuth with user storage
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/api/auth/google/callback"
  },
  (accessToken, refreshToken, profile, done) => {
    db.get(
      'SELECT * FROM users WHERE provider = ? AND provider_id = ?',
      ['google', profile.id],
      (err, user) => {
        if (err) return done(err);
        
        if (!user) {
          // Create new user
          db.run(
            'INSERT INTO users (provider, provider_id, email, name) VALUES (?, ?, ?, ?)',
            ['google', profile.id, profile.emails[0].value, profile.displayName],
            function(err) {
              if (err) return done(err);
              db.get('SELECT * FROM users WHERE id = ?', [this.lastID], (err, newUser) => {
                done(err, newUser);
              });
            }
          );
        } else {
          // Existing user
          done(null, user);
        }
      }
    );
  }
));

// Configure Apple OAuth
const AppleStrategy = require('passport-apple');
passport.use(new AppleStrategy({
  clientID: process.env.APPLE_CLIENT_ID,
  teamID: process.env.APPLE_TEAM_ID,
  keyID: process.env.APPLE_KEY_ID,
  privateKeyString: process.env.APPLE_PRIVATE_KEY,
  callbackURL: "/api/auth/apple/callback",
  scope: ['name', 'email']
},
(accessToken, refreshToken, idToken, profile, done) => {
  const decoded = jwt.decode(idToken);
  const email = decoded.email;
  const name = profile.name ? `${profile.name.firstName} ${profile.name.lastName}` : null;
  
  db.get(
    'SELECT * FROM users WHERE provider = ? AND provider_id = ?',
    ['apple', decoded.sub],
    (err, user) => {
      if (err) return done(err);
      
      if (!user) {
        // Create new user
        db.run(
          'INSERT INTO users (provider, provider_id, email, name) VALUES (?, ?, ?, ?)',
          ['apple', decoded.sub, email, name],
          function(err) {
            if (err) return done(err);
            db.get('SELECT * FROM users WHERE id = ?', [this.lastID], (err, newUser) => {
              done(err, newUser);
            });
          }
        );
      } else {
        // Existing user
        done(null, user);
      }
    }
  );
}));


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

// Simple user serialization
passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

// Google OAuth routes
// Google OAuth routes
app.get('/api/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] }));

app.get('/api/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => {
    const token = jwt.sign(
      {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name
      },
      process.env.JWT_SECRET || 'default-secret',
      { expiresIn: '1h' }
    );
    res.json({
      success: true,
      user: req.user,
      token: token,
      message: 'Google login successful'
    });
  });

// Apple OAuth routes
app.get('/api/auth/apple',
  passport.authenticate('apple', { scope: ['name', 'email'] }));

app.get('/api/auth/apple/callback',
  passport.authenticate('apple', { failureRedirect: '/login' }),
  (req, res) => {
    const token = jwt.sign(
      {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name
      },
      process.env.JWT_SECRET || 'default-secret',
      { expiresIn: '1h' }
    );
    res.json({
      success: true,
      user: req.user,
      token: token,
      message: 'Apple login successful'
    });
  });

// Basic Auth login endpoint
/**
 * Login endpoint - handles user authentication
 * Supports both Basic Auth and form-based authentication
 * Returns JWT token on successful authentication
 */
app.post('/api/login', (req, res) => {
  // First try to get credentials from Basic Auth headers
  let credentials = auth(req);
  
  // If Basic Auth not provided, check for form data credentials
  if (!credentials && req.body.username && req.body.password) {
    credentials = {
      name: req.body.username,  // Map to expected credential fields
      pass: req.body.password
    };
  }

  // Validate credentials against hardcoded admin user
  // In production, this should validate against database
  if (!credentials || credentials.name !== 'admin' || credentials.pass !== 'password') {
    // Set authentication challenge and CORS headers
    res.set({
      'WWW-Authenticate': 'Basic realm="example"',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.status(401).json({
      error: 'Authentication required',
      message: 'Please provide valid credentials'
    });
  }
  
    
  }
  
  // Generate JWT token with 1 hour expiration
  const token = jwt.sign(
    { user: credentials.name },  // Payload
    process.env.JWT_SECRET || 'default-secret',  // Secret key
    { expiresIn: '1h' }  // Token expiration
  );
  
  // Set CORS header and return success response
  res.set('Access-Control-Allow-Origin', '*');
  res.json({
    success: true,
    user: credentials.name,
    token: token,  // JWT token for authenticated requests
    message: 'Login successful'
  });
});

// Logout endpoint
app.post('/api/logout', authenticate, (req, res) => {
  res.json({ message: 'Logout successful' });
});

// Knowledge Points API
// 1. Get number of categories
// 1. Get number of categories
app.get('/api/knowledge/category/count', authenticate, (req, res) => {
  db.get('SELECT COUNT(DISTINCT category) as count FROM knowledge_points',
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get category list
app.get('/api/knowledge/category/list', authenticate, (req, res) => {
  db.all('SELECT DISTINCT category FROM knowledge_points ORDER BY category',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.category));
  });
});

// 2. Get number of knowledge points for a category
// 3. Get subcategory count for a category
app.get('/api/knowledge/category/subcategory/count', authenticate, (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.get(
    'SELECT COUNT(DISTINCT subcategory) as count FROM knowledge_points WHERE category = ?',
    [category],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 4. Get subcategory list for a category
app.get('/api/knowledge/category/subcategory/list', authenticate, (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    'SELECT DISTINCT subcategory FROM knowledge_points WHERE category = ? ORDER BY subcategory',
    [category],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.subcategory));
    }
  );
});

// 4. Get knowledge points for category with pagination
app.get('/api/knowledge/points', authenticate, (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    `SELECT * FROM knowledge_points
     WHERE category = ?
     ORDER BY id ASC
     LIMIT ? OFFSET ?`,
    [category, to - from, from],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

// 2. Get number of subcategories for a category
// 5. Get formula count for a category
app.get('/api/knowledge/category/formula/count', authenticate, (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.get(
    'SELECT COUNT(*) as count FROM knowledge_points WHERE category = ?',
    [category],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 3. Get number of knowledge points for category and subcategory
app.get('/api/knowledge/points/count', authenticate, (req, res) => {
  const { category, subcategory } = req.query;
  if (!category || !subcategory) {
    return res.status(400).json({ 
      error: 'Both category and subcategory parameters are required' 
    });
  }

  db.get(
    'SELECT COUNT(*) as count FROM knowledge_points WHERE category = ? AND subcategory = ?',
    [category, subcategory],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 4. Get knowledge points with pagination
// 6. Get formula list for a category (with optional pagination)
app.get('/api/knowledge/category/formula/list', authenticate, (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    `SELECT * FROM knowledge_points
     WHERE category = ?
     ORDER BY id ASC
     LIMIT ? OFFSET ?`,
    [category, to - from, from],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

// Problems API
// 1. Get number of problem categories
app.get('/api/problems/category/count', authenticate, (req, res) => {
  db.get('SELECT COUNT(DISTINCT category) as count FROM problems',
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get problem category list
app.get('/api/problems/category/list', authenticate, (req, res) => {
  db.all('SELECT DISTINCT category FROM problems ORDER BY category',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.category));
  });
});

// Get random problems
app.get('/api/exam/random', authenticate, (req, res) => {
const count = parseInt(req.query.count) || 10; // Default to 10 if not specified

if (isNaN(count) || count <= 0) {
  return res.status(400).json({ error: 'Invalid count parameter - must be positive integer' });
}

db.all(
  `SELECT * FROM problems
   WHERE answer IS NOT NULL
   ORDER BY RANDOM()
   LIMIT ?`,
  [count],
  (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    // Parse JSON strings in options and solution
    const parsedRows = rows.map(row => ({
      ...row,
      options: JSON.parse(row.options),
      solution: JSON.parse(row.solution)
    }));
    
    res.json(parsedRows);
  }
);
});

// 3. Get problem count for a category
app.get('/api/problems/category/problem/count', authenticate, (req, res) => {
  const { category } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.get(
    'SELECT COUNT(*) as count FROM problems WHERE category = ?',
    [category],
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
    }
  );
});

// 4. Get problem list for a category
app.get('/api/problems/category/problem/list', authenticate, (req, res) => {
  const { category, from = 0, to = 100 } = req.query;
  if (!category) {
    return res.status(400).json({ error: 'Category parameter is required' });
  }

  db.all(
    `SELECT * FROM problems
     WHERE category = ?
     ORDER BY problem_index ASC
     LIMIT ? OFFSET ?`,
    [category, to - from, from],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      // Parse JSON fields
      const parsedRows = rows.map(row => ({
        ...row,
        options: JSON.parse(row.options),
        solution: JSON.parse(row.solution)
      }));
      res.json(parsedRows);
    }
  );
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
