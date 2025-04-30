// filepath: /Users/touchskyer/Code/Jingxia/math-project/math-project-server/src/middleware/responseRandomizer.js
const { isLocalIP, isLocalForwarded } = require('./antiCrawler');

/**
 * In-memory store for tracking IP suspicion levels
 * In production, consider using Redis for distributed systems
 */
const suspicionTracker = new Map();

/**
 * Suspicious behaviors that warrant response randomization
 */
const SUSPICIOUS_BEHAVIORS = {
  RATE_LIMITED: 'rate_limited',
  SUSPICIOUS_UA: 'suspicious_user_agent',
  PATTERN_DETECTED: 'suspicious_pattern',
  CAPTCHA_FAILED: 'captcha_failed',
  HONEYPOT_HIT: 'honeypot_hit'
};

/**
 * Middleware that adds randomized timing to responses
 * This helps to frustrate automated tools that rely on consistent response times
 */
const responseRandomizer = (req, res, next) => {
  // Skip for local development
  const clientIp = req.ip || req.connection.remoteAddress;
  if (isLocalIP(clientIp) || isLocalForwarded(req)) {
    return next();
  }
  
  // Store original methods
  const originalSend = res.send;
  const originalJson = res.json;
  const originalEnd = res.end;
  
  // Get suspicion level for this IP
  const suspicionLevel = getSuspicionLevel(clientIp, req);
  
  // Higher suspicion means higher chance of delay
  // Formula creates a probability from 0.1 (low suspicion) to 0.8 (high suspicion)
  const delayProbability = Math.min(0.8, 0.1 + (suspicionLevel * 0.7));
  const shouldDelay = Math.random() < delayProbability;
  
  if (shouldDelay) {
    // Calculate delay based on suspicion level (100ms to 2000ms)
    // Higher suspicion = longer potential delays
    const maxDelay = Math.min(2000, 100 + (suspicionLevel * 1900));
    const delay = 100 + Math.random() * maxDelay;
    
    // Apply delay to all response methods
    res.send = function(body) {
      setTimeout(() => {
        originalSend.call(this, body);
      }, delay);
      return this;
    };
    
    res.json = function(body) {
      setTimeout(() => {
        originalJson.call(this, body);
      }, delay);
      return this;
    };
    
    res.end = function(data) {
      setTimeout(() => {
        originalEnd.call(this, data);
      }, delay);
      return this;
    };
  }
  
  // For highly suspicious clients, add additional header manipulation
  if (suspicionLevel > 0.6) {
    // Override header setter to add random headers
    const originalSetHeader = res.setHeader;
    res.setHeader = function(name, value) {
      // Add random variation to Cache-Control to prevent caching patterns
      if (name.toLowerCase() === 'cache-control') {
        // Randomly vary max-age between requests
        const maxAge = Math.floor(Math.random() * 600);
        value = `no-store, max-age=${maxAge}`;
      }
      
      // Suppress X-Powered-By to reduce information disclosure
      if (name.toLowerCase() === 'x-powered-by') {
        return this;
      }
      
      // Random chance to add decoy headers with meaningless values
      if (Math.random() < 0.3) {
        const randomHeaders = [
          'X-Request-ID', 'X-Trace-ID', 'X-Server-Timing',
          'X-Runtime', 'X-Response-Time', 'X-Frame-Options',
          'X-Content-Type-Options', 'X-Cache', 'X-Cache-Hits'
        ];
        
        const randomHeaderName = randomHeaders[Math.floor(Math.random() * randomHeaders.length)];
        const randomValue = generateRandomValue();
        
        originalSetHeader.call(this, randomHeaderName, randomValue);
      }
      
      return originalSetHeader.call(this, name, value);
    };
    
    // Add random Content-Security-Policy headers to vary response content
    res.setHeader('Content-Security-Policy', generateRandomCSP());
  }
  
  next();
};

/**
 * Generate a random string value for header values
 */
function generateRandomValue() {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const length = 5 + Math.floor(Math.random() * 10);
  
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  
  return result;
}

/**
 * Generate a random Content-Security-Policy header
 * This adds noise to responses that makes them appear different each time
 */
function generateRandomCSP() {
  const directives = [
    `default-src 'self'`,
    `script-src 'self' 'unsafe-inline'`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data:`,
    `connect-src 'self'`,
    `font-src 'self'`,
    `object-src 'none'`,
    `media-src 'self'`,
    `frame-src 'self'`
  ];
  
  // Select a random subset of directives
  const numDirectives = 3 + Math.floor(Math.random() * 4);
  const selectedDirectives = [];
  
  for (let i = 0; i < numDirectives; i++) {
    const randomIndex = Math.floor(Math.random() * directives.length);
    if (!selectedDirectives.includes(directives[randomIndex])) {
      selectedDirectives.push(directives[randomIndex]);
    }
  }
  
  return selectedDirectives.join('; ');
}

/**
 * Calculate suspicion level for an IP based on various factors
 * Returns a value between 0 (not suspicious) and 1 (highly suspicious)
 */
function getSuspicionLevel(ip, req) {
  if (!suspicionTracker.has(ip)) {
    suspicionTracker.set(ip, {
      score: 0,
      timestamp: Date.now(),
      behaviors: []
    });
  }
  
  const data = suspicionTracker.get(ip);
  const userAgent = req.get('User-Agent') || '';
  const now = Date.now();
  
  // Reset score if it's been more than a day
  if (now - data.timestamp > 24 * 60 * 60 * 1000) {
    data.score = 0;
    data.behaviors = [];
  }
  
  // Update timestamp
  data.timestamp = now;
  
  // Incorporate suspicion factors from request
  if (req.suspiciousAgent) {
    data.score = Math.min(1, data.score + 0.2);
    if (!data.behaviors.includes(SUSPICIOUS_BEHAVIORS.SUSPICIOUS_UA)) {
      data.behaviors.push(SUSPICIOUS_BEHAVIORS.SUSPICIOUS_UA);
    }
  }
  
  if (req.suspiciousPattern) {
    data.score = Math.min(1, data.score + 0.3);
    if (!data.behaviors.includes(SUSPICIOUS_BEHAVIORS.PATTERN_DETECTED)) {
      data.behaviors.push(SUSPICIOUS_BEHAVIORS.PATTERN_DETECTED);
    }
  }
  
  if (req.rateLimited) {
    data.score = Math.min(1, data.score + 0.25);
    if (!data.behaviors.includes(SUSPICIOUS_BEHAVIORS.RATE_LIMITED)) {
      data.behaviors.push(SUSPICIOUS_BEHAVIORS.RATE_LIMITED);
    }
  }
  
  if (req.captchaFailed) {
    data.score = Math.min(1, data.score + 0.35);
    if (!data.behaviors.includes(SUSPICIOUS_BEHAVIORS.CAPTCHA_FAILED)) {
      data.behaviors.push(SUSPICIOUS_BEHAVIORS.CAPTCHA_FAILED);
    }
  }
  
  if (req.honeypotHit) {
    data.score = Math.min(1, data.score + 0.5);
    if (!data.behaviors.includes(SUSPICIOUS_BEHAVIORS.HONEYPOT_HIT)) {
      data.behaviors.push(SUSPICIOUS_BEHAVIORS.HONEYPOT_HIT);
    }
  }
  
  // Apply a small decay to score over time (except for highly suspicious IPs)
  if (data.score < 0.7) {
    // Decay by 0.05 per request, but not below 0
    data.score = Math.max(0, data.score - 0.05);
  }
  
  return data.score;
}

/**
 * Explicitly record a suspicious behavior for an IP
 * Used by other middleware to flag IPs for randomization
 */
function recordSuspiciousBehavior(ip, behaviorType) {
  if (!suspicionTracker.has(ip)) {
    suspicionTracker.set(ip, {
      score: 0,
      timestamp: Date.now(),
      behaviors: []
    });
  }
  
  const data = suspicionTracker.get(ip);
  
  switch (behaviorType) {
    case SUSPICIOUS_BEHAVIORS.RATE_LIMITED:
      data.score = Math.min(1, data.score + 0.25);
      break;
    case SUSPICIOUS_BEHAVIORS.SUSPICIOUS_UA:
      data.score = Math.min(1, data.score + 0.2);
      break;
    case SUSPICIOUS_BEHAVIORS.PATTERN_DETECTED:
      data.score = Math.min(1, data.score + 0.3);
      break;
    case SUSPICIOUS_BEHAVIORS.CAPTCHA_FAILED:
      data.score = Math.min(1, data.score + 0.35);
      break;
    case SUSPICIOUS_BEHAVIORS.HONEYPOT_HIT:
      data.score = Math.min(1, data.score + 0.5);
      break;
    default:
      data.score = Math.min(1, data.score + 0.1);
  }
  
  if (!data.behaviors.includes(behaviorType)) {
    data.behaviors.push(behaviorType);
  }
}

/**
 * Clean up suspicion tracker data periodically
 */
function cleanupSuspicionTracker() {
  const now = Date.now();
  const oneDayAgo = now - (24 * 60 * 60 * 1000);
  
  for (const [ip, data] of suspicionTracker.entries()) {
    if (data.timestamp < oneDayAgo) {
      suspicionTracker.delete(ip);
    }
  }
}

// Setup cleanup interval
let cleanupInterval = null;
if (process.env.NODE_ENV !== 'test') {
  cleanupInterval = setInterval(cleanupSuspicionTracker, 2 * 60 * 60 * 1000); // Run every 2 hours
}

/**
 * Stop the cleanup interval (used for tests and graceful shutdown)
 */
function stopCleanupInterval() {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
}

module.exports = {
  responseRandomizer,
  recordSuspiciousBehavior,
  stopCleanupInterval,
  SUSPICIOUS_BEHAVIORS
};