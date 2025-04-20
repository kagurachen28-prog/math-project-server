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

router.use(detectLanguage);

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
    
    // Process examples if stored as JSON
    const processedKnowledgePoints = knowledgePoints.map(kp => {
      if (kp.examples && typeof kp.examples === 'string') {
        try {
          kp.examples = JSON.parse(kp.examples);
        } catch (e) {
          console.error('Error parsing examples JSON:', e);
        }
      }
      return kp;
    });
    
    res.json({ knowledge_points: processedKnowledgePoints });
  } catch (error) {
    console.error('Error fetching knowledge points:', error);
    res.status(500).json({ error: 'Failed to fetch knowledge points' });
  }
});

// Get knowledge points for a category with optional subcategory filter (new format)
router.get('/knowledge-points/:category', async (req, res) => {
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
      
      // Process examples if stored as JSON
      const processedKnowledgePoints = knowledgePoints.map(kp => {
        if (kp.examples && typeof kp.examples === 'string') {
          try {
            kp.examples = JSON.parse(kp.examples);
          } catch (e) {
            console.error('Error parsing examples JSON:', e);
          }
        }
        return kp;
      });
      
      res.json({ knowledge_points: processedKnowledgePoints });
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
        
        // Process examples if stored as JSON
        const processedKnowledgePoints = knowledgePoints.map(kp => {
          if (kp.examples && typeof kp.examples === 'string') {
            try {
              kp.examples = JSON.parse(kp.examples);
            } catch (e) {
              console.error('Error parsing examples JSON:', e);
            }
          }
          return kp;
        });
        
        result[subcat] = processedKnowledgePoints;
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
    
    // Process examples if stored as JSON
    if (knowledgePoint.examples && typeof knowledgePoint.examples === 'string') {
      try {
        knowledgePoint.examples = JSON.parse(knowledgePoint.examples);
      } catch (e) {
        console.error('Error parsing examples JSON:', e);
      }
    }
    
    res.json({ knowledge_point: knowledgePoint });
  } catch (error) {
    console.error('Error fetching knowledge point:', error);
    res.status(500).json({ error: 'Failed to fetch knowledge point' });
  }
});

// Create a new knowledge point
router.post('/knowledge-point', async (req, res) => {
  try {
    const { knowledgePoint, translations } = req.body;
    
    if (!knowledgePoint || !translations || Object.keys(translations).length === 0) {
      return res.status(400).json({ error: 'Invalid request body' });
    }
    
    const createdKnowledgePoint = await KnowledgePoint.create(knowledgePoint, translations);
    res.status(201).json({ knowledge_point: createdKnowledgePoint });
  } catch (error) {
    console.error('Error creating knowledge point:', error);
    res.status(500).json({ error: 'Failed to create knowledge point' });
  }
});

// Update translations for a knowledge point
router.put('/knowledge-point/:id/translations', async (req, res) => {
  try {
    const { translations } = req.body;
    
    if (!translations || Object.keys(translations).length === 0) {
      return res.status(400).json({ error: 'Invalid request body' });
    }
    
    const success = await KnowledgePoint.updateTranslations(req.params.id, translations);
    
    if (!success) {
      return res.status(404).json({ error: 'Knowledge point not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating knowledge point translations:', error);
    res.status(500).json({ error: 'Failed to update knowledge point translations' });
  }
});

// Delete a knowledge point
router.delete('/knowledge-point/:id', async (req, res) => {
  try {
    const success = await KnowledgePoint.delete(req.params.id);
    
    if (!success) {
      return res.status(404).json({ error: 'Knowledge point not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting knowledge point:', error);
    res.status(500).json({ error: 'Failed to delete knowledge point' });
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
      
      // Process examples if stored as JSON
      const processedKnowledgePoints = knowledgePoints.map(kp => {
        if (kp.examples && typeof kp.examples === 'string') {
          try {
            kp.examples = JSON.parse(kp.examples);
          } catch (e) {
            console.error('Error parsing examples JSON:', e);
          }
        }
        return kp;
      });
      
      result[subcategory] = processedKnowledgePoints;
    }
    
    res.json({ category: req.params.category, knowledge_points_by_subcategory: result });
  } catch (error) {
    console.error('Error fetching category knowledge points:', error);
    res.status(500).json({ error: 'Failed to fetch category knowledge points' });
  }
});

module.exports = router;