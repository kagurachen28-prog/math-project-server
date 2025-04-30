// filepath: /Users/touchskyer/Code/Jingxia/math-project/math-project-server/src/middleware/requestPatternAnalyzer.js
const { blacklistIP } = require('./ipBlacklist');
const { isLocalIP, isLocalForwarded } = require('./antiCrawler');
const { SecurityViolationError } = require('../utils/errors/SecurityErrors');

// In-memory store for tracking request patterns
const requestTracker = {
  // Store for tracking requests per IP
  ipTracker: new Map(),
  // Store for tracking suspicious behavior
  suspiciousIPs: new Map(),
  // Allowlist for legitimate bots
  botAllowlist: ['Googlebot', 'Bingbot', 'Baiduspider', 'Yandexbot', 'Applebot']
};

/**
 * Middleware to analyze request patterns and detect suspicious activity
 */
const requestPatternAnalyzer = (req, res, next) => {
  // Skip for local development
  const clientIp = req.ip || req.connection.remoteAddress;
  if (isLocalIP(clientIp) || isLocalForwarded(req)) {
    return next();
  }

  const currentTime = Date.now();
  const userAgent = req.get('User-Agent') || '';
  const acceptHeader = req.get('Accept') || '';
  const acceptLanguage = req.get('Accept-Language') || '';
  const acceptEncoding = req.get('Accept-Encoding') || '';
  const referer = req.get('Referer') || '';
  
  // Track request data
  if (!requestTracker.ipTracker.has(clientIp)) {
    requestTracker.ipTracker.set(clientIp, {
      requestTimes: [],
      endpoints: new Map(),
      userAgents: new Set(),
      headers: new Map(),
      consecutivePatterns: 0,
      lastWarningTime: 0
    });
  }
  
  const ipData = requestTracker.ipTracker.get(clientIp);
  ipData.requestTimes.push(currentTime);
  ipData.userAgents.add(userAgent);
  
  // Track header consistency
  if (!ipData.headers.has('accept')) {
    ipData.headers.set('accept', new Set());
  }
  if (!ipData.headers.has('accept-language')) {
    ipData.headers.set('accept-language', new Set());
  }
  if (!ipData.headers.has('accept-encoding')) {
    ipData.headers.set('accept-encoding', new Set());
  }
  
  ipData.headers.get('accept').add(acceptHeader);
  ipData.headers.get('accept-language').add(acceptLanguage);
  ipData.headers.get('accept-encoding').add(acceptEncoding);
  
  // Track endpoint access
  const endpoint = req.path;
  if (!ipData.endpoints.has(endpoint)) {
    ipData.endpoints.set(endpoint, []);
  }
  ipData.endpoints.get(endpoint).push(currentTime);
  
  // Keep only last 100 requests to prevent memory issues
  if (ipData.requestTimes.length > 100) {
    ipData.requestTimes = ipData.requestTimes.slice(-100);
  }
  
  // For each endpoint, keep only last 20 timestamps
  for (const [path, times] of ipData.endpoints.entries()) {
    if (times.length > 20) {
      ipData.endpoints.set(path, times.slice(-20));
    }
  }
  
  // Analyze patterns
  const suspiciousScore = calculateSuspiciousScore(clientIp, userAgent, acceptHeader, 
                                                 acceptLanguage, acceptEncoding, referer);
  
  if (suspiciousScore >= 7) {
    // Very suspicious - log and potentially block
    requestTracker.suspiciousIPs.set(clientIp, {
      score: suspiciousScore,
      timestamp: currentTime,
      userAgent
    });
    
    // If this is a repeated high score within a short time window
    ipData.consecutivePatterns++;
    
    if (ipData.consecutivePatterns >= 3) {
      // Block this IP temporarily after 3 consecutive high suspicion scores
      blacklistIP(clientIp, `Repeated suspicious activity with score ${suspiciousScore}`, 
                2 * 60 * 60 * 1000); // 2 hour block
      
      // Add artificial delay and return error for highly suspicious requests
      const delay = 1000 + Math.random() * 1000; // 1-2 seconds
      setTimeout(() => {
        res.status(403).json({ error: 'Request rejected due to suspicious activity.' });
      }, delay);
      return;
    }
    
    // Only log a warning every 5 minutes to prevent log flooding
    if (currentTime - ipData.lastWarningTime > 5 * 60 * 1000) {
      console.warn(`[Security] High suspicion score ${suspiciousScore} from ${clientIp} with UA: ${userAgent}`);
      ipData.lastWarningTime = currentTime;
    }
  } else if (suspiciousScore >= 4) {
    // Moderately suspicious - monitor but allow
    if (currentTime - ipData.lastWarningTime > 15 * 60 * 1000) {
      console.log(`[Security] Moderate suspicion score ${suspiciousScore} from ${clientIp}`);
      ipData.lastWarningTime = currentTime;
    }
  } else {
    // Not suspicious - reset consecutive pattern counter
    ipData.consecutivePatterns = 0;
  }
  
  next();
};

/**
 * Calculate a suspicion score based on various factors
 * Returns a number from 0 (not suspicious) to 10 (extremely suspicious)
 */
function calculateSuspiciousScore(ip, userAgent, acceptHeader, acceptLanguage, acceptEncoding, referer) {
  let score = 0;
  const ipData = requestTracker.ipTracker.get(ip);
  
  // Check bot allowlist first
  const isAllowlistedBot = requestTracker.botAllowlist.some(bot => 
    userAgent.toLowerCase().includes(bot.toLowerCase()));
  if (isAllowlistedBot) return 0;
  
  // Check for missing or suspicious User-Agent
  if (!userAgent) {
    score += 3; // Empty user agent is very suspicious
  } else if (userAgent.length < 20) {
    score += 2; // Suspiciously short user agent
  }
  
  // Check browser fingerprinting
  if (userAgent && !userAgent.toLowerCase().includes('mozilla/')) {
    // Most browsers include Mozilla/ in user agent string
    // Skip this check for known API clients
    if (!userAgent.includes('API-Client/')) {
      score += 2;
    }
  }
  
  // Check for inconsistent headers
  if (!acceptHeader) score += 1;
  if (!acceptLanguage) score += 1;
  if (!acceptEncoding) score += 1;
  
  // Header consistency check across requests
  if (ipData.headers.get('accept').size > 2) score += 1;
  if (ipData.headers.get('accept-language').size > 2) score += 1;
  if (ipData.headers.get('accept-encoding').size > 2) score += 0.5;
  
  // Multiple user agents from same IP
  if (ipData.userAgents.size > 2) {
    score += Math.min(2, (ipData.userAgents.size - 2) * 0.5);
  }
  
  // Request timing analysis
  const requestTimes = ipData.requestTimes;
  if (requestTimes.length >= 5) {
    // Calculate intervals between the last 5 requests
    const intervals = [];
    for (let i = 1; i < Math.min(requestTimes.length, 10); i++) {
      intervals.push(requestTimes[i] - requestTimes[i-1]);
    }
    
    // Calculate standard deviation of intervals
    const mean = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
    const variance = intervals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);
    
    // If requests are too consistent (low standard deviation and low mean), likely automated
    if (stdDev < 50 && mean < 2000 && intervals.length >= 4) {
      // More consistent intervals = higher score
      const consistencyFactor = Math.max(0, (50 - stdDev) / 10);
      score += Math.min(3, consistencyFactor);
    }
    
    // Check for unnaturally fast successive requests
    if (intervals.some(interval => interval < 50)) {
      // Humans typically can't make requests this quickly
      score += 2;
    }
  }
  
  // Check for endpoint diversity vs time
  if (ipData.endpoints.size > 5) {
    const recentTime = Date.now() - 60000; // last minute
    let recentEndpoints = 0;
    
    for (const [path, times] of ipData.endpoints.entries()) {
      if (times.some(time => time > recentTime)) {
        recentEndpoints++;
      }
    }
    
    // High number of different endpoints in a short time is suspicious
    if (recentEndpoints > 10) {
      score += Math.min(2, (recentEndpoints - 10) * 0.2);
    }
  }
  
  return Math.min(10, score);
}

/**
 * Periodic cleanup of tracking data
 */
function cleanupTracker() {
  const now = Date.now();
  const sixHoursAgo = now - (6 * 60 * 60 * 1000);
  
  // Clean up IP tracker
  for (const [ip, data] of requestTracker.ipTracker.entries()) {
    // Keep only recent request times
    data.requestTimes = data.requestTimes.filter(time => time > sixHoursAgo);
    
    // Clean up endpoint tracking
    for (const [endpoint, times] of data.endpoints.entries()) {
      data.endpoints.set(endpoint, times.filter(time => time > sixHoursAgo));
      if (data.endpoints.get(endpoint).length === 0) {
        data.endpoints.delete(endpoint);
      }
    }
    
    // Remove IP if no recent activity
    if (data.requestTimes.length === 0) {
      requestTracker.ipTracker.delete(ip);
    }
  }
  
  // Clean up suspicious IPs older than 24 hours
  const oneDayAgo = now - (24 * 60 * 60 * 1000);
  for (const [ip, data] of requestTracker.suspiciousIPs.entries()) {
    if (data.timestamp < oneDayAgo) {
      requestTracker.suspiciousIPs.delete(ip);
    }
  }
}

// Setup cleanup interval
let cleanupInterval = null;

/**
 * Initialize the request pattern analyzer with automatic cleanup
 */
function initRequestPatternAnalyzer() {
  if (process.env.NODE_ENV !== 'test') {
    cleanupInterval = setInterval(cleanupTracker, 6 * 60 * 60 * 1000); // Clean every 6 hours
  }
}

/**
 * Stop the cleanup interval (used for tests and graceful shutdown)
 */
function stopRequestPatternAnalyzer() {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
}

// Initialize when this module is loaded
initRequestPatternAnalyzer();

module.exports = {
  requestPatternAnalyzer,
  cleanupTracker,
  stopRequestPatternAnalyzer,
  // Export for testing
  requestTracker
};