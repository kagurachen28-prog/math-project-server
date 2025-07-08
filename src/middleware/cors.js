/**
 * CORS Middleware Configuration
 * DO NOT MODIFY OR REMOVE THIS FILE
 * This middleware is critical for frontend-backend communication
 */

const corsMiddleware = (req, res, next) => {
  // Allow the specific frontend URL or localhost:3000 as fallback
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:3000';
  
  // Get the request origin
  const origin = req.headers.origin;
  
  // Allow multiple localhost ports for development
  const allowedOrigins = [
    allowedOrigin,
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:5173', // Vite default port
    'http://localhost:5174'  // Vite alternate port
  ];
  
  // Set CORS headers - Allow the specific origin that sent the request
  if (allowedOrigins.includes(origin) || !origin) {
    res.header('Access-Control-Allow-Origin', origin || '*');
  } else {
    // If using wildcard, set it here
    res.header('Access-Control-Allow-Origin', '*');
  }
  
  // Essential CORS headers for preflight to work correctly
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Access-Token');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header('Access-Control-Max-Age', '86400'); // 24 hours
  res.header('Access-Control-Expose-Headers', 'Authorization, X-Access-Token');
  
  // Handle preflight requests (OPTIONS)
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  next();
};

const corsErrorHandler = (err, req, res, next) => {
  if (err.message && err.message.includes('CORS')) {
    console.error('CORS Error:', err);
    return res.status(403).json({
      error: 'CORS error',
      message: 'Cross-Origin Request blocked. Please check CORS configuration.'
    });
  }
  next(err);
};

module.exports = {
  corsMiddleware,
  corsErrorHandler
};
