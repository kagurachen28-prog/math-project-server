// filepath: /Users/touchskyer/Code/Jingxia/math-project/math-project-server/src/middleware/userAgentValidator.js
const { isLocalIP, isLocalForwarded } = require('./antiCrawler');
const { SecurityViolationError } = require('../utils/errors/SecurityErrors');

/**
 * User Agent Allowlist for legitimate bots
 */
const ALLOWED_BOTS = [
  { name: 'Googlebot', pattern: /Googlebot/i },
  { name: 'Bingbot', pattern: /Bingbot/i },
  { name: 'Baidu', pattern: /Baiduspider/i },
  { name: 'Yandex', pattern: /YandexBot/i },
  { name: 'Apple', pattern: /Applebot/i },
  { name: 'Facebook', pattern: /facebookexternalhit/i },
  { name: 'Twitter', pattern: /Twitterbot/i },
  { name: 'LinkedIn', pattern: /LinkedInBot/i }
];

/**
 * Suspicous user agent keywords that indicate potential crawlers
 */
const SUSPICIOUS_KEYWORDS = [
  // Automation frameworks
  'selenium', 'webdriver', 'puppeteer', 'playwright', 'headless', 
  'phantomjs', 'nightmare', 'scraper', 'crawler', 'spider', 
  // HTTP clients common in automation
  'python-requests', 'go-http-client', 'wget', 'curl', 'okhttp',
  'java-http-client', 'axios/', 'httpclient', 'aiohttp', 'urllib',
  // Generic suspicious terms
  'bot', 'scrape', 'crawl', 'fetch'
];

/**
 * Browser fingerprinting checks
 */
function isBrowserFingerprint(userAgent) {
  if (!userAgent) return false;
  
  const lowerUA = userAgent.toLowerCase();
  
  // Most legitimate browsers include Mozilla/ prefix
  if (!lowerUA.includes('mozilla/')) {
    return false;
  }
  
  // Check for browser identifiers
  const hasBrowserIdentifier = [
    'chrome', 'safari', 'firefox', 'edge', 'opera', 'msie', 'trident'
  ].some(browser => lowerUA.includes(browser));
  
  // Check for OS/platform identifiers
  const hasPlatformIdentifier = [
    'windows', 'macintosh', 'mac os', 'linux', 'android', 
    'ios', 'iphone', 'ipad', 'ubuntu', 'x11'
  ].some(platform => lowerUA.includes(platform));
  
  // Both browser and platform should be present for legitimate browsers
  return hasBrowserIdentifier && hasPlatformIdentifier;
}

/**
 * Check if user agent indicates a mobile device
 */
function isMobileDevice(userAgent) {
  if (!userAgent) return false;
  
  const lowerUA = userAgent.toLowerCase();
  return [
    'mobile', 'android', 'iphone', 'ipad', 'ipod', 'windows phone',
    'blackberry', 'webos', 'opera mini', 'opera mobi'
  ].some(term => lowerUA.includes(term));
}

/**
 * Check if a user agent is an allowlisted bot
 */
function isAllowlistedBot(userAgent) {
  if (!userAgent) return false;
  
  return ALLOWED_BOTS.some(bot => bot.pattern.test(userAgent));
}

/**
 * Check if a user agent contains suspicious keywords
 */
function containsSuspiciousKeywords(userAgent) {
  if (!userAgent) return true; // Empty UA is suspicious
  
  const lowerUA = userAgent.toLowerCase();
  
  // More precise matching to avoid false positives
  return SUSPICIOUS_KEYWORDS.some(keyword => {
    // Direct match
    if (lowerUA === keyword) return true;
    
    // Word boundary matching for longer terms
    if (keyword.length > 4) {
      if (lowerUA.includes(` ${keyword} `)) return true;
      if (lowerUA.includes(`/${keyword}`)) return true;
      if (lowerUA.includes(`${keyword}/`)) return true;
      if (lowerUA.includes(`-${keyword}`)) return true;
    }
    
    return false;
  });
}

/**
 * Check header consistency that browsers typically maintain
 */
function hasConsistentHeaders(req) {
  const acceptHeader = req.get('Accept') || '';
  const acceptLanguage = req.get('Accept-Language') || '';
  const acceptEncoding = req.get('Accept-Encoding') || '';
  
  // Browsers always send these headers with standard values
  if (!acceptHeader) return false;
  if (!acceptLanguage) return false;
  if (!acceptEncoding) return false;
  
  // Most browsers send accept headers that include these values
  const hasValidAccept = (
    acceptHeader.includes('text/html') || 
    acceptHeader.includes('application/json') ||
    acceptHeader.includes('*/*')
  );
  
  // Accept-Encoding typically includes gzip in browsers
  const hasValidEncoding = acceptEncoding.includes('gzip');
  
  return hasValidAccept && hasValidEncoding;
}

/**
 * Middleware to validate user agents and detect suspicious clients
 */
const userAgentValidator = (req, res, next) => {
  // Skip for public endpoints
  if (req.path.startsWith('/api/public/') || req.path.startsWith('/images/')) {
    return next();
  }
  
  // Skip for local development
  const clientIp = req.ip || req.connection.remoteAddress;
  if (isLocalIP(clientIp) || isLocalForwarded(req)) {
    return next();
  }
  
  const userAgent = req.get('User-Agent') || '';
  
  // Allow legitimate crawlers in the allowlist
  if (isAllowlistedBot(userAgent)) {
    return next();
  }
  
  // Empty or too short user agents are suspicious
  if (!userAgent || userAgent.length < 5) {
    if (req.path.startsWith('/api/auth/') || req.path === '/api/login') {
      // Add delay for suspicious authentication attempts
      const delay = 1000 + Math.random() * 1000;
      setTimeout(() => {
        res.status(403).json({ error: 'Invalid user agent' });
      }, delay);
      return;
    }
    
    return next(new SecurityViolationError('Missing or invalid user agent'));
  }
  
  // Check if it looks like a legitimate browser
  const isBrowser = isBrowserFingerprint(userAgent);
  const isMobile = isMobileDevice(userAgent);
  
  // Allow mobile and browser user agents
  if (isBrowser || isMobile) {
    // Still do an additional check on header consistency for browsers
    // Bots often miss these details when spoofing browsers
    if (!hasConsistentHeaders(req)) {
      // Don't block but mark request as suspicious for pattern analysis
      req.suspiciousAgent = true;
    }
    return next();
  }
  
  // Check for suspicious automation keywords
  if (containsSuspiciousKeywords(userAgent)) {
    // Block suspicious automation tools
    if (req.path.startsWith('/api/auth/') || req.path === '/api/login') {
      // Add delay to slow down brute force attempts
      const delay = 2000 + Math.random() * 1000;
      setTimeout(() => {
        res.status(403).json({ error: 'Access denied for automated tools' });
      }, delay);
      return;
    }
    
    // For API endpoints, add randomized response delay to frustrate scrapers
    const delay = Math.floor(500 + Math.random() * 1500);
    setTimeout(() => {
      res.status(403).json({ error: 'Access denied for automated tools' });
    }, delay);
    return;
  }
  
  // For API clients, require proper headers
  if (req.path.startsWith('/api/')) {
    const acceptHeader = req.get('Accept') || '';
    if (!acceptHeader.includes('application/json')) {
      // API requests should generally accept JSON
      req.suspiciousAgent = true;
    }
    
    // For specialized API clients, we expect an identifiable user agent
    if (!userAgent.includes('API-Client/') && 
        !userAgent.includes('Mobile-App/') && 
        !userAgent.includes('Custom-Client/')) {
      // Not blocking but flagging for pattern detection
      req.suspiciousAgent = true;
    }
  }
  
  next();
};

module.exports = {
  userAgentValidator,
  isBrowserFingerprint,
  isMobileDevice,
  isAllowlistedBot,
  containsSuspiciousKeywords
};