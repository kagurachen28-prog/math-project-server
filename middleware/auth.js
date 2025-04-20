/**
 * Authentication middleware for protecting API routes
 */
const jwt = require('jsonwebtoken');

/**
 * Middleware to authenticate requests with JWT token
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const authenticateToken = (req, res, next) => {
  // Extract token from Authorization header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  try {
    // Verify token using JWT_SECRET
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_do_not_use_in_production');
    
    // Attach user info to request object
    req.user = decoded;
    
    // Continue to next middleware
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(403).json({ error: 'Invalid token' });
  }
};

/**
 * Middleware to check if user has admin role
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const checkAdminRole = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // We're using a simple approach here - either by checking roles in the JWT
  // or by querying the database for user roles
  if (req.user.roles && req.user.roles.includes('admin')) {
    return next();
  }
  
  // If roles aren't in the JWT, you may want to check the database
  // For now, we'll assume admin users have ID 1 or a special property
  if (req.user.id === 1 || req.user.isAdmin) {
    req.user.roles = ['admin']; // Add admin role for future checks
    return next();
  }
  
  return res.status(403).json({ error: 'Admin privileges required' });
};

module.exports = {
  authenticateToken,
  checkAdminRole
};