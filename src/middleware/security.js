// filepath: /Users/touchskyer/Code/Jingxia/math-project/math-project-server/src/middleware/security.js
/**
 * Security middleware integration module
 * 
 * This module integrates all security middleware components:
 * 1. IP blacklist
 * 2. Enhanced rate limiting
 * 3. Request pattern analysis
 * 4. User agent validation
 * 5. CAPTCHA verification
 * 6. Response randomization
 */

const { blacklistMiddleware } = require('./ipBlacklist');
const { applyEnhancedRateLimiting } = require('./enhancedRateLimiter');
const { requestPatternAnalyzer } = require('./requestPatternAnalyzer');
const { userAgentValidator } = require('./userAgentValidator');
const { captchaVerifier } = require('./captchaVerifier');
const { responseRandomizer } = require('./responseRandomizer');
const { applyAntiCrawler, setupHoneypots } = require('./antiCrawler');

/**
 * Apply all security middleware to an Express app in the correct order
 * @param {Express} app - Express application instance
 * @param {Object} options - Configuration options
 */
function applySecurityMiddleware(app, options = {}) {
  // Default options
  const config = {
    enableBlacklist: process.env.NODE_ENV === 'production',
    enableRateLimiting: true,
    enablePatternAnalysis: true,
    enableUserAgentValidation: true,
    enableCaptcha: true,
    enableResponseRandomization: true,
    enableHoneypots: process.env.NODE_ENV === 'production',
    ...options
  };
  
  console.log('Applying enhanced security middleware with config:', config);
  
  // 1. IP blacklist check (most efficient to run first)
  if (config.enableBlacklist) {
    app.use(blacklistMiddleware);
  }
  
  // 2. Enhanced rate limiting
  if (config.enableRateLimiting) {
    applyEnhancedRateLimiting(app);
  }
  
  // 3. Request pattern analysis
  if (config.enablePatternAnalysis) {
    app.use(requestPatternAnalyzer);
  }
  
  // 4. User agent validation
  if (config.enableUserAgentValidation) {
    app.use(userAgentValidator);
  }
  
  // 5. CAPTCHA verification
  if (config.enableCaptcha) {
    app.use(captchaVerifier);
  }
  
  // 6. Response randomization (apply last to affect all responses)
  if (config.enableResponseRandomization) {
    app.use(responseRandomizer);
  }
  
  // 7. Setup honeypots
  if (config.enableHoneypots) {
    setupHoneypots(app);
  }
  
  console.log('Enhanced security middleware applied successfully');
}

/**
 * Gracefully shutdown all security middleware components
 * Call this when shutting down the server to clean up resources
 */
function shutdownSecurityMiddleware() {
  const { stopCleanupInterval: stopBlacklistCleanup } = require('./ipBlacklist');
  const { cleanup: stopRateLimiterCleanup } = require('./enhancedRateLimiter');
  const { stopRequestPatternAnalyzer } = require('./requestPatternAnalyzer');
  const { stopCleanupInterval: stopCaptchaCleanup } = require('./captchaVerifier');
  const { stopCleanupInterval: stopRandomizerCleanup } = require('./responseRandomizer');
  const { stopCleanup: stopCrawlerCleanup } = require('./antiCrawler');
  
  // Call all cleanup functions
  stopBlacklistCleanup();
  stopRateLimiterCleanup();
  stopRequestPatternAnalyzer();
  stopCaptchaCleanup();
  stopRandomizerCleanup();
  stopCrawlerCleanup();
  
  console.log('Security middleware resources released');
}

module.exports = {
  applySecurityMiddleware,
  shutdownSecurityMiddleware
};