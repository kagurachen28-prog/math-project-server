/**
 * CORS Middleware Configuration
 * DO NOT MODIFY OR REMOVE THIS FILE
 * This middleware is critical for frontend-backend communication
 */

const corsMiddleware = (req, res, next) => {
  res.header('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:3000');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
};

const corsErrorHandler = (err, req, res, next) => {
  if (err.message.includes('CORS')) {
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
