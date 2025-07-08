const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const { blacklistIP, isBlacklisted, blacklistMiddleware } = require('./ipBlacklist');

// Enhanced rate limiting with different tiers
const standardLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per window
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: { error: 'Too many requests from this IP, please try again later' },
  keyGenerator: (req) => req.ip // Use IP as default key
});

// Stricter limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 50, // limit each IP to 50 requests per window
  message: { error: 'Too many API requests, please try again later' },
  keyGenerator: (req) => req.ip + (req.headers['x-forwarded-for'] || '')
});

// Very strict limiting for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour window
  max: 10, // limit each IP to 10 login attempts per hour
  message: { error: 'Too many authentication attempts, please try again later' },
  skipSuccessfulRequests: true // Don't count successful logins against the limit
});

// Request pattern detection for bot-like behavior
const requestPatterns = {};
const patternDetection = (req, res, next) => {
  // Skip for public endpoints and localhost/development environments
  if (req.path.startsWith('/api/public/') || 
      req.path === '/images/' || 
      process.env.DISABLE_RATE_LIMITING === 'true' ||
      isLocalIP(req.ip) || 
      isLocalForwarded(req)) {
    return next();
  }

  const ip = req.ip;
  
  // If IP is already blacklisted, no need to check patterns
  if (isBlacklisted(ip)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const userAgent = req.headers['user-agent'] || '';
  const now = Date.now();
  
  // Initialize tracking for new IPs
  if (!requestPatterns[ip]) {
    requestPatterns[ip] = {
      count: 0,
      lastRequest: now,
      requests: [],
      userAgents: new Set(),
      blocked: false,
      suspiciousCount: 0
    };
  }
  
  const pattern = requestPatterns[ip];
  const timeDiff = now - pattern.lastRequest;
  
  // Update pattern data
  pattern.count++;
  pattern.lastRequest = now;
  pattern.userAgents.add(userAgent);
  pattern.requests.push({ path: req.path, time: now });
  
  // Only keep the last 20 requests to prevent memory issues
  if (pattern.requests.length > 20) {
    pattern.requests.shift();
  }
  
  // Detect suspicious patterns - with adjusted thresholds for actual bots
  let suspicious = false;
  
  // 1. Too many requests in very short time (likely automated)
  // Increased from 50ms to 20ms - browsers typically don't make requests this quickly
  if (timeDiff < 20 && pattern.count > 10) {
    suspicious = true;
  }
  
  // 2. Too many different user agents from same IP
  // Increased from 3 to 5 different user agents
  if (pattern.userAgents.size > 5) {
    suspicious = true;
  }
  
  // 3. Accessing endpoints in suspicious patterns
  if (pattern.requests.length >= 10) {
    const paths = pattern.requests.map(r => r.path);
    const uniquePaths = new Set(paths).size;
    
    // If accessing many different endpoints rapidly
    // Increased threshold from 10 to 20 unique paths and reduced time window check
    if (uniquePaths > 20 && timeDiff < 1000) {
      suspicious = true;
    }
  }
  
  // Increase suspicious count for this IP
  if (suspicious) {
    pattern.suspiciousCount++;
    
    // Block after multiple suspicious activities
    // Increased from 3 to 8 suspicious activities
    if (pattern.suspiciousCount >= 8) {
      pattern.blocked = true;
      
      // Log blocking for monitoring
      console.log(`Blocking suspicious activity from IP: ${ip}, User-Agent: ${userAgent}`);
      
      // Add to permanent blacklist after 10 suspicious activities
      // Increased from 5 to 10
      if (pattern.suspiciousCount >= 10) {
        blacklistIP(ip, `Repeated suspicious activity: ${pattern.suspiciousCount} violations`);
      }
      
      // Return 403 with slight delay to slow down bots
      setTimeout(() => {
        res.status(403).json({ error: 'Suspicious activity detected' });
      }, 2000);
      return;
    }
  }
  
  // Clean up old data periodically (every 100 requests)
  if (Math.random() < 0.01) {
    const oneHourAgo = now - (60 * 60 * 1000);
    for (const ip in requestPatterns) {
      if (requestPatterns[ip].lastRequest < oneHourAgo) {
        delete requestPatterns[ip];
      }
    }
  }
  
  next();
};

// 辅助函数：检查IP是否为本地IP
const isLocalIP = (ip) => {
  if (!ip) return false;
  
  // 处理IPv6映射的IPv4地址格式(::ffff:127.0.0.1)
  const ipV4 = ip.replace(/^::ffff:/, '');
  
  return ip === '127.0.0.1' || 
         ipV4 === '127.0.0.1' || 
         ip === '::1' || 
         ip.startsWith('192.168.') || 
         ipV4.startsWith('192.168.') || 
         ip.startsWith('10.') || 
         ipV4.startsWith('10.');
};

// 检查转发的IP是否为本地IP
const isLocalForwarded = (req) => {
  const forwardedFor = req.headers['x-forwarded-for'];
  if (!forwardedFor) return false;
  
  // 可能有多个IP，以逗号分隔，取第一个
  const firstIP = forwardedFor.split(',')[0].trim();
  return isLocalIP(firstIP) || firstIP === '127.0.0.1' || firstIP === 'localhost';
};

// User agent verification to block known crawler agents
const userAgentCheck = (req, res, next) => {
  // Skip checks for public endpoints
  if (req.path.startsWith('/api/public/')) {
    return next();
  }
  
  // Skip checks for localhost/development
  if (isLocalIP(req.ip) || isLocalForwarded(req)) {
    return next();
  }
  
  const userAgent = req.headers['user-agent'] || '';
  
  // Block empty user agents (most legitimate browsers always send this)
  if (userAgent === '') {
    return res.status(403).json({ error: 'Invalid user agent' });
  }
  
  // Block suspiciously short user agents
  if (userAgent.length < 5) {
    return res.status(403).json({ error: 'Invalid user agent' });
  }
  
  const lowercaseUA = userAgent.toLowerCase();
  
  // Extended list of suspicious user agent keywords
  const suspiciousKeywords = [
    // Basic automation tools
    'headless', 'scrapy', 'phantomjs', 'webdriver', 'selenium', 'puppeteer',
    'playwright', 'casperjs', 'nightmarejs', 'mechanize',
    
    // HTTP libraries commonly used by scrapers
    'python-requests', 'go-http-client', 'python-urllib', 'httpclient', 'java-http-client',
    'apache-httpclient', 'okhttp', 'aiohttp', 'axios/', 'urllib', 'libcurl',
    
    // Command line tools
    'wget', 'curl', 'httpie',
    
    // Crawler related
    'crawl', 'spider', 'bot', 'scrape', 'harvest', 'grab',
    
    // Automation frameworks
    'beautifulsoup', 'jsoup', 'cheerio', 'httrack', 'browsermob',
    
    // Headless browsers
    'phantomjs', 'headless', 'chrome-headless',
    
    // Other suspicious keywords
    'dataextraction', 'libwww-perl', 'zgrab', 'sitechecker', 'semrushbot'
  ];
  
  // Allowlist of legitimate bots - these should be permitted
  const allowlistedBots = [
    'googlebot', 'bingbot', 'baiduspider', 'yandexbot', 'applebot',
    'facebookexternalhit', 'twitterbot', 'linkedinbot', 'slackbot',
    'pinterestbot', 'duckduckbot'
  ];
  
  // Check if it's a legitimate crawler we want to allow
  const isAllowlistedBot = allowlistedBots.some(botName => lowercaseUA.includes(botName));
  if (isAllowlistedBot) {
    return next();
  }
  
  // Browser fingerprinting - most browsers have these characteristics
  const hasConsistentBrowserSignature = (ua) => {
    // Most legitimate browsers include Mozilla/ at the beginning
    if (!ua.includes('mozilla/')) {
      return false;
    }
    
    // Most browsers include these key identifiers
    const browserIdentifiers = ['chrome', 'safari', 'firefox', 'edge', 'opera'];
    const hasBrowserIdentifier = browserIdentifiers.some(id => ua.includes(id));
    
    // Most browsers mention the OS/platform
    const platformIdentifiers = ['windows', 'macintosh', 'linux', 'android', 'ios', 'iphone', 'ipad'];
    const hasPlatformIdentifier = platformIdentifiers.some(id => ua.includes(id));
    
    return hasBrowserIdentifier && hasPlatformIdentifier;
  };
  
  // Allow normal browsers based on their signature
  if (hasConsistentBrowserSignature(lowercaseUA)) {
    return next();
  }
  
  // Determine if the user agent is suspicious
  const isSuspicious = suspiciousKeywords.some(keyword => {
    // More precise matching to avoid false positives
    if (lowercaseUA === keyword) return true;
    if (keyword.length > 4 && lowercaseUA.includes(` ${keyword}`)) return true;
    if (keyword.length > 4 && lowercaseUA.includes(`${keyword}/`)) return true;
    if (keyword.length > 4 && lowercaseUA.includes(`-${keyword}`)) return true;
    return false;
  });
  
  // Block suspicious user agents
  if (isSuspicious) {
    // Log suspicious activity
    console.log(`Blocked suspicious user agent: ${userAgent} from IP: ${req.ip}`);
    
    // Add to pattern detection for heightened monitoring
    if (requestPatterns[req.ip]) {
      requestPatterns[req.ip].suspiciousCount += 2;
    }
    
    return res.status(403).json({ error: 'Access denied for automated tools' });
  }
  
  // Check for inconsistent Accept headers (browsers typically send consistent Accept headers)
  const acceptHeader = req.headers['accept'] || '';
  if (!acceptHeader.includes('text/html') && 
      !acceptHeader.includes('application/json') && 
      !acceptHeader.includes('*/*') &&
      req.path.startsWith('/api/')) {
    
    // Not blocking but increasing suspicion score
    if (requestPatterns[req.ip]) {
      requestPatterns[req.ip].suspiciousCount++;
    }
  }
  
  next();
};

// Referrer policy checking
const referrerCheck = (req, res, next) => {
  // Skip for localhost/development environments, public endpoints and direct image access
  if (isLocalIP(req.ip) || 
      isLocalForwarded(req) ||
      req.path.startsWith('/api/public/') || 
      req.path.startsWith('/images/')) {
    return next();
  }
  
  // Mobile apps and some browsers don't always send referrers due to privacy settings
  // So referrer check should only add suspicion, not block
  const referrer = req.headers.referer || req.headers.referrer || '';
  const host = req.headers.host;
  
  // For API requests, check if the referrer is from our domain
  // But don't block if no referrer is provided (common in mobile apps)
  if (req.path.startsWith('/api/') && 
      referrer && 
      !referrer.includes(host) && 
      !referrer.includes('localhost')) {
    // Not blocking but add a flag for pattern detection
    req.suspiciousReferrer = true;
  }
  
  next();
};

// Token-based access for API endpoints (simple version)
const tokens = new Map(); // In production, this should be in Redis or similar

const generateToken = (ip) => {
  const token = uuidv4();
  tokens.set(token, { 
    ip, 
    created: Date.now(),
    expires: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
  });
  return token;
};

const tokenCheck = (req, res, next) => {
  // Skip token check for localhost/development environments
  if (isLocalIP(req.ip) || isLocalForwarded(req)) {
    return next();
  }
  
  // Skip token check for public endpoints and authentication
  if (req.path.startsWith('/api/public/') || 
      req.path.startsWith('/api/login') || 
      req.path.startsWith('/api/auth/') ||
      req.path.startsWith('/api/competitions/')) { // Allow competition endpoints without token
    return next();
  }
  
  const token = req.headers['x-access-token'];
  
  // If no token, generate one for the client
  if (!token) {
    const newToken = generateToken(req.ip);
    res.setHeader('X-Access-Token', newToken);
    return next();
  }
  
  // Verify token
  const tokenData = tokens.get(token);
  if (!tokenData) {
    // Token doesn't exist
    const newToken = generateToken(req.ip);
    res.setHeader('X-Access-Token', newToken);
    return next();
  }
  
  // Check if token is expired
  if (tokenData.expires < Date.now()) {
    tokens.delete(token);
    const newToken = generateToken(req.ip);
    res.setHeader('X-Access-Token', newToken);
    return next();
  }
  
  // More lenient IP check - only log mismatches but don't block
  // This handles users with dynamic IPs or behind proxies
  if (tokenData.ip !== req.ip) {
    console.log(`Token IP changed: ${tokenData.ip} to ${req.ip} - updating token`);
    tokenData.ip = req.ip; // Update the IP instead of blocking
  }
  
  // Valid token, continue
  next();
};

// Honeypot route creator
const setupHoneypots = (app) => {
  // List of fake endpoints that no legitimate user should access
  const honeypots = [
    '/api/v1/users',
    '/api/admin/settings',
    '/api/system/config',
    '/wp-login.php',
    '/admin/login',
    '/wp-admin',
    '/administrator'
  ];
  
  // Set up each honeypot route
  honeypots.forEach(route => {
    app.all(route, (req, res) => {
      const ip = req.ip;
      const userAgent = req.headers['user-agent'] || '';
      
      // Log the attempt
      console.log(`Honeypot triggered: ${ip} accessed ${route} with ${userAgent}`);
      
      // Skip blacklisting for localhost/development environments
      if (isLocalIP(ip) || isLocalForwarded(req)) {
        return res.status(200).json({ status: 'success', message: 'Operation completed' });
      }
      
      // Add to suspicious patterns
      if (requestPatterns[ip]) {
        requestPatterns[ip].suspiciousCount += 3; // More heavily penalize honeypot hits
        requestPatterns[ip].blocked = true;
      } else {
        requestPatterns[ip] = {
          count: 1,
          lastRequest: Date.now(),
          requests: [{ path: req.path, time: Date.now() }],
          userAgents: new Set([userAgent]),
          blocked: true,
          suspiciousCount: 3
        };
      }
      
      // Immediately blacklist IPs that hit honeypots with 24-hour expiration
      // 24 hours in milliseconds = 24 * 60 * 60 * 1000
      blacklistIP(ip, `Accessed honeypot: ${route}`, 24 * 60 * 60 * 1000);
      
      // Return a realistic-looking but fake response with delay
      setTimeout(() => {
        res.status(200).json({ status: 'success', message: 'Operation completed' });
      }, 1000);
    });
  });
};

// Simple headers check
const headersCheck = (req, res, next) => {
  // Skip for localhost
  if (isLocalIP(req.ip) || isLocalForwarded(req)) {
    return next();
  }
  
  // Most bots don't set the Accept-Language header
  if (!req.headers['accept-language'] && req.path.startsWith('/api/')) {
    // Not blocking but increasing suspicion
    if (requestPatterns[req.ip]) {
      requestPatterns[req.ip].suspiciousCount++;
    }
  }
  
  next();
};

// Clean periodic cleanup of rate limiting data (to prevent memory leaks)
let cleanupInterval = null;

const setupCleanup = () => {
  // 只有在非测试环境下才启动清理计时器
  if (process.env.NODE_ENV !== 'test') {
    cleanupInterval = setInterval(() => {
      const now = Date.now();
      const oneHourAgo = now - (60 * 60 * 1000);
      
      // Clean up request patterns
      for (const ip in requestPatterns) {
        if (requestPatterns[ip].lastRequest < oneHourAgo) {
          delete requestPatterns[ip];
        }
      }
      
      // Clean up expired tokens
      for (const [token, data] of tokens.entries()) {
        if (data.expires < now) {
          tokens.delete(token);
        }
      }
    }, 30 * 60 * 1000); // Run every 30 minutes
  }
};

// 添加停止清理计时器的方法
const stopCleanup = () => {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
    return true;
  }
  return false;
};

// Apply all anti-crawler middleware to an Express app
const applyAntiCrawler = (app, options = {}) => {
  // Default options
  const config = {
    enableBlacklist: process.env.NODE_ENV === 'production',
    enableUserAgentCheck: true,
    enableReferrerCheck: true,
    enableHeadersCheck: true,
    enablePatternDetection: true,
    enableTokenCheck: process.env.NODE_ENV === 'production',
    enableRateLimiting: true,
    enableHoneypots: process.env.NODE_ENV === 'production',
    ...options
  };
  
  console.log(`Applying anti-crawler protection with config:`, config);
  
  // Apply blacklist check first (most efficient), but only in production
  if (config.enableBlacklist) {
    app.use(blacklistMiddleware);
  }
  
  // Apply the middleware in appropriate order based on config
  if (config.enableUserAgentCheck) {
    app.use(userAgentCheck);
  }
  
  if (config.enableReferrerCheck) {
    app.use(referrerCheck);
  }
  
  if (config.enableHeadersCheck) {
    app.use(headersCheck);
  }
  
  if (config.enablePatternDetection) {
    app.use(patternDetection);
  }
  
  if (config.enableTokenCheck) {
    app.use(tokenCheck);
  }
  
  // Apply rate limiters
  if (config.enableRateLimiting) {
    app.use('/api/', apiLimiter);
    app.use('/api/login', authLimiter);
    app.use('/api/auth/', authLimiter);
  }
  
  // Set up honeypot routes
  if (config.enableHoneypots) {
    setupHoneypots(app);
  }
  
  // Start cleanup interval
  setupCleanup();
  
  console.log('Anti-crawler protection enabled');
};

module.exports = {
  applyAntiCrawler,
  standardLimiter,
  apiLimiter,
  authLimiter,
  patternDetection,
  userAgentCheck,
  referrerCheck,
  tokenCheck,
  setupHoneypots,
  isLocalIP,
  isLocalForwarded,
  stopCleanup  // 导出新增的停止方法
};