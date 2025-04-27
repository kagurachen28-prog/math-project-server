/**
 * Knowledge Points API Router
 * 
 * This module provides API endpoints for the internationalized knowledge points system.
 */

const express = require('express');
const router = express.Router();
const KnowledgePoint = require('../models/knowledge_points');

// Middleware to detect language
const detectLanguage = (req, res, next) => {
  // Get language from query param, header, or default to English
  const langCode = req.query.lang || req.get('Accept-Language')?.split(',')[0]?.split('-')[0] || 'en';
  req.langCode = ['en', 'cn'].includes(langCode) ? langCode : 'en'; // Validate language
  next();
};

// Middleware to parse pagination parameters
const parsePagination = (req, res, next) => {
  // Parse start and limit from query params, with defaults
  req.pagination = {
    start: parseInt(req.query.start, 10) || 0,
    limit: parseInt(req.query.limit, 10) || 20
  };
  
  // Ensure start is non-negative
  if (req.pagination.start < 0) {
    req.pagination.start = 0;
  }
  
  // Cap limit to prevent excessive queries
  if (req.pagination.limit > 100) {
    req.pagination.limit = 100;
  } else if (req.pagination.limit < 1) {
    req.pagination.limit = 20;
  }
  
  next();
};

router.use(detectLanguage);
router.use(parsePagination);

// Get all categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await KnowledgePoint.getAllCategories();
    res.json({ categories });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Get subcategories for a category
router.get('/subcategories/:category', async (req, res) => {
  try {
    const subcategories = await KnowledgePoint.getSubcategoriesByCategory(req.params.category);
    res.json({ subcategories });
  } catch (error) {
    console.error('Error fetching subcategories:', error);
    res.status(500).json({ error: 'Failed to fetch subcategories' });
  }
});

// IMPORTANT: Order matters for route matching - more specific routes should come first

// Get knowledge points for a category and subcategory (legacy format)
router.get('/knowledge-points/:category/:subcategory', async (req, res) => {
  try {
    const knowledgePoints = await KnowledgePoint.getKnowledgePoints(
      req.params.category, 
      req.params.subcategory,
      req.langCode
    );
    
    // No need to parse examples as JSON - it's now plain text
    res.json({ knowledge_points: knowledgePoints });
  } catch (error) {
    console.error('Error fetching knowledge points:', error);
    res.status(500).json({ error: 'Failed to fetch knowledge points' });
  }
});

// New simplified route with pagination support
router.get('/:category', async (req, res) => {
  try {
    const category = req.params.category;
    const subcategory = req.query.subcategory;
    const { start, limit } = req.pagination;
    
    // Process example JSON helper function
    const processExamples = (kp) => {
      // No longer need to parse examples as JSON - it's now plain text
      return kp;
    };
    
    if (subcategory) {
      // If subcategory is provided, use the subcategory-specific paginated method
      const result = await KnowledgePoint.getKnowledgePointsBySubcategory(
        category, 
        subcategory,
        req.langCode,
        start,
        limit
      );
      
      // Process examples if stored as JSON
      result.knowledge_points = result.knowledge_points.map(processExamples);
      
      res.json({
        knowledge_points: result.knowledge_points,
        pagination: result.pagination
      });
    } else {
      // If no subcategory is provided, use the category paginated method
      const result = await KnowledgePoint.getKnowledgePointsByCategory(
        category,
        req.langCode,
        start,
        limit
      );
      
      // Process examples if stored as JSON
      result.knowledge_points = result.knowledge_points.map(processExamples);
      
      res.json({
        knowledge_points: result.knowledge_points,
        pagination: result.pagination
      });
    }
  } catch (error) {
    console.error('Error fetching knowledge points:', error);
    res.status(500).json({ error: 'Failed to fetch knowledge points' });
  }
});

// Get knowledge points for a category with optional subcategory filter (new format)
router.get('/knowledge-points/:category', async (req, res) => {
  // This is now a legacy route - keeping for backward compatibility
  // Same functionality as the /:category route above
  try {
    const category = req.params.category;
    const subcategory = req.query.subcategory;
    
    if (subcategory) {
      // If subcategory is provided as a query parameter, filter by both
      const knowledgePoints = await KnowledgePoint.getKnowledgePoints(
        category, 
        subcategory,
        req.langCode
      );
      
      // No need to parse examples as JSON - it's now plain text
      res.json({ knowledge_points: knowledgePoints });
    } else {
      // If no subcategory is provided, get all knowledge points for the category
      const subcategories = await KnowledgePoint.getSubcategoriesByCategory(category);
      const result = {};
      
      for (const subcat of subcategories) {
        const knowledgePoints = await KnowledgePoint.getKnowledgePoints(
          category,
          subcat,
          req.langCode
        );
        
        // No need to parse examples as JSON - it's now plain text
        result[subcat] = knowledgePoints;
      }
      
      res.json({ 
        category: category, 
        knowledge_points_by_subcategory: result 
      });
    }
  } catch (error) {
    console.error('Error fetching knowledge points:', error);
    res.status(500).json({ error: 'Failed to fetch knowledge points' });
  }
});

// Get a specific knowledge point by ID
router.get('/knowledge-point/:id', async (req, res) => {
  try {
    const knowledgePoint = await KnowledgePoint.getKnowledgePointById(
      req.params.id,
      req.langCode
    );
    
    if (!knowledgePoint) {
      return res.status(404).json({ error: 'Knowledge point not found' });
    }
    
    // No need to parse examples as JSON - it's now plain text
    
    res.json({ knowledge_point: knowledgePoint });
  } catch (error) {
    console.error('Error fetching knowledge point:', error);
    res.status(500).json({ error: 'Failed to fetch knowledge point' });
  }
});

// Get all knowledge points for a category (aggregated)
router.get('/category-knowledge-points/:category', async (req, res) => {
  try {
    const subcategories = await KnowledgePoint.getSubcategoriesByCategory(req.params.category);
    const result = {};
    
    for (const subcategory of subcategories) {
      const knowledgePoints = await KnowledgePoint.getKnowledgePoints(
        req.params.category,
        subcategory,
        req.langCode
      );
      
      // No need to parse examples as JSON - it's now plain text
      result[subcategory] = knowledgePoints;
    }
    
    res.json({ category: req.params.category, knowledge_points_by_subcategory: result });
  } catch (error) {
    console.error('Error fetching category knowledge points:', error);
    res.status(500).json({ error: 'Failed to fetch category knowledge points' });
  }
});

module.exports = router;