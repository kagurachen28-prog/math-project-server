/**
 * Schema Editor Controller
 * 
 * 处理Schema验证规则编辑相关的业务逻辑
 */

const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });

// Schema文件存储路径
const SCHEMAS_DIR = path.join(__dirname, '../../../src/data/schema/current');

// 获取所有可用的Schema列表
exports.getAllSchemas = async (req, res) => {
  try {
    // 读取schema目录中的所有文件
    const files = fs.readdirSync(SCHEMAS_DIR);
    const schemas = [];

    // 过滤出JSON文件并提取基础信息
    for (const file of files) {
      if (file.endsWith('.json')) {
        const schemaName = file.replace('.json', '');
        try {
          const schemaContent = JSON.parse(
            fs.readFileSync(path.join(SCHEMAS_DIR, file), 'utf8')
          );

          schemas.push({
            name: schemaName,
            title: schemaContent.title || schemaName,
            description: schemaContent.description || '',
            lastModified: fs.statSync(path.join(SCHEMAS_DIR, file)).mtime
          });
        } catch (error) {
          console.error(`读取Schema文件 ${file} 失败:`, error);
        }
      }
    }

    res.json({
      status: 'success',
      schemas: schemas
    });
  } catch (error) {
    console.error('获取Schema列表失败:', error);
    res.status(500).json({
      status: 'error',
      message: '获取Schema列表失败'
    });
  }
};

// 获取单个Schema的详细信息
exports.getSchemaDetails = async (req, res) => {
  const { schemaName } = req.params;

  if (!schemaName) {
    return res.status(400).json({
      status: 'error',
      message: '未提供Schema名称'
    });
  }

  try {
    // 读取Schema文件
    const schemaPath = path.join(SCHEMAS_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }

    const schemaContent = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // 处理Schema字段，生成UI友好的结构
    const uiSchema = createUISchema(schemaContent);

    res.json({
      status: 'success',
      title: schemaContent.title || schemaName,
      description: schemaContent.description || '',
      version: schemaContent.version || '1.0',
      originalSchema: schemaContent,
      uiSchema: uiSchema
    });
  } catch (error) {
    console.error(`获取Schema "${schemaName}" 详情失败:`, error);
    res.status(500).json({
      status: 'error',
      message: `获取Schema详情失败: ${error.message}`
    });
  }
};

// 添加新的验证规则
exports.addSchemaRule = async (req, res) => {
  const { schemaName } = req.params;
  const { fieldPath, ruleType, ruleValue } = req.body;

  if (!schemaName || !fieldPath || !ruleType) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }

  try {
    // 读取Schema文件
    const schemaPath = path.join(SCHEMAS_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }

    const schemaContent = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // 使用字段路径找到需要修改的字段
    const pathParts = fieldPath.split('.');
    let currentObject = schemaContent;
    
    // 遍历路径，找到目标字段
    for (let i = 0; i < pathParts.length; i++) {
      const part = pathParts[i];
      
      if (part === 'properties' || part === 'items') {
        if (!currentObject[part]) {
          currentObject[part] = {};
        }
        currentObject = currentObject[part];
      } else if (currentObject.properties && currentObject.properties[part]) {
        currentObject = currentObject.properties[part];
      } else if (currentObject.items) {
        currentObject = currentObject.items;
      } else {
        return res.status(404).json({
          status: 'error',
          message: `字段路径 "${fieldPath}" 未找到`
        });
      }
    }
    
    // 添加验证规则
    currentObject[ruleType] = ruleValue;
    
    // 保存修改后的Schema
    fs.writeFileSync(schemaPath, JSON.stringify(schemaContent, null, 2), 'utf8');

    res.json({
      status: 'success',
      message: '添加规则成功'
    });
  } catch (error) {
    console.error(`添加Schema规则失败:`, error);
    res.status(500).json({
      status: 'error',
      message: `添加规则失败: ${error.message}`
    });
  }
};

// 删除验证规则
exports.deleteSchemaRule = async (req, res) => {
  const { schemaName, ruleId } = req.params;
  const { fieldPath } = req.body;

  if (!schemaName || !ruleId || !fieldPath) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }

  try {
    // 读取Schema文件
    const schemaPath = path.join(SCHEMAS_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }

    const schemaContent = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // 使用字段路径找到需要修改的字段
    const pathParts = fieldPath.split('.');
    let currentObject = schemaContent;
    
    // 遍历路径，找到目标字段
    for (let i = 0; i < pathParts.length; i++) {
      const part = pathParts[i];
      
      if (part === 'properties' || part === 'items') {
        currentObject = currentObject[part];
      } else if (currentObject.properties && currentObject.properties[part]) {
        currentObject = currentObject.properties[part];
      } else if (currentObject.items) {
        currentObject = currentObject.items;
      } else {
        return res.status(404).json({
          status: 'error',
          message: `字段路径 "${fieldPath}" 未找到`
        });
      }
    }
    
    // 删除验证规则
    if (currentObject[ruleId] !== undefined) {
      delete currentObject[ruleId];
      
      // 保存修改后的Schema
      fs.writeFileSync(schemaPath, JSON.stringify(schemaContent, null, 2), 'utf8');

      res.json({
        status: 'success',
        message: '删除规则成功'
      });
    } else {
      res.status(404).json({
        status: 'error',
        message: `规则 "${ruleId}" 未找到`
      });
    }
  } catch (error) {
    console.error(`删除Schema规则失败:`, error);
    res.status(500).json({
      status: 'error',
      message: `删除规则失败: ${error.message}`
    });
  }
};

// 更新Schema的验证规则
exports.updateSchemaRules = async (req, res) => {
  const { schemaName } = req.params;
  const { rules } = req.body;

  if (!schemaName || !rules) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }

  try {
    // 读取Schema文件
    const schemaPath = path.join(SCHEMAS_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }

    const schemaContent = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // 遍历规则集合，应用更新
    for (const rule of rules) {
      const { fieldPath, ruleType, ruleValue } = rule;
      
      if (!fieldPath || !ruleType) {
        continue;
      }
      
      // 使用字段路径找到需要修改的字段
      const pathParts = fieldPath.split('.');
      let currentObject = schemaContent;
      
      // 遍历路径，找到目标字段
      let pathValid = true;
      for (let i = 0; i < pathParts.length; i++) {
        const part = pathParts[i];
        
        if (part === 'properties' || part === 'items') {
          if (!currentObject[part]) {
            pathValid = false;
            break;
          }
          currentObject = currentObject[part];
        } else if (currentObject.properties && currentObject.properties[part]) {
          currentObject = currentObject.properties[part];
        } else if (currentObject.items) {
          currentObject = currentObject.items;
        } else {
          pathValid = false;
          break;
        }
      }
      
      if (pathValid) {
        // 更新规则值
        if (ruleValue === null) {
          // 如果规则值为null，则删除规则
          delete currentObject[ruleType];
        } else {
          currentObject[ruleType] = ruleValue;
        }
      }
    }
    
    // 保存修改后的Schema
    fs.writeFileSync(schemaPath, JSON.stringify(schemaContent, null, 2), 'utf8');

    res.json({
      status: 'success',
      message: '更新规则成功'
    });
  } catch (error) {
    console.error(`更新Schema规则失败:`, error);
    res.status(500).json({
      status: 'error',
      message: `更新规则失败: ${error.message}`
    });
  }
};

// 获取可用的规则类型
exports.getRuleTypes = async (req, res) => {
  try {
    // 定义各种规则类型
    const ruleTypes = {
      type: {
        label: '类型规则',
        options: [
          { label: '数据类型', value: 'type', inputType: 'select', options: [
            { label: '字符串', value: 'string' },
            { label: '数字', value: 'number' },
            { label: '整数', value: 'integer' },
            { label: '布尔值', value: 'boolean' },
            { label: '数组', value: 'array' },
            { label: '对象', value: 'object' },
            { label: '空值', value: 'null' }
          ]},
          { label: '必填字段', value: 'required', inputType: 'boolean' }
        ]
      },
      format: {
        label: '格式规则',
        options: [
          { label: '格式', value: 'format', inputType: 'select', options: [
            { label: '电子邮件', value: 'email' },
            { label: '日期', value: 'date' },
            { label: '日期时间', value: 'date-time' },
            { label: '时间', value: 'time' },
            { label: 'URI', value: 'uri' },
            { label: 'URL', value: 'url' },
            { label: 'UUID', value: 'uuid' },
            { label: '正则表达式', value: 'regex' },
            { label: 'IP地址', value: 'ipv4' },
            { label: 'IPv6地址', value: 'ipv6' }
          ]}
        ]
      },
      string: {
        label: '字符串规则',
        options: [
          { label: '最小长度', value: 'minLength', inputType: 'number' },
          { label: '最大长度', value: 'maxLength', inputType: 'number' },
          { label: '正则匹配', value: 'pattern', inputType: 'text' },
          { label: '枚举值', value: 'enum', inputType: 'array' }
        ]
      },
      number: {
        label: '数字规则',
        options: [
          { label: '最小值', value: 'minimum', inputType: 'number' },
          { label: '最大值', value: 'maximum', inputType: 'number' },
          { label: '最小值(不包含)', value: 'exclusiveMinimum', inputType: 'number' },
          { label: '最大值(不包含)', value: 'exclusiveMaximum', inputType: 'number' },
          { label: '倍数', value: 'multipleOf', inputType: 'number' },
          { label: '枚举值', value: 'enum', inputType: 'array' }
        ]
      },
      array: {
        label: '数组规则',
        options: [
          { label: '最小长度', value: 'minItems', inputType: 'number' },
          { label: '最大长度', value: 'maxItems', inputType: 'number' },
          { label: '唯一项', value: 'uniqueItems', inputType: 'boolean' }
        ]
      },
      object: {
        label: '对象规则',
        options: [
          { label: '最少属性', value: 'minProperties', inputType: 'number' },
          { label: '最多属性', value: 'maxProperties', inputType: 'number' },
          { label: '禁止额外属性', value: 'additionalProperties', inputType: 'boolean' }
        ]
      }
    };

    res.json({
      status: 'success',
      ruleTypes: ruleTypes
    });
  } catch (error) {
    console.error('获取规则类型失败:', error);
    res.status(500).json({
      status: 'error',
      message: '获取规则类型失败'
    });
  }
};

// 验证数据是否符合Schema
exports.validateData = async (req, res) => {
  const { schemaName } = req.params;
  const { data } = req.body;

  if (!schemaName || !data) {
    return res.status(400).json({
      status: 'error',
      message: '缺少必要参数'
    });
  }

  try {
    // 读取Schema文件
    const schemaPath = path.join(SCHEMAS_DIR, `${schemaName}.json`);
    
    if (!fs.existsSync(schemaPath)) {
      return res.status(404).json({
        status: 'error',
        message: `Schema "${schemaName}" 不存在`
      });
    }

    const schemaContent = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    
    // 使用Ajv验证数据
    const validate = ajv.compile(schemaContent);
    const valid = validate(data);
    
    if (valid) {
      res.json({
        status: 'success',
        valid: true
      });
    } else {
      // 处理验证错误
      const errors = validate.errors.map(error => {
        return {
          path: error.instancePath,
          keyword: error.keyword,
          message: error.message,
          params: error.params
        };
      });
      
      res.json({
        status: 'success',
        valid: false,
        errors: errors
      });
    }
  } catch (error) {
    console.error(`验证数据失败:`, error);
    res.status(500).json({
      status: 'error',
      message: `验证数据失败: ${error.message}`
    });
  }
};

// 辅助函数：创建UI友好的Schema结构
function createUISchema(schema, parentPath = '', required = []) {
  let fields = [];
  
  // 处理对象类型
  if (schema.type === 'object' && schema.properties) {
    const properties = schema.properties;
    const requiredFields = schema.required || [];
    
    for (const propName in properties) {
      const property = properties[propName];
      const fieldPath = parentPath ? `${parentPath}.properties.${propName}` : `properties.${propName}`;
      const isRequired = requiredFields.includes(propName);
      
      // 构建字段对象
      const field = {
        name: propName,
        title: property.title || propName,
        description: property.description || '',
        type: property.type,
        format: property.format,
        path: fieldPath,
        required: isRequired,
        rules: extractRules(property)
      };
      
      // 处理嵌套对象或数组
      if (property.type === 'object' && property.properties) {
        field.fields = createUISchema(property, fieldPath, property.required || []).fields;
      } else if (property.type === 'array' && property.items) {
        const itemsPath = `${fieldPath}.items`;
        if (property.items.type === 'object' && property.items.properties) {
          field.fields = createUISchema(property.items, itemsPath, property.items.required || []).fields;
        } else {
          field.items = {
            type: property.items.type,
            format: property.items.format,
            path: itemsPath,
            rules: extractRules(property.items)
          };
        }
      }
      
      fields.push(field);
    }
  } 
  // 处理数组类型
  else if (schema.type === 'array' && schema.items) {
    const itemsPath = parentPath ? `${parentPath}.items` : 'items';
    
    if (schema.items.type === 'object' && schema.items.properties) {
      fields = createUISchema(schema.items, itemsPath, schema.items.required || []).fields;
    } else {
      const field = {
        name: 'items',
        title: schema.items.title || 'Items',
        description: schema.items.description || '',
        type: schema.items.type,
        format: schema.items.format,
        path: itemsPath,
        rules: extractRules(schema.items)
      };
      
      fields.push(field);
    }
  }
  
  return {
    type: schema.type,
    title: schema.title,
    description: schema.description,
    fields: fields
  };
}

// 辅助函数：提取字段的验证规则
function extractRules(schema) {
  if (!schema) return [];
  
  const rules = [];
  const ruleKeywords = [
    'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum',
    'minLength', 'maxLength', 'pattern',
    'format',
    'minItems', 'maxItems', 'uniqueItems',
    'minProperties', 'maxProperties',
    'multipleOf', 'enum', 'const',
    'not', 'allOf', 'anyOf', 'oneOf'
  ];
  
  for (const keyword of ruleKeywords) {
    if (schema[keyword] !== undefined) {
      rules.push({
        type: keyword,
        value: schema[keyword],
        id: `${keyword}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      });
    }
  }
  
  // 添加required规则
  if (schema.required === true) {
    rules.push({
      type: 'required',
      value: true,
      id: `required_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
    });
  }
  
  return rules;
}