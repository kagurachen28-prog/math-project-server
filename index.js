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
}

// Configure Google OAuth
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/api/auth/google/callback"
  },
  (accessToken, refreshToken, profile, done) => {
    // For now just pass the profile through
    return done(null, profile);
  }
));

// Authentication middleware
const authenticate = (req, res, next) => {
  // Skip authentication for login endpoint
  if (req.path === '/api/login') {
    return next();
  }
  
  // Check for Google session first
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
  if (!credentials ||
      credentials.name !== 'admin' ||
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
app.get('/api/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] }));

app.get('/api/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login' }),
  (req, res) => {
    const token = jwt.sign(
      {
        user: req.user.displayName,
        email: req.user.emails[0].value
      },
      process.env.JWT_SECRET || 'default-secret',
      { expiresIn: '1h' }
    );
    res.json({
      success: true,
      user: req.user.displayName,
      email: req.user.emails[0].value,
      token: token,
      message: 'Google login successful'
    });
  });

// Basic Auth login endpoint
app.post('/api/login', authenticate, (req, res) => {
  const credentials = auth(req);
  const token = jwt.sign(
    { user: credentials.name },
    process.env.JWT_SECRET || 'default-secret',
    { expiresIn: '1h' }
  );
  res.json({
    success: true,
    user: credentials.name,
    token: token,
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
