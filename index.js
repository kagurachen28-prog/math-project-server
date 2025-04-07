require('dotenv').config();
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
    index INTEGER NOT NULL,
    difficulty REAL,
    question TEXT NOT NULL,
    options TEXT NOT NULL,  -- JSON string
    answer TEXT NOT NULL,
    solution TEXT NOT NULL,  -- JSON string
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('Error creating questions table', err.message);
    } else {
      console.log('Questions table ready');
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
      'WWW-Authenticate': 'Basic realm="example"', // Basic Auth challenge
      'Access-Control-Allow-Origin': '*',          // Allow CORS
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.status(401).json({
      error: 'Authentication required',
      message: 'Please provide valid credentials'
    });
  
    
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
app.get('/api/knowledge/categories/count', authenticate, (req, res) => {
  db.get('SELECT COUNT(DISTINCT category) as count FROM knowledge_points',
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get number of knowledge points for a category
app.get('/api/knowledge/category-points/count', authenticate, (req, res) => {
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
app.get('/api/knowledge/subcategories/count', authenticate, (req, res) => {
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
app.get('/api/knowledge/points', authenticate, (req, res) => {
  const { category, subcategory, from = 0, to = 10 } = req.query;
  if (!category) {
    return res.status(400).json({
      error: 'Category parameter is required'
    });
  }

  let query, params;
  if (subcategory) {
    query = `SELECT * FROM knowledge_points
             WHERE category = ? AND subcategory = ?
             ORDER BY id LIMIT ? OFFSET ?`;
    params = [category, subcategory, to - from, from];
  } else {
    query = `SELECT * FROM knowledge_points
             WHERE category = ?
             ORDER BY id LIMIT ? OFFSET ?`;
    params = [category, to - from, from];
  }

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Problems API
// 1. Get number of problem categories
app.get('/api/problems/categories/count', authenticate, (req, res) => {
  db.get('SELECT COUNT(DISTINCT category) as count FROM problems',
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ count: row.count });
  });
});

// 2. Get number of problems for a category
app.get('/api/problems/category/count', authenticate, (req, res) => {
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

// 3. Get problems for category with pagination
app.get('/api/problems/list', authenticate, (req, res) => {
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
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
