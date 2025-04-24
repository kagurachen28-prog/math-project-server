/**
 * Schema Editor API Router
 * Provides endpoints for managing and validating JSON schemas
 */
const express = require('express');
const router = express.Router();
const { 
  getSchemas, 
  getSchemaById, 
  createSchema, 
  updateSchema, 
  validateDocument, 
  getSchemaVersions,
  rollbackSchema
} = require('../../controllers/schema-editor/schemaController');

// GET all schemas
router.get('/schemas', getSchemas);

// GET schema by ID
router.get('/schemas/:id', getSchemaById);

// POST create new schema
router.post('/schemas', createSchema);

// PUT update existing schema
router.put('/schemas/:id', updateSchema);

// POST validate document against schema
router.post('/validate', validateDocument);

// GET schema version history
router.get('/schemas/:id/versions', getSchemaVersions);

// POST rollback schema to previous version
router.post('/schemas/:id/rollback/:versionId', rollbackSchema);

module.exports = router;