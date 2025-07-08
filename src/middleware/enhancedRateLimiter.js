// filepath: /Users/touchskyer/Code/Jingxia/math-project/math-project-server/src/middleware/enhancedRateLimiter.js
const rateLimit = require('express-rate-limit');
const { isBlacklisted, blacklistIP } = require('./ipBlacklist');
const { SecurityViolationError } = require('../utils/errors/SecurityErrors');
const { isLocalIP, isLocalForwarded } = require('./antiCrawler');
const { 
  getStandardErrorMessage, 
  getApiErrorMessage, 
  getAuthErrorMessage, 
  getBurstErrorMessage, 
  getResourceErrorMessage,
  calculateRetryAfter 
} = require('./rateLimitMessages');

// Create a memory store with dynamic key expiration
class AdvancedMemoryStore {
  constructor() {
    this.store = new Map();
    this.cleanupInterval = setInterval(() => this.cleanup(), 15 * 60 * 1000); // Clean every 15 minutes
  }

  // Get current hits for a key
  get(key) {
    if (!this.store.has(key)) return 0;
    const record = this.store.get(key);
    if (record.expires <= Date.now()) {
      this.store.delete(key);
      return 0;
    }
    return record.hits;
  }

  // Increment hits for a key
  increment(key, windowMs) {
    const now = Date.now();
    const expires = now + windowMs;
    
    if (!this.store.has(key)) {
      this.store.set(key, { hits: 1, lastRequest: now, expires });
    } else {
      const record = this.store.get(key);
      record.hits += 1;
      record.lastRequest = now;
      record.expires = expires;
    }
    
    return this.store.get(key).hits;
  }

  // Reset a key
  reset(key) {
    return this.store.delete(key);
  }

  // Clean up expired keys
  cleanup() {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (record.expires <= now) {
        this.store.delete(key);
      }
    }
  }

  // Destroy the store and clear interval
  destroy() {
    clearInterval(this.cleanupInterval);
    this.store.clear();
  }
}

// Advanced options for different types of endpoints
const standardStore = new AdvancedMemoryStore();
const apiStore = new AdvancedMemoryStore();
const authStore = new AdvancedMemoryStore();

// Standard tier rate limiter: 100 requests per 15 minutes
const standardLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Rate limit exceeded. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  skip: (req) => process.env.DISABLE_RATE_LIMITING === 'true' || isLocalIP(req.ip) || isLocalForwarded(req),
  keyGenerator: (req) => {
    // Use IP combined with user agent for better uniqueness
    const userAgent = req.headers['user-agent'] || 'unknown';
    // Use first 20 chars of UA to avoid huge keys but maintain uniqueness
    const shortUA = userAgent.substring(0, 20);
    return `${req.ip}:${shortUA}`;
  },
  handler: (req, res, next, options) => {
    // Add random delay to rate limited responses (1-2 seconds)
    const delay = 1000 + Math.random() * 1000;
    setTimeout(() => {
      const errorMessage = getStandardErrorMessage(req, calculateRetryAfter(options.windowMs));
      res.status(429).json(errorMessage);
    }, delay);
  },
  store: standardStore
});

// API endpoint rate limiter: 50 requests per 5 minutes
const apiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 50,
  message: { error: 'API rate limit exceeded. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  skip: (req) => process.env.DISABLE_RATE_LIMITING === 'true' || isLocalIP(req.ip) || isLocalForwarded(req),
  keyGenerator: (req) => {
    // Use IP combined with endpoint path for more precise control
    const path = req.path.split('/').slice(0, 3).join('/'); // Group by base path
    return `${req.ip}:${path}`;
  },
  handler: (req, res, next, options) => {
    // Log excessive API usage for monitoring
    console.warn(`API rate limit exceeded for IP ${req.ip} on ${req.path}`);
    
    // Add random delay (1-2 seconds)
    const delay = 1000 + Math.random() * 1000;
    setTimeout(() => {
      const errorMessage = getApiErrorMessage(req, calculateRetryAfter(options.windowMs));
      res.status(429).json(errorMessage);
    }, delay);
    
    // If client exceeds API limit by 2x, add to suspicious patterns
    const hits = apiStore.get(`${req.ip}:${req.path.split('/').slice(0, 3).join('/')}`);
    if (hits > 100) { // 2x the limit
      blacklistIP(req.ip, 'Excessive API usage', 6 * 60 * 60 * 1000); // 6-hour ban
    }
  },
  store: apiStore
});

// Authentication endpoint rate limiter: 10 attempts per hour
const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful authentication
  skip: (req) => process.env.DISABLE_RATE_LIMITING === 'true' || isLocalIP(req.ip) || isLocalForwarded(req),
  keyGenerator: (req) => req.ip, // For auth, use IP only to prevent account enumeration
  handler: (req, res, next, options) => {
    // Log potential brute force attempts
    console.warn(`Authentication rate limit exceeded for IP ${req.ip}`);
    
    // Add longer random delay (2-3 seconds) for auth endpoints
    const delay = 2000 + Math.random() * 1000;
    setTimeout(() => {
      const errorMessage = getAuthErrorMessage(req, calculateRetryAfter(options.windowMs));
      res.status(429).json(errorMessage);
    }, delay);
    
    // If client exceeds auth limit by 2x, blacklist temporarily
    const hits = authStore.get(req.ip);
    if (hits > 20) { // 2x the limit
      blacklistIP(req.ip, 'Potential authentication brute force', 12 * 60 * 60 * 1000); // 12-hour ban
    }
  },
  store: authStore
});

// Detect and handle burst patterns
const burstPatterns = new Map();

const burstDetection = (req, res, next) => {
  // Skip for local development
  if (process.env.DISABLE_RATE_LIMITING === 'true' || isLocalIP(req.ip) || isLocalForwarded(req)) {
    return next();
  }
  
  const now = Date.now();
  const key = req.ip;
  
  if (!burstPatterns.has(key)) {
    burstPatterns.set(key, {
      requests: [now],
      warned: false,
      blocked: false
    });
    return next();
  }
  
  const pattern = burstPatterns.get(key);
  pattern.requests.push(now);
  
  // Only keep the most recent requests to prevent memory issues
  if (pattern.requests.length > 50) {
    pattern.requests = pattern.requests.slice(-50);
  }
  
  // Check for burst patterns (many requests in very short time)
  if (pattern.requests.length >= 10) {
    const recentRequests = pattern.requests.slice(-10);
    const timeSpan = recentRequests[recentRequests.length - 1] - recentRequests[0];
    
    // If 10 requests in less than 1 second, likely automated
    if (timeSpan < 1000) {
      if (!pattern.warned) {
        pattern.warned = true;
        console.warn(`Burst pattern detected from IP: ${req.ip}`);
      }
      
      // If extreme bursting (10 requests in under 500ms)
      if (timeSpan < 500) {
        pattern.blocked = true;
        blacklistIP(req.ip, 'Extreme request bursting', 3 * 60 * 60 * 1000); // 3-hour ban
        
        // Add substantial delay to slow down automated attacks
        const delay = 3000;
        setTimeout(() => {
          const errorMessage = getBurstErrorMessage(req);
          res.status(429).json(errorMessage);
        }, delay);
        return;
      }
    }
  }
  
  // Clean up old data periodically
  if (Math.random() < 0.01) { // ~1% chance each request
    const oneHourAgo = now - (60 * 60 * 1000);
    
    for (const [key, pattern] of burstPatterns.entries()) {
      // Clean up records with no recent activity
      if (pattern.requests.length === 0 || pattern.requests[pattern.requests.length - 1] < oneHourAgo) {
        burstPatterns.delete(key);
      } else {
        // Only keep requests from the past hour
        pattern.requests = pattern.requests.filter(time => time >= oneHourAgo);
      }
    }
  }
  
  next();
};

// Resource-specific rate limiting
const resourceTypes = {
  '/api/problems': 30,        // 30 req/5min for problem endpoints
  '/api/competitions': 20,    // 20 req/5min for competition endpoints
  '/api/knowledge': 40        // 40 req/5min for knowledge endpoints
};

const resourceLimiter = (req, res, next) => {
  // Skip for local development
  if (process.env.DISABLE_RATE_LIMITING === 'true' || isLocalIP(req.ip) || isLocalForwarded(req)) {
    return next();
  }
  
  // Only apply resource limiting to specific paths
  const basePath = '/' + req.path.split('/').slice(0, 3).join('/');
  const limit = resourceTypes[basePath];
  
  if (!limit) {
    return next();
  }
  
  const key = `${req.ip}:${basePath}`;
  const hits = apiStore.increment(key, 5 * 60 * 1000);
  
  if (hits > limit) {
    // Log resource-specific rate limit
    console.warn(`Resource rate limit exceeded for ${req.ip} on ${basePath}`);
    
    // Add random delay
    const delay = 1000 + Math.random() * 1000;
    setTimeout(() => {
      const errorMessage = getResourceErrorMessage(req, basePath, 300);
      res.status(429).json(errorMessage);
    }, delay);
    return;
  }
  
  next();
};

// Apply all rate limiting middleware to an Express app
const applyEnhancedRateLimiting = (app) => {
  // Apply burst detection first (most aggressive)
  app.use(burstDetection);
  
  // Apply resource-specific limits
  app.use(resourceLimiter);
  
  // Apply standard rate limiters
  app.use('/api/auth', authLimiter);
  app.use('/api/login', authLimiter);
  app.use('/api', apiLimiter);
  app.use(standardLimiter); // Apply to all routes
  
  console.log('Enhanced rate limiting protection enabled');
};

// Cleanup function for tests and graceful shutdown
const cleanup = () => {
  standardStore.destroy();
  apiStore.destroy();
  authStore.destroy();
  burstPatterns.clear();
};

module.exports = {
  applyEnhancedRateLimiting,
  standardLimiter,
  apiLimiter,
  authLimiter,
  burstDetection,
  resourceLimiter,
  cleanup
};