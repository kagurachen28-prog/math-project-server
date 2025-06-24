/**
 * Schema Editor Router
 * 
 * 处理Schema验证规则编辑的路由
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs').promises;

// Mock schema data - in production, this would come from database or file system
const mockSchemas = [
  {
    name: 'problems_schema',
    type: 'problems',
    version: '1.0.0',
    lastModified: new Date().toISOString()
  },
  {
    name: 'exams_schema',
    type: 'exams',
    version: '1.0.0',
    lastModified: new Date().toISOString()
  },
  {
    name: 'knowledge_points_schema',
    type: 'knowledge_points',
    version: '1.0.0',
    lastModified: new Date().toISOString()
  },
  {
    name: 'users_schema',
    type: 'users',
    version: '1.0.0',
    lastModified: new Date().toISOString()
  },
  {
    name: 'competitions_schema',
    type: 'competitions',
    version: '1.0.0',
    lastModified: new Date().toISOString()
  }
];

// Get all schemas
router.get('/schemas', async (req, res) => {
  try {
    // Check if user is admin
    if (!req.user || !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    res.json(mockSchemas);
  } catch (error) {
    console.error('Error fetching schemas:', error);
    res.status(500).json({ error: 'Failed to fetch schemas' });
  }
});

// Get specific schema
router.get('/schemas/:schemaName', async (req, res) => {
  try {
    // Check if user is admin
    if (!req.user || !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { schemaName } = req.params;
    
    // Try to load actual schema from file system
    try {
      const schemaPath = path.join(__dirname, '..', 'data', 'schema', 'current', `${schemaName}.json`);
      const schemaContent = await fs.readFile(schemaPath, 'utf-8');
      const schema = JSON.parse(schemaContent);
      
      res.json({
        name: schemaName,
        content: schema
      });
    } catch (fileError) {
      // If file doesn't exist, return a mock schema
      const mockSchema = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "type": "object",
        "title": schemaName.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        "properties": {
          "id": {
            "type": "string",
            "description": "Unique identifier"
          },
          "created_at": {
            "type": "string",
            "format": "date-time",
            "description": "Creation timestamp"
          },
          "updated_at": {
            "type": "string",
            "format": "date-time",
            "description": "Last update timestamp"
          }
        },
        "required": ["id"]
      };
      
      res.json({
        name: schemaName,
        content: mockSchema
      });
    }
  } catch (error) {
    console.error('Error loading schema:', error);
    res.status(500).json({ error: 'Failed to load schema' });
  }
});

// Update schema
router.put('/schemas/:schemaName', async (req, res) => {
  try {
    // Check if user is admin
    if (!req.user || !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { schemaName } = req.params;
    const { content } = req.body;

    // Validate the schema is valid JSON
    if (!content || typeof content !== 'object') {
      return res.status(400).json({ error: 'Invalid schema content' });
    }

    // In production, save to database or file system
    // For now, just return success
    console.log(`Schema ${schemaName} would be updated with:`, content);

    res.json({
      success: true,
      message: 'Schema updated successfully (mock)'
    });
  } catch (error) {
    console.error('Error updating schema:', error);
    res.status(500).json({ error: 'Failed to update schema' });
  }
});

// Validate data against schema
router.post('/validate', async (req, res) => {
  try {
    // Check if user is admin
    if (!req.user || !req.user.roles?.includes('admin')) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { schema, data } = req.body;

    // Simple validation logic - in production, use a proper JSON Schema validator
    const errors = [];
    
    if (schema.required && Array.isArray(schema.required)) {
      for (const field of schema.required) {
        if (!data[field]) {
          errors.push(`Missing required field: ${field}`);
        }
      }
    }

    if (schema.properties) {
      for (const [key, prop] of Object.entries(schema.properties)) {
        if (data[key] !== undefined) {
          // Type validation
          if (prop.type && typeof data[key] !== prop.type) {
            errors.push(`Field '${key}' should be of type ${prop.type}`);
          }
          
          // String length validation
          if (prop.type === 'string' && data[key]) {
            if (prop.minLength && data[key].length < prop.minLength) {
              errors.push(`Field '${key}' should have at least ${prop.minLength} characters`);
            }
            if (prop.maxLength && data[key].length > prop.maxLength) {
              errors.push(`Field '${key}' should have at most ${prop.maxLength} characters`);
            }
          }
          
          // Number range validation
          if (prop.type === 'number' && typeof data[key] === 'number') {
            if (prop.minimum !== undefined && data[key] < prop.minimum) {
              errors.push(`Field '${key}' should be at least ${prop.minimum}`);
            }
            if (prop.maximum !== undefined && data[key] > prop.maximum) {
              errors.push(`Field '${key}' should be at most ${prop.maximum}`);
            }
          }
        }
      }
    }

    res.json({
      valid: errors.length === 0,
      errors: errors
    });
  } catch (error) {
    console.error('Error validating data:', error);
    res.status(500).json({ error: 'Validation error' });
  }
});

// Legacy endpoints - redirect to new ones
router.get('/rule-types', (req, res) => res.json([]));
router.put('/schemas/:schemaName/rules', (req, res) => res.json({ success: true }));
router.post('/schemas/:schemaName/rules', (req, res) => res.json({ success: true }));
router.delete('/schemas/:schemaName/rules/:ruleId', (req, res) => res.json({ success: true }));
router.post('/schemas/:schemaName/validate', (req, res) => res.redirect(307, '/api/schema-editor/validate'));
router.post('/validate/:name', (req, res) => res.redirect(307, '/api/schema-editor/validate'));
router.get('/rules', (req, res) => res.json([]));
router.get('/rules/:name', (req, res) => res.json({}));
router.post('/rules', (req, res) => res.json({ success: true }));
router.put('/rules/:name', (req, res) => res.json({ success: true }));
router.delete('/rules/:name', (req, res) => res.json({ success: true }));

module.exports = router;