const fs = require('fs');
const path = require('path');

// Path to the blacklist file
const blacklistPath = path.join(__dirname, '../data/ip_blacklist.json');

// Ensure data directory exists
const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize blacklist from file or create a new one
let blacklistedIPs = {};
try {
  if (fs.existsSync(blacklistPath)) {
    const fileData = fs.readFileSync(blacklistPath, 'utf8');
    blacklistedIPs = JSON.parse(fileData);
    console.log(`Loaded ${Object.keys(blacklistedIPs).length} blacklisted IPs`);
  } else {
    // Create empty blacklist file
    fs.writeFileSync(blacklistPath, JSON.stringify({}), 'utf8');
    console.log('Created new IP blacklist file');
  }
} catch (error) {
  console.error('Error loading IP blacklist:', error);
  blacklistedIPs = {};
}

// Check if an IP is blacklisted
const isBlacklisted = (ip) => {
  return !!blacklistedIPs[ip] && blacklistedIPs[ip].active;
};

// Add an IP to the blacklist with a reason
const blacklistIP = (ip, reason = 'Suspicious activity', expiration = null) => {
  blacklistedIPs[ip] = {
    timestamp: Date.now(),
    reason,
    active: true,
    expiration: expiration ? Date.now() + expiration : null
  };
  saveBlacklist();
  return true;
};

// Remove an IP from the blacklist
const whitelistIP = (ip) => {
  if (blacklistedIPs[ip]) {
    delete blacklistedIPs[ip];
    saveBlacklist();
    return true;
  }
  return false;
};

// Save the blacklist to disk
const saveBlacklist = () => {
  try {
    fs.writeFileSync(blacklistPath, JSON.stringify(blacklistedIPs, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error saving IP blacklist:', error);
    return false;
  }
};

// Clean up expired blacklist entries
const cleanupBlacklist = () => {
  const now = Date.now();
  let changed = false;
  
  for (const [ip, data] of Object.entries(blacklistedIPs)) {
    if (data.expiration && data.expiration < now) {
      delete blacklistedIPs[ip];
      changed = true;
    }
  }
  
  if (changed) {
    saveBlacklist();
  }
  
  return changed;
};

// Create a middleware to check and reject blacklisted IPs
const blacklistMiddleware = (req, res, next) => {
  const ip = req.ip;
  
  if (isBlacklisted(ip)) {
    // If blacklisted, return 403 Forbidden
    return res.status(403).json({
      error: 'Access denied',
      message: 'Your IP address has been blocked due to suspicious activity'
    });
  }
  
  next();
};

// Setup periodic cleanup of expired blacklist entries
let cleanupInterval = null;

// Start the cleanup interval if not in test environment
if (process.env.NODE_ENV !== 'test') {
  cleanupInterval = setInterval(cleanupBlacklist, 60 * 60 * 1000); // Run every hour
}

// Function to stop the interval (useful for tests)
const stopCleanupInterval = () => {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
    return true;
  }
  return false;
};

module.exports = {
  isBlacklisted,
  blacklistIP,
  whitelistIP,
  blacklistMiddleware,
  cleanupBlacklist,
  stopCleanupInterval // Export the function to stop the interval
};