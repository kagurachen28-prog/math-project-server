/**
 * Schema Editor Controller
 * 
 * Handles logic for managing JSON Schema validation rules
 */

const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });
const addFormats = require('ajv-formats');
addFormats(ajv);

// Schema files directory
const SCHEMA_DIR = path.join(__dirname, '../../../src/data/schema/current');
// Schema history directory
const SCHEMA_HISTORY_DIR = path.join(__dirname, '../../../src/data/schema/history');

// Ensure history directory exists
if (!fs.existsSync(SCHEMA_HISTORY_DIR)) {
  fs.mkdirSync(SCHEMA_HISTORY_DIR, { recursive: true });
}

/**
 * Get all available schemas
 */
exports.getAllSchemas = (req, res) => {
  try {
    const schemaFiles = fs.readdirSync(SCHEMA_DIR)
      .filter(file => file.endsWith('.json') && !file.includes('history'));
    
    const schemas = schemaFiles.map(file => {
      const schema = JSON.parse(fs.readFileSync(path.join(SCHEMA_DIR, file), 'utf8'));
      const name = path.basename(file, '.json');
      return {
        name,
        title: schema.title || name,
        description: schema.description || '',
        path: `/schema-editor/schemas/${name}`
      };
    });
    
    return res.json({
      status: 'success',
      schemas
    });
  } catch (error) {
    console.error('Error loading schemas:', error);
    return res.status(500).json({
      status: 'error',
      message: '加载Schema列表失败',
      error: error.message
    });
  }
};

/**
 * Get schema details by name
 */
exports.getSchemaDetails = (req, res) => {
  const { schemaName } = req.params;
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }
    
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    const uiSchema = convertSchemaToUiFormat(schema, schemaName);
    
    return res.json({
      status: 'success',
      name: schemaName,
      title: schema.title || schemaName,
      description: schema.description || '',
      originalSchema: schema,
      uiSchema
    });
  } catch (error) {
    console.error(`Error loading schema ${schemaName}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `加载Schema "${schemaName}" 失败`,
      error: error.message
    });
  }
};

/**
 * Get available rule types for schema validation
 */
exports.getRuleTypes = (req, res) => {
  try {
    // Define supported rule types for different field types
    const ruleTypes = {
      // String validation rules
      'string': {
        label: '类型验证',
        options: [
          { value: 'string', label: '文本' }
        ]
      },
      'format': {
        label: '格式验证',
        options: [
          { value: 'email', label: '电子邮箱' },
          { value: 'uri', label: '网址' },
          { value: 'date', label: '日期' },
          { value: 'date-time', label: '日期时间' },
          { value: 'time', label: '时间' },
          { value: 'uuid', label: 'UUID' },
          { value: 'password', label: '密码' }
        ]
      },
      'minLength': {
        label: '最小长度',
        type: 'number'
      },
      'maxLength': {
        label: '最大长度',
        type: 'number'
      },
      'pattern': {
        label: '正则表达式',
        type: 'string'
      },
      'enum': {
        label: '枚举值',
        type: 'array'
      },
      
      // Number validation rules
      'number': {
        label: '类型验证',
        options: [
          { value: 'number', label: '数字' },
          { value: 'integer', label: '整数' }
        ]
      },
      'minimum': {
        label: '最小值',
        type: 'number'
      },
      'maximum': {
        label: '最大值',
        type: 'number'
      },
      'exclusiveMinimum': {
        label: '大于',
        type: 'number'
      },
      'exclusiveMaximum': {
        label: '小于',
        type: 'number'
      },
      'multipleOf': {
        label: '倍数',
        type: 'number'
      },
      
      // Array validation rules
      'array': {
        label: '类型验证',
        options: [
          { value: 'array', label: '数组' }
        ]
      },
      'minItems': {
        label: '最小数量',
        type: 'number'
      },
      'maxItems': {
        label: '最大数量',
        type: 'number'
      },
      'uniqueItems': {
        label: '唯一项',
        type: 'boolean'
      },
      
      // Object validation rules
      'object': {
        label: '类型验证',
        options: [
          { value: 'object', label: '对象' }
        ]
      },
      'required': {
        label: '必填字段',
        type: 'array'
      },
      
      // Boolean validation rule
      'boolean': {
        label: '类型验证',
        options: [
          { value: 'boolean', label: '布尔值' }
        ]
      }
    };
    
    return res.json({
      status: 'success',
      ruleTypes
    });
  } catch (error) {
    console.error('Error getting rule types:', error);
    return res.status(500).json({
      status: 'error',
      message: '获取规则类型失败',
      error: error.message
    });
  }
};

/**
 * Update schema rules
 */
exports.updateSchemaRules = (req, res) => {
  const { schemaName } = req.params;
  const { fieldPath, rules } = req.body;
  
  if (!fieldPath || !rules) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }
    
    // Read the current schema
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // Back up the current schema
    backupSchema(schemaName, schema);
    
    // Update the schema with new rules
    const updatedSchema = updateFieldRules(schema, fieldPath, rules);
    
    // Write the updated schema back to the file
    fs.writeFileSync(schemaPath, JSON.stringify(updatedSchema, null, 2), 'utf8');
    
    return res.json({
      status: 'success',
      message: `成功更新 "${schemaName}" 的验证规则`,
      fieldPath
    });
  } catch (error) {
    console.error(`Error updating schema ${schemaName}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `更新Schema "${schemaName}" 规则失败`,
      error: error.message
    });
  }
};

/**
 * Add a new rule to schema
 */
exports.addSchemaRule = (req, res) => {
  const { schemaName } = req.params;
  const { fieldPath, ruleType, ruleValue } = req.body;
  
  if (!fieldPath || !ruleType || ruleValue === undefined) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }
    
    // Read the current schema
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // Back up the current schema
    backupSchema(schemaName, schema);
    
    // Add the new rule
    const updatedSchema = addFieldRule(schema, fieldPath, ruleType, ruleValue);
    
    // Write the updated schema back to the file
    fs.writeFileSync(schemaPath, JSON.stringify(updatedSchema, null, 2), 'utf8');
    
    return res.json({
      status: 'success',
      message: `成功添加验证规则到 "${schemaName}"`,
      fieldPath,
      ruleType
    });
  } catch (error) {
    console.error(`Error adding rule to schema ${schemaName}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `向Schema "${schemaName}" 添加规则失败`,
      error: error.message
    });
  }
};

/**
 * Delete a rule from schema
 */
exports.deleteSchemaRule = (req, res) => {
  const { schemaName, ruleId } = req.params;
  const { fieldPath } = req.body;
  
  if (!fieldPath) {
    return res.status(400).json({
      status: 'error',
      message: '缺少字段路径参数'
    });
  }
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }
    
    // Read the current schema
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // Back up the current schema
    backupSchema(schemaName, schema);
    
    // Delete the rule
    const updatedSchema = removeFieldRule(schema, fieldPath, ruleId);
    
    // Write the updated schema back to the file
    fs.writeFileSync(schemaPath, JSON.stringify(updatedSchema, null, 2), 'utf8');
    
    return res.json({
      status: 'success',
      message: `成功从 "${schemaName}" 删除验证规则`,
      fieldPath,
      ruleId
    });
  } catch (error) {
    console.error(`Error deleting rule from schema ${schemaName}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `从Schema "${schemaName}" 删除规则失败`,
      error: error.message
    });
  }
};

/**
 * Validate data against schema
 */
exports.validateData = (req, res) => {
  const { schemaName } = req.params;
  const { data } = req.body;
  
  if (!data) {
    return res.status(400).json({
      status: 'error',
      message: '缺少数据参数'
    });
  }
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }
    
    // Read the schema
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // Validate the data
    const validate = ajv.compile(schema);
    const valid = validate(data);
    
    if (valid) {
      return res.json({
        status: 'success',
        valid: true,
        message: '数据验证通过'
      });
    } else {
      return res.json({
        status: 'success',
        valid: false,
        message: '数据验证失败',
        errors: formatValidationErrors(validate.errors)
      });
    }
  } catch (error) {
    console.error(`Error validating data against schema ${schemaName}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `验证数据失败`,
      error: error.message
    });
  }
};

/**
 * Get all validation rules
 */
exports.getAllRules = (req, res) => {
  try {
    const schemaFiles = fs.readdirSync(SCHEMA_DIR)
      .filter(file => file.endsWith('.json') && !file.includes('history'));
    
    const rules = schemaFiles.map(file => {
      const schema = JSON.parse(fs.readFileSync(path.join(SCHEMA_DIR, file), 'utf8'));
      const name = path.basename(file, '.json');
      return {
        name,
        title: schema.title || name,
        rules: extractAllRules(schema)
      };
    });
    
    return res.json({
      status: 'success',
      rules
    });
  } catch (error) {
    console.error('Error getting all rules:', error);
    return res.status(500).json({
      status: 'error',
      message: '获取所有规则失败',
      error: error.message
    });
  }
};

/**
 * Get rule by name
 */
exports.getRuleByName = (req, res) => {
  const { name } = req.params;
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${name}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Rule "${name}" 不存在`
      });
    }
    
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    return res.json({
      status: 'success',
      name,
      schema
    });
  } catch (error) {
    console.error(`Error getting rule ${name}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `获取规则 "${name}" 失败`,
      error: error.message
    });
  }
};

/**
 * Create a new rule
 */
exports.createRule = (req, res) => {
  const { name, schema } = req.body;
  
  if (!name || !schema) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${name}.json`);
    
    if (fs.existsSync(schemaPath)) {
      return res.status(400).json({
        status: 'error',
        message: `Rule "${name}" 已存在`
      });
    }
    
    // Validate the schema
    try {
      ajv.compile(schema);
    } catch (error) {
      return res.status(400).json({
        status: 'error',
        message: '无效的JSON Schema',
        error: error.message
      });
    }
    
    // Write the schema to file
    fs.writeFileSync(schemaPath, JSON.stringify(schema, null, 2), 'utf8');
    
    return res.status(201).json({
      status: 'success',
      message: `成功创建规则 "${name}"`,
      name
    });
  } catch (error) {
    console.error(`Error creating rule ${name}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `创建规则 "${name}" 失败`,
      error: error.message
    });
  }
};

/**
 * Update an existing rule
 */
exports.updateRule = (req, res) => {
  const { name } = req.params;
  const { schema } = req.body;
  
  if (!schema) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${name}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Rule "${name}" 不存在`
      });
    }
    
    // Back up the current schema
    const currentSchema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    backupSchema(name, currentSchema);
    
    // Validate the new schema
    try {
      ajv.compile(schema);
    } catch (error) {
      return res.status(400).json({
        status: 'error',
        message: '无效的JSON Schema',
        error: error.message
      });
    }
    
    // Write the new schema to file
    fs.writeFileSync(schemaPath, JSON.stringify(schema, null, 2), 'utf8');
    
    return res.json({
      status: 'success',
      message: `成功更新规则 "${name}"`,
      name
    });
  } catch (error) {
    console.error(`Error updating rule ${name}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `更新规则 "${name}" 失败`,
      error: error.message
    });
  }
};

/**
 * Delete a rule
 */
exports.deleteRule = (req, res) => {
  const { name } = req.params;
  
  try {
    const schemaPath = path.join(SCHEMA_DIR, `${name}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Rule "${name}" 不存在`
      });
    }
    
    // Back up the schema before deletion
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    backupSchema(name, schema);
    
    // Delete the schema file
    fs.unlinkSync(schemaPath);
    
    return res.json({
      status: 'success',
      message: `成功删除规则 "${name}"`,
      name
    });
  } catch (error) {
    console.error(`Error deleting rule ${name}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `删除规则 "${name}" 失败`,
      error: error.message
    });
  }
};

/**
 * Get schema history
 */
exports.getSchemaHistory = (req, res) => {
  const { name } = req.params;
  
  try {
    const historyDir = path.join(SCHEMA_HISTORY_DIR, name);
    
    if (!fs.existsSync(historyDir)) {
      return res.json({
        status: 'success',
        history: []
      });
    }
    
    const historyFiles = fs.readdirSync(historyDir)
      .filter(file => file.endsWith('.json'))
      .sort((a, b) => {
        // Sort by timestamp in descending order
        const timestampA = parseInt(a.split('_')[1].split('.')[0]);
        const timestampB = parseInt(b.split('_')[1].split('.')[0]);
        return timestampB - timestampA;
      });
    
    const history = historyFiles.map(file => {
      const timestamp = parseInt(file.split('_')[1].split('.')[0]);
      return {
        file,
        timestamp,
        date: new Date(timestamp).toISOString()
      };
    });
    
    return res.json({
      status: 'success',
      history
    });
  } catch (error) {
    console.error(`Error getting schema history for ${name}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `获取Schema "${name}" 历史失败`,
      error: error.message
    });
  }
};

/**
 * Restore schema from history
 */
exports.restoreSchema = (req, res) => {
  const { name } = req.params;
  const { version } = req.body;
  
  if (!version) {
    return res.status(400).json({
      status: 'error',
      message: '缺少版本参数'
    });
  }
  
  try {
    const historyDir = path.join(SCHEMA_HISTORY_DIR, name);
    const historyPath = path.join(historyDir, version);
    
    if (!fs.existsSync(historyPath)) {
      return res.status(404).json({
        status: 'error',
        message: `版本 "${version}" 不存在`
      });
    }
    
    const schema = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
    const schemaPath = path.join(SCHEMA_DIR, `${name}.json`);
    
    // Back up current schema before restore
    if (fs.existsSync(schemaPath)) {
      const currentSchema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
      backupSchema(name, currentSchema);
    }
    
    // Restore the historical version
    fs.writeFileSync(schemaPath, JSON.stringify(schema, null, 2), 'utf8');
    
    return res.json({
      status: 'success',
      message: `成功恢复Schema "${name}" 到版本 "${version}"`
    });
  } catch (error) {
    console.error(`Error restoring schema ${name}:`, error);
    return res.status(500).json({
      status: 'error',
      message: `恢复Schema "${name}" 失败`,
      error: error.message
    });
  }
};

// Helper Functions

/**
 * Convert JSON Schema to UI-friendly format
 */
function convertSchemaToUiFormat(schema, schemaName) {
  const result = {
    title: schema.title || schemaName,
    description: schema.description || '',
    fields: []
  };
  
  if (schema.type === 'object' && schema.properties) {
    Object.keys(schema.properties).forEach(key => {
      result.fields.push(
        processField(key, key, schema.properties[key], schema, [])
      );
    });
  }
  
  return result;
}

/**
 * Process individual fields in schema
 */
function processField(name, path, field, parentSchema, parentPath) {
  const result = {
    name,
    path: [...parentPath, name].join('.'),
    title: field.title || name,
    description: field.description || '',
    type: field.type || 'unknown',
    required: isFieldRequired(name, parentSchema),
    rules: extractRules(field, path)
  };
  
  // Process nested objects
  if (field.type === 'object' && field.properties) {
    result.fields = [];
    Object.keys(field.properties).forEach(key => {
      result.fields.push(
        processField(key, `${path}.${key}`, field.properties[key], field, [...parentPath, name])
      );
    });
  }
  
  // Process array items if they are objects
  if (field.type === 'array' && field.items && field.items.type === 'object') {
    result.items = processField('items', `${path}.items`, field.items, field, [...parentPath, name]);
  }
  
  return result;
}

/**
 * Check if a field is required
 */
function isFieldRequired(fieldName, parentSchema) {
  return parentSchema && 
         parentSchema.required && 
         Array.isArray(parentSchema.required) && 
         parentSchema.required.includes(fieldName);
}

/**
 * Extract validation rules from field definition
 */
function extractRules(field, path) {
  const rules = [];
  
  // Type rule
  if (field.type) {
    rules.push({
      id: `${path}.type`,
      type: 'type',
      value: field.type
    });
  }
  
  // Format rule
  if (field.format) {
    rules.push({
      id: `${path}.format`,
      type: 'format',
      value: field.format
    });
  }
  
  // String rules
  if (field.type === 'string') {
    if (field.minLength !== undefined) {
      rules.push({
        id: `${path}.minLength`,
        type: 'minLength',
        value: field.minLength
      });
    }
    
    if (field.maxLength !== undefined) {
      rules.push({
        id: `${path}.maxLength`,
        type: 'maxLength',
        value: field.maxLength
      });
    }
    
    if (field.pattern) {
      rules.push({
        id: `${path}.pattern`,
        type: 'pattern',
        value: field.pattern
      });
    }
    
    if (field.enum) {
      rules.push({
        id: `${path}.enum`,
        type: 'enum',
        value: field.enum
      });
    }
  }
  
  // Number rules
  if (field.type === 'number' || field.type === 'integer') {
    if (field.minimum !== undefined) {
      rules.push({
        id: `${path}.minimum`,
        type: 'minimum',
        value: field.minimum
      });
    }
    
    if (field.maximum !== undefined) {
      rules.push({
        id: `${path}.maximum`,
        type: 'maximum',
        value: field.maximum
      });
    }
    
    if (field.exclusiveMinimum !== undefined) {
      rules.push({
        id: `${path}.exclusiveMinimum`,
        type: 'exclusiveMinimum',
        value: field.exclusiveMinimum
      });
    }
    
    if (field.exclusiveMaximum !== undefined) {
      rules.push({
        id: `${path}.exclusiveMaximum`,
        type: 'exclusiveMaximum',
        value: field.exclusiveMaximum
      });
    }
    
    if (field.multipleOf !== undefined) {
      rules.push({
        id: `${path}.multipleOf`,
        type: 'multipleOf',
        value: field.multipleOf
      });
    }
  }
  
  // Array rules
  if (field.type === 'array') {
    if (field.minItems !== undefined) {
      rules.push({
        id: `${path}.minItems`,
        type: 'minItems',
        value: field.minItems
      });
    }
    
    if (field.maxItems !== undefined) {
      rules.push({
        id: `${path}.maxItems`,
        type: 'maxItems',
        value: field.maxItems
      });
    }
    
    if (field.uniqueItems !== undefined) {
      rules.push({
        id: `${path}.uniqueItems`,
        type: 'uniqueItems',
        value: field.uniqueItems
      });
    }
  }
  
  return rules;
}

/**
 * Extract all rules from schema for listing
 */
function extractAllRules(schema) {
  const rules = [];
  
  function traverse(obj, path = []) {
    if (!obj || typeof obj !== 'object') return;
    
    // Check for validation keywords
    const keywords = [
      'type', 'format', 'required', 'minLength', 'maxLength', 'pattern', 
      'enum', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum',
      'multipleOf', 'minItems', 'maxItems', 'uniqueItems'
    ];
    
    keywords.forEach(keyword => {
      if (obj[keyword] !== undefined) {
        rules.push({
          path: path.join('.'),
          keyword,
          value: obj[keyword]
        });
      }
    });
    
    // Traverse nested objects
    if (obj.properties) {
      Object.keys(obj.properties).forEach(key => {
        traverse(obj.properties[key], [...path, key]);
      });
    }
    
    // Traverse array items
    if (obj.items) {
      traverse(obj.items, [...path, 'items']);
    }
  }
  
  traverse(schema);
  return rules;
}

/**
 * Update field rules in schema
 */
function updateFieldRules(schema, fieldPath, rules) {
  const pathParts = fieldPath.split('.');
  
  function updateNestedField(obj, parts) {
    if (parts.length === 0) return obj;
    
    const key = parts[0];
    
    if (parts.length === 1) {
      // We've reached the target field, update its rules
      const field = obj[key] || {};
      
      // Reset existing rules
      const fieldsToReset = [
        'type', 'format', 'minLength', 'maxLength', 'pattern', 'enum',
        'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
        'minItems', 'maxItems', 'uniqueItems'
      ];
      
      fieldsToReset.forEach(fieldName => {
        delete field[fieldName];
      });
      
      // Apply new rules
      rules.forEach(rule => {
        field[rule.type] = rule.value;
      });
      
      obj[key] = field;
      return obj;
    }
    
    // Navigate deeper
    if (key === 'items') {
      obj.items = updateNestedField(obj.items || {}, parts.slice(1));
    } else if (obj.properties && obj.properties[key]) {
      obj.properties = obj.properties || {};
      obj.properties[key] = updateNestedField(obj.properties[key] || {}, parts.slice(1));
    } else {
      // Create missing property
      obj.properties = obj.properties || {};
      obj.properties[key] = updateNestedField({}, parts.slice(1));
    }
    
    return obj;
  }
  
  if (pathParts.length === 1) {
    // Top-level field
    schema.properties = schema.properties || {};
    schema.properties[pathParts[0]] = schema.properties[pathParts[0]] || {};
    
    // Reset existing rules
    const field = schema.properties[pathParts[0]];
    const fieldsToReset = [
      'type', 'format', 'minLength', 'maxLength', 'pattern', 'enum',
      'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
      'minItems', 'maxItems', 'uniqueItems'
    ];
    
    fieldsToReset.forEach(fieldName => {
      delete field[fieldName];
    });
    
    // Apply new rules
    rules.forEach(rule => {
      field[rule.type] = rule.value;
    });
  } else {
    // Nested field
    updateNestedField(schema, pathParts);
  }
  
  return schema;
}

/**
 * Add a single rule to a field
 */
function addFieldRule(schema, fieldPath, ruleType, ruleValue) {
  const pathParts = fieldPath.split('.');
  
  function addRuleToNestedField(obj, parts) {
    if (parts.length === 0) return obj;
    
    const key = parts[0];
    
    if (parts.length === 1) {
      // We've reached the target field, add the rule
      const field = obj[key] || {};
      field[ruleType] = ruleValue;
      obj[key] = field;
      return obj;
    }
    
    // Navigate deeper
    if (key === 'items') {
      obj.items = addRuleToNestedField(obj.items || {}, parts.slice(1));
    } else if (obj.properties) {
      obj.properties = obj.properties || {};
      obj.properties[key] = addRuleToNestedField(obj.properties[key] || {}, parts.slice(1));
    } else {
      // Create missing property
      obj.properties = obj.properties || {};
      obj.properties[key] = addRuleToNestedField({}, parts.slice(1));
    }
    
    return obj;
  }
  
  if (pathParts.length === 1) {
    // Top-level field
    schema.properties = schema.properties || {};
    schema.properties[pathParts[0]] = schema.properties[pathParts[0]] || {};
    schema.properties[pathParts[0]][ruleType] = ruleValue;
  } else {
    // Nested field
    addRuleToNestedField(schema, pathParts);
  }
  
  return schema;
}

/**
 * Remove a rule from a field
 */
function removeFieldRule(schema, fieldPath, ruleId) {
  const pathParts = fieldPath.split('.');
  
  function removeRuleFromNestedField(obj, parts) {
    if (parts.length === 0) return obj;
    
    const key = parts[0];
    
    if (parts.length === 1) {
      // We've reached the target field, remove the rule
      const field = obj[key] || {};
      delete field[ruleId];
      obj[key] = field;
      return obj;
    }
    
    // Navigate deeper
    if (key === 'items' && obj.items) {
      obj.items = removeRuleFromNestedField(obj.items, parts.slice(1));
    } else if (obj.properties && obj.properties[key]) {
      obj.properties[key] = removeRuleFromNestedField(obj.properties[key], parts.slice(1));
    }
    
    return obj;
  }
  
  if (pathParts.length === 1) {
    // Top-level field
    if (schema.properties && schema.properties[pathParts[0]]) {
      delete schema.properties[pathParts[0]][ruleId];
    }
  } else {
    // Nested field
    removeRuleFromNestedField(schema, pathParts);
  }
  
  return schema;
}

/**
 * Back up schema before modification
 */
function backupSchema(schemaName, schema) {
  const timestamp = Date.now();
  const historyDir = path.join(SCHEMA_HISTORY_DIR, schemaName);
  
  // Create history directory if it doesn't exist
  if (!fs.existsSync(historyDir)) {
    fs.mkdirSync(historyDir, { recursive: true });
  }
  
  const backupPath = path.join(historyDir, `${schemaName}_${timestamp}.json`);
  fs.writeFileSync(backupPath, JSON.stringify(schema, null, 2), 'utf8');
}

/**
 * Format validation errors for better readability
 */
function formatValidationErrors(errors) {
  if (!errors || !Array.isArray(errors)) return [];
  
  return errors.map(err => {
    const path = err.instancePath.replace(/^\//, '') || '';
    
    let message = `属性${path}验证失败`;
    
    switch (err.keyword) {
      case 'type':
        message = `字段${path}类型错误, 应为: ${err.params.type}`;
        break;
      case 'format':
        message = `字段${path}格式错误, 应为: ${err.params.format}`;
        break;
      case 'required':
        message = `缺少必填字段: ${err.params.missingProperty}`;
        break;
      case 'minimum':
        message = `字段${path}不能小于 ${err.params.limit}`;
        break;
      case 'maximum':
        message = `字段${path}不能大于 ${err.params.limit}`;
        break;
      case 'minLength':
        message = `字段${path}长度不能小于 ${err.params.limit} 个字符`;
        break;
      case 'maxLength':
        message = `字段${path}长度不能大于 ${err.params.limit} 个字符`;
        break;
      case 'pattern':
        message = `字段${path}格式不匹配`;
        break;
      default:
        message = err.message || message;
    }
    
    return {
      path,
      message,
      keyword: err.keyword,
      params: err.params
    };
  });
}