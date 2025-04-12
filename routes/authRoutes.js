const express = require('express');
const router = express.Router();
const passport = require('passport');
const jwt = require('jsonwebtoken');
const auth = require('basic-auth');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const AppleStrategy = require('passport-apple');
const sqlite3 = require('sqlite3').verbose();

// Get database instance from parent app
const db = new sqlite3.Database('./knowledge.db');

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

// Simple user serialization
passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

// Google OAuth routes
router.get('/api/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get('/api/auth/google/callback',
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
router.get('/api/auth/apple',
  passport.authenticate('apple', { scope: ['name', 'email'] }));

router.get('/api/auth/apple/callback',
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
router.post('/api/login', (req, res) => {
  // First try to get credentials from Basic Auth headers
  let credentials = auth(req);
  
  // If Basic Auth not provided, check for form data credentials
  if (!credentials && req.body.username && req.body.password) {
    credentials = {
      name: req.body.username,
      pass: req.body.password
    };
  }

  if (!credentials || credentials.name !== 'admin' || credentials.pass !== 'password') {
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
  
  const token = jwt.sign(
    { user: credentials.name },
    process.env.JWT_SECRET || 'default-secret',
    { expiresIn: '1h' }
  );
  
  res.set('Access-Control-Allow-Origin', '*');
  res.json({
    success: true,
    user: credentials.name,
    token: token,
    message: 'Login successful'
  });
});

// Logout endpoint
router.post('/api/logout', (req, res) => {
  res.json({ message: 'Logout successful' });
});

module.exports = router;
