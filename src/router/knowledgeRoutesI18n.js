/**
 * Knowledge Points i18n Routes
 * 
 * This module provides API routes for the internationalized knowledge points system.
 * All routes are prefixed with /api/v2/ to avoid conflicts with the existing API.
 */

const express = require('express');
const router = express.Router();

// Import i18n models
const Categories = require('../models/categories');
const Subcategories = require('../models/subcategories');
const KnowledgePointsI18n = require('../models/knowledge_points_i18n');

/**
 * Feature flag middleware to enable/disable i18n API
 * This allows for easy rollback if needed
 */
const i18nFeatureFlag = (req, res, next) => {
  const enableI18n = process.env.ENABLE_I18N !== 'false'; // Default to true
  if (!enableI18n) {
    return res.status(404).json({ error: 'i18n API is currently disabled' });
  }
  next();
};

// Apply feature flag to all routes
router.use(i18nFeatureFlag);

/**
 * GET /api/v2/categories
 * Returns all categories with their keys
 */
router.get('/categories', async (req, res) => {
  try {
    const categories = await Categories.getAll();
    res.json({ categories });
  } catch (err) {
    console.error('Error retrieving categories:', err);
    res.status(500).json({ error: 'Failed to retrieve categories' });
  }
});

/**
 * GET /api/v2/categories/:categoryKey
 * Returns a specific category by key
 */
router.get('/categories/:categoryKey', async (req, res) => {
  try {
    const { categoryKey } = req.params;
    const category = await Categories.getByKey(categoryKey);
    
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    res.json({ category });
  } catch (err) {
    console.error('Error retrieving category:', err);
    res.status(500).json({ error: 'Failed to retrieve category' });
  }
});

/**
 * GET /api/v2/subcategories
 * Returns all subcategories
 */
router.get('/subcategories', async (req, res) => {
  try {
    const subcategories = await Subcategories.getAll();
    res.json({ subcategories });
  } catch (err) {
    console.error('Error retrieving subcategories:', err);
    res.status(500).json({ error: 'Failed to retrieve subcategories' });
  }
});

/**
 * GET /api/v2/categories/:categoryKey/subcategories
 * Returns subcategories for a specific category
 */
router.get('/categories/:categoryKey/subcategories', async (req, res) => {
  try {
    const { categoryKey } = req.params;
    
    // Verify category exists
    const categoryExists = await Categories.exists(categoryKey);
    if (!categoryExists) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    const subcategories = await Subcategories.getByCategoryKey(categoryKey);
    res.json({ subcategories });
  } catch (err) {
    console.error('Error retrieving subcategories:', err);
    res.status(500).json({ error: 'Failed to retrieve subcategories' });
  }
});

/**
 * GET /api/v2/knowledge-points
 * Returns all knowledge points
 */
router.get('/knowledge-points', async (req, res) => {
  try {
    const knowledgePoints = await KnowledgePointsI18n.getAll();
    res.json({ knowledgePoints });
  } catch (err) {
    console.error('Error retrieving knowledge points:', err);
    res.status(500).json({ error: 'Failed to retrieve knowledge points' });
  }
});

/**
 * GET /api/v2/categories/:categoryKey/knowledge-points
 * Returns knowledge points for a specific category
 */
router.get('/categories/:categoryKey/knowledge-points', async (req, res) => {
  try {
    const { categoryKey } = req.params;
    
    // Verify category exists
    const categoryExists = await Categories.exists(categoryKey);
    if (!categoryExists) {
      return res.status(404).json({ error: 'Category not found' });
    }
    
    const knowledgePoints = await KnowledgePointsI18n.getByCategoryKey(categoryKey);
    res.json({ knowledgePoints });
  } catch (err) {
    console.error('Error retrieving knowledge points:', err);
    res.status(500).json({ error: 'Failed to retrieve knowledge points' });
  }
});

/**
 * GET /api/v2/categories/:categoryKey/subcategories/:subcategoryKey/knowledge-points
 * Returns knowledge points for a specific category and subcategory
 */
router.get('/categories/:categoryKey/subcategories/:subcategoryKey/knowledge-points', async (req, res) => {
  try {
    const { categoryKey, subcategoryKey } = req.params;
    
    // Verify category and subcategory exist
    const subcategoryExists = await Subcategories.exists(subcategoryKey, categoryKey);
    if (!subcategoryExists) {
      return res.status(404).json({ error: 'Category or subcategory not found' });
    }
    
    const knowledgePoints = await KnowledgePointsI18n.getBySubcategoryKey(categoryKey, subcategoryKey);
    res.json({ knowledgePoints });
  } catch (err) {
    console.error('Error retrieving knowledge points:', err);
    res.status(500).json({ error: 'Failed to retrieve knowledge points' });
  }
});

/**
 * GET /api/v2/knowledge-points/:id
 * Returns a specific knowledge point by ID
 */
router.get('/knowledge-points/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const knowledgePoint = await KnowledgePointsI18n.getById(parseInt(id, 10));
    
    if (!knowledgePoint) {
      return res.status(404).json({ error: 'Knowledge point not found' });
    }
    
    res.json({ knowledgePoint });
  } catch (err) {
    console.error('Error retrieving knowledge point:', err);
    res.status(500).json({ error: 'Failed to retrieve knowledge point' });
  }
});

/**
 * GET /api/v2/knowledge-points/content/:contentKey
 * Returns a specific knowledge point by content key
 */
router.get('/knowledge-points/content/:contentKey', async (req, res) => {
  try {
    const { contentKey } = req.params;
    const knowledgePoint = await KnowledgePointsI18n.getByContentKey(contentKey);
    
    if (!knowledgePoint) {
      return res.status(404).json({ error: 'Knowledge point not found' });
    }
    
    res.json({ knowledgePoint });
  } catch (err) {
    console.error('Error retrieving knowledge point:', err);
    res.status(500).json({ error: 'Failed to retrieve knowledge point' });
  }
});

/**
 * GET /api/v2/knowledge-points/original/:originalId
 * Returns a knowledge point by its original ID (for migration compatibility)
 */
router.get('/knowledge-points/original/:originalId', async (req, res) => {
  try {
    const { originalId } = req.params;
    const knowledgePoint = await KnowledgePointsI18n.getByOriginalId(parseInt(originalId, 10));
    
    if (!knowledgePoint) {
      return res.status(404).json({ error: 'Knowledge point not found' });
    }
    
    res.json({ knowledgePoint });
  } catch (err) {
    console.error('Error retrieving knowledge point:', err);
    res.status(500).json({ error: 'Failed to retrieve knowledge point' });
  }
});

/**
 * GET /api/v2/aggregate
 * Aggregated data endpoint for the i18n system
 */
router.get('/aggregate', async (req, res) => {
  try {
    // Run queries in parallel for better performance
    const [categories, subcategories] = await Promise.all([
      Categories.getAll(),
      Subcategories.getAll()
    ]);
    
    // Count knowledge points per category and subcategory
    const categoryKnowledgePointCounts = {};
    const subcategoryKnowledgePointCounts = {};
    
    // For each category, count knowledge points
    for (const category of categories) {
      const knowledgePoints = await KnowledgePointsI18n.getByCategoryKey(category.key);
      categoryKnowledgePointCounts[category.key] = knowledgePoints.length;
      
      // Get subcategories for this category
      const categorySubcategories = await Subcategories.getByCategoryKey(category.key);
      
      // For each subcategory, count knowledge points
      for (const subcategory of categorySubcategories) {
        const subKnowledgePoints = await KnowledgePointsI18n.getBySubcategoryKey(
          category.key, 
          subcategory.key
        );
        
        if (!subcategoryKnowledgePointCounts[category.key]) {
          subcategoryKnowledgePointCounts[category.key] = {};
        }
        
        subcategoryKnowledgePointCounts[category.key][subcategory.key] = subKnowledgePoints.length;
      }
    }
    
    res.json({
      categories,
      subcategories,
      totalCategories: categories.length,
      totalSubcategories: subcategories.length,
      categoryKnowledgePointCounts,
      subcategoryKnowledgePointCounts
    });
  } catch (err) {
    console.error('Error retrieving aggregate data:', err);
    res.status(500).json({ error: 'Failed to retrieve aggregate data' });
  }
});

module.exports = router;