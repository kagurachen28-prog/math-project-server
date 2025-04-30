// filepath: /Users/touchskyer/Code/Jingxia/math-project/math-project-server/src/middleware/captchaVerifier.js
const axios = require('axios');
const { isLocalIP, isLocalForwarded } = require('./antiCrawler');
const { SecurityViolationError } = require('../utils/errors/SecurityErrors');

/**
 * Map of sensitive endpoints that require CAPTCHA verification
 * The values can be tuned for different sensitivity levels:
 * - 'always': Always require CAPTCHA
 * - 'suspicious': Only require CAPTCHA for suspicious requests
 * - 'throttled': Require CAPTCHA after rate limiting
 */
const SENSITIVE_ENDPOINTS = {
  // Authentication endpoints
  '/api/auth/register': 'always',
  '/api/auth/password-reset': 'always',
  '/api/login': 'suspicious',
  
  // Competition registration and submissions
  '/api/competitions/register': 'always',
  '/api/competitions/submit': 'always',
  
  // User data modification
  '/api/user/update-email': 'always',
  '/api/user/update-password': 'always',
  
  // Admin operations
  '/api/admin': 'always'
};

/**
 * Configuration for CAPTCHA provider
 */
const captchaConfig = {
  provider: process.env.CAPTCHA_PROVIDER || 'recaptcha',
  secretKey: process.env.CAPTCHA_SECRET_KEY || 'your-recaptcha-secret-key',
  verifyUrl: process.env.CAPTCHA_VERIFY_URL || 'https://www.google.com/recaptcha/api/siteverify',
  scoreThreshold: parseFloat(process.env.CAPTCHA_SCORE_THRESHOLD || 0.5)
};

/**
 * Score threshold for different operations
 */
const operationThresholds = {
  login: 0.4,           // Login can be slightly more permissive
  register: 0.7,         // New account creation should be stricter
  'password-reset': 0.7, // Password reset should be stricter
  default: 0.5           // Default threshold
};

/**
 * In-memory store to prevent token reuse
 * In production, this should use Redis or similar for distributed systems
 */
const usedTokens = new Map();

/**
 * Clean up used tokens after they expire
 */
function cleanupTokens() {
  const now = Date.now();
  for (const [token, timestamp] of usedTokens.entries()) {
    // Remove tokens older than 1 hour
    if (now - timestamp > 60 * 60 * 1000) {
      usedTokens.delete(token);
    }
  }
}

// Start token cleanup interval
let cleanupInterval = null;
if (process.env.NODE_ENV !== 'test') {
  cleanupInterval = setInterval(cleanupTokens, 30 * 60 * 1000); // every 30 minutes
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

/**
 * Verify reCAPTCHA token
 */
async function verifyRecaptchaToken(token, ip, action = 'default') {
  try {
    const response = await axios.post(
      captchaConfig.verifyUrl,
      null,
      {
        params: {
          secret: captchaConfig.secretKey,
          response: token,
          remoteip: ip
        }
      }
    );
    
    const { success, score, action: responseAction } = response.data;
    
    // For reCAPTCHA v3, check the score and action
    if (success && score !== undefined) {
      // Get threshold for this operation type
      const threshold = operationThresholds[action] || operationThresholds.default;
      
      // Check if action matches (prevents token reuse across different operations)
      if (responseAction && action !== 'default' && responseAction !== action) {
        console.warn(`CAPTCHA action mismatch: expected=${action}, received=${responseAction}`);
        return { success: false, reason: 'action_mismatch' };
      }
      
      // Check score against threshold
      if (score < threshold) {
        console.warn(`Low CAPTCHA score: ${score} for IP: ${ip}, action: ${action}`);
        return { success: false, reason: 'low_score', score };
      }
      
      return { success: true, score };
    }
    
    return { success: !!success };
  } catch (error) {
    console.error('CAPTCHA verification error:', error.message);
    return { success: false, reason: 'verification_error' };
  }
}

/**
 * Verify hCaptcha token (alternative provider)
 */
async function verifyHCaptchaToken(token, ip) {
  try {
    const response = await axios.post(
      'https://hcaptcha.com/siteverify',
      null,
      {
        params: {
          secret: captchaConfig.secretKey,
          response: token,
          remoteip: ip
        }
      }
    );
    
    return { success: response.data.success };
  } catch (error) {
    console.error('hCaptcha verification error:', error.message);
    return { success: false, reason: 'verification_error' };
  }
}

/**
 * Middleware to verify CAPTCHA for sensitive operations
 */
const captchaVerifier = async (req, res, next) => {
  // Get the base path (first two segments)
  const pathSegments = req.path.split('/').filter(Boolean);
  const basePath = '/' + pathSegments.slice(0, 2).join('/');
  
  // Check if this endpoint requires CAPTCHA
  const requireType = SENSITIVE_ENDPOINTS[req.path] || SENSITIVE_ENDPOINTS[basePath];
  
  // Skip if not a sensitive endpoint
  if (!requireType) {
    return next();
  }
  
  // Skip for local development
  const clientIp = req.ip || req.connection.remoteAddress;
  if (isLocalIP(clientIp) || isLocalForwarded(req)) {
    return next();
  }
  
  // Skip based on requirement type
  if (requireType === 'suspicious' && !req.suspiciousAgent && !req.suspiciousPattern) {
    return next();
  }
  
  // Extract captcha token from request
  const captchaToken = req.body.captchaToken || req.query.captchaToken || req.headers['x-captcha-token'];
  
  if (!captchaToken) {
    return res.status(400).json({ 
      error: 'CAPTCHA verification required',
      requireCaptcha: true
    });
  }
  
  // Prevent token reuse
  if (usedTokens.has(captchaToken)) {
    return res.status(403).json({ 
      error: 'CAPTCHA token already used',
      requireCaptcha: true
    });
  }
  
  try {
    // Determine the action type from the path
    const action = pathSegments[1] || 'default';
    
    // Verify token with appropriate provider
    let result;
    if (captchaConfig.provider === 'recaptcha') {
      result = await verifyRecaptchaToken(captchaToken, clientIp, action);
    } else if (captchaConfig.provider === 'hcaptcha') {
      result = await verifyHCaptchaToken(captchaToken, clientIp);
    } else {
      // Default to reCAPTCHA
      result = await verifyRecaptchaToken(captchaToken, clientIp, action);
    }
    
    if (!result.success) {
      // Add randomized delay for failed verifications
      const delay = 1000 + Math.random() * 1000;
      setTimeout(() => {
        res.status(403).json({ 
          error: 'CAPTCHA verification failed', 
          reason: result.reason || 'invalid_token',
          requireCaptcha: true
        });
      }, delay);
      return;
    }
    
    // Mark token as used to prevent replay attacks
    usedTokens.set(captchaToken, Date.now());
    
    // If successful and it's a reCAPTCHA v3 with score, add to request for logging
    if (result.score) {
      req.captchaScore = result.score;
    }
    
    next();
  } catch (error) {
    console.error('Error in CAPTCHA middleware:', error);
    next(new SecurityViolationError('Error verifying CAPTCHA'));
  }
};

module.exports = {
  captchaVerifier,
  stopCleanupInterval,
  SENSITIVE_ENDPOINTS
};