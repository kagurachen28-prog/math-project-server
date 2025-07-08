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

// Import i18n middleware
const { createI18nMiddleware } = require('./config/i18n');

// Import validation monitoring system
const setupValidationMonitoring = require('./monitoring/validation/setup');

// Import routers from the router directory
const authRoutes = require('./router/authRoutes');
const knowledgeRoutes = require('./router/knowledgeRoutes');
const competitionRoutes = require('./router/competitionRoutes');
const problemsRoutes = require('./router/problemsRoutes');
const examRoutes = require('./router/exams');
const examsNewRoutes = require('./router/examsNewRoutes');
const examResultsRoutes = require('./router/examResultsRoutes'); 
const examTemplateRoutes = require('./router/examTemplateRoutes');
const examGeneratorRoutes = require('./router/examGeneratorRoutes');
const examAIGeneratorRoutes = require('./router/examAIGeneratorRouter');
const knowledgeRoutesI18n = require('./router/knowledgeRoutesI18n');
const knowledgePointsRouter = require('./router/knowledge_points'); 
const schemaEditorRouter = require('./router/schemaEditorRouter');
const monitoringRoutes = require('./router/monitoringRoutes');
const dashboardRoutes = require('./router/dashboardRoutes');
const welcomeDashboardRoutes = require('./router/welcomeDashboardRoutes');
const formulaProgressRoutes = require('./router/formulaProgressRoutes');
const knowledgeReadStatusRoutes = require('./router/knowledgeReadStatusRoutes');
const adminRoutes = require('./router/adminRoutes');
const userProgressRoutes = require('./router/userProgressRoutes');
const pastPapersRoutes = require('./router/pastPapersRoutes');
// Temporarily comment out the userKnowledgeProgressRoutes due to missing model
// const userKnowledgeProgressRoutes = require('./router/userKnowledgeProgressRoutes');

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

// Use ONLY our custom CORS middleware to avoid configuration conflicts
// Remove the generic cors() middleware that might be interfering
const { corsMiddleware, corsErrorHandler } = require('./middleware/cors');

// Apply CORS middleware explicitly to ensure consistent handling
app.use(corsMiddleware);
app.use(corsErrorHandler);

// Middleware with custom JSON parsing to handle escaped characters
app.use(bodyParser.json({
  verify: (req, res, buf) => {
    try {
      // Store raw body for potential re-parsing
      req.rawBody = buf;
    } catch (err) {
      // Continue with default parsing
    }
  }
}));

// Custom error handler for JSON parsing errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    if (req.rawBody) {
      try {
        // Try to fix common escape sequence issues
        let bodyStr = req.rawBody.toString();
        
        // Fix double backslash before exclamation marks and other special chars
        bodyStr = bodyStr.replace(/\\\\([!@#$%^&*()_+\-=\[\]{}|;:,.<>?])/g, '\\$1');
        
        // Parse the corrected JSON
        req.body = JSON.parse(bodyStr);
        return next();
      } catch (parseErr) {
        // If fixing doesn't work, return the original error
        console.error('JSON parse error after correction attempt:', parseErr);
      }
    }
    
    console.error('JSON parse error:', {
      message: err.message,
      body: err.body,
      position: err.message.match(/position (\d+)/)?.[1],
      line: err.message.match(/line (\d+)/)?.[1],
      column: err.message.match(/column (\d+)/)?.[1]
    });
    
    return res.status(400).json({ 
      error: 'Invalid JSON format', 
      details: 'Please check your request body for properly escaped characters'
    });
  }
  next(err);
});

app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());

// Add i18n middleware
app.use(createI18nMiddleware());

// Authentication middleware
const authenticate = (req, res, next) => {
  // Skip authentication for login/register endpoints
  if (req.path === '/login' || req.path === '/register' || req.path.startsWith('/auth/') || req.path === '/public/health' || req.path.startsWith('/past-papers/')) {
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
const imagesDir = path.join(__dirname, '..', 'images');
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
const db = new sqlite3.Database(path.join(__dirname, '..', 'data', 'knowledge.db'), (err) => {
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

// Initialize validation monitoring system
setupValidationMonitoring(app, {
  enabled: process.env.ENABLE_VALIDATION_MONITORING !== 'false',
  errorTracking: {
    enabled: true,
    sampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0
  },
  performanceMonitoring: {
    enabled: true,
    sampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0
  }
});

// Apply routes with proper prefixes
// Auth routes don't need authentication
app.use('/api', authRoutes);

// Protected routes with authentication
app.use('/api', authenticate, knowledgeRoutes);
app.use('/api', authenticate, competitionRoutes);
app.use('/api', authenticate, problemsRoutes);
// Use only the new exam routes to avoid conflicts
app.use('/api', authenticate, examsNewRoutes); // New exam routes with problem management
app.use('/api/exam-results', examResultsRoutes); // Register exam results routes
app.use('/api', authenticate, examTemplateRoutes); // Exam template routes
app.use('/api/exam-generator', authenticate, examGeneratorRoutes); // Original exam generator routes
app.use('/api/exam-ai-generator', authenticate, examAIGeneratorRoutes); // New AI exam generator routes with competition rules
app.use('/api', authenticate, dashboardRoutes); // Dashboard routes
app.use('/api', authenticate, welcomeDashboardRoutes); // Welcome dashboard routes
app.use('/api', authenticate, formulaProgressRoutes); // Formula progress routes
app.use('/api', authenticate, knowledgeReadStatusRoutes); // Knowledge read status routes
app.use('/api/admin', authenticate, adminRoutes); // Admin routes
app.use('/api/user-progress', authenticate, userProgressRoutes); // User progress routes
app.use('/api/past-papers', pastPapersRoutes); // Past papers routes (mostly public endpoints)
// Register i18n knowledge routes with v2 prefix
app.use('/api/v2', authenticate, knowledgeRoutesI18n);
// Register our new internationalized knowledge points router
app.use('/api/knowledge', authenticate, knowledgePointsRouter);
// Register schema editor routes
app.use('/api/schema-editor', authenticate, schemaEditorRouter);
// Register monitoring routes
app.use('/api/monitoring', authenticate, monitoringRoutes);
// Register user knowledge progress routes
// app.use('/api/user-knowledge-progress', authenticate, userKnowledgeProgressRoutes);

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

// Centralized error handling middleware (must be after routes)
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);

// Only start the server if not being imported for testing
if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

// Export the app for testing
module.exports = app;
