/**
 * Monitoring Routes
 * 
 * Routes for accessing monitoring data including:
 * - Validation error statistics
 * - Validation performance metrics
 * - Validation analysis reports
 */

const express = require('express');
const router = express.Router();

// Import validation monitoring controller
const validationController = require('../controllers/monitoring/validationMonitoringController');

// Middleware to check for admin role
const isAdmin = (req, res, next) => {
  // In development, allow all access
  if (process.env.NODE_ENV !== 'production') {
    return next();
  }
  
  // In production, check user roles
  if (req.user && req.user.roles && req.user.roles.includes('admin')) {
    return next();
  }
  
  return res.status(403).json({ error: 'Admin access required' });
};

// Routes for validation monitoring
router.get('/validation/errors', isAdmin, validationController.getErrorStats);
router.get('/validation/performance', isAdmin, validationController.getPerformanceMetrics);
router.post('/validation/analyze', isAdmin, validationController.runAnalysis);
router.get('/validation/reports', isAdmin, validationController.getReportsList);
router.get('/validation/reports/:filename', isAdmin, validationController.getReport);
router.get('/validation/reports/*', isAdmin, validationController.serveReportFile);

module.exports = router;