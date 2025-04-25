#!/usr/bin/env node
/**
 * Schema Synchronization Script (Server Version)
 * 
 * This script synchronizes JSON Schema files from the server directory to the client.
 * It ensures that the same validation rules are applied on both server and client.
 * 
 * This version is designed to work when the server and client are in separate repositories.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
// 优先使用相对路径，支持在不同环境中运行
const serverSchemaDir = path.resolve(__dirname, '../../data/schema');

// 尝试多种可能的客户端路径
const possibleClientPaths = [
  // 同级目录的客户端项目(适用于两个repo在同一父目录)
  path.resolve(__dirname, '../../../math-project-client/src/schemas'),
  // 使用环境变量指定的客户端路径(CI环境)
  process.env.CLIENT_SCHEMA_PATH ? path.resolve(process.env.CLIENT_SCHEMA_PATH) : null,
  // 标准相对路径(用于单体仓库)
  path.resolve(__dirname, '../../../scripts/schema-sync/output')
].filter(Boolean); // 过滤掉null值

// 寻找可用的客户端schema目录
let clientSchemaDir = null;

for (const testPath of possibleClientPaths) {
  // 检查目录是否存在或可以创建
  try {
    if (fs.existsSync(testPath)) {
      clientSchemaDir = testPath;
      console.log(`找到客户端schema目录: ${clientSchemaDir}`);
      break;
    } else {
      // 尝试创建目录
      fs.mkdirSync(testPath, { recursive: true });
      clientSchemaDir = testPath;
      console.log(`创建并使用客户端schema目录: ${clientSchemaDir}`);
      break;
    }
  } catch (err) {
    console.log(`无法使用路径: ${testPath}, 错误: ${err.message}`);
  }
}

// 如果找不到客户端路径，使用输出目录
if (!clientSchemaDir) {
  // 创建输出目录以保存schema，便于后续手动复制
  const outputDir = path.resolve(__dirname, 'output');
  fs.mkdirSync(outputDir, { recursive: true });
  clientSchemaDir = outputDir;
  console.log(`无法找到客户端目录，将schema输出到: ${outputDir}`);
  console.log('注意: 您需要手动将schema文件复制到客户端项目中');
}

const schemaExtension = '.json';

// 确保客户端schema目录存在
if (!fs.existsSync(clientSchemaDir)) {
  fs.mkdirSync(clientSchemaDir, { recursive: true });
  console.log(`创建客户端schema目录: ${clientSchemaDir}`);
}

// 获取服务端schema文件列表
const serverSchemaFiles = fs.readdirSync(serverSchemaDir)
  .filter(file => file.endsWith(schemaExtension) && !file.startsWith('.'));

console.log(`找到 ${serverSchemaFiles.length} 个schema文件在服务端目录中.`);

// 添加版本标记
const schemaMetadata = {
  syncTimestamp: new Date().toISOString(),
  serverVersion: require('../../package.json').version || '1.0.0',
  schemas: []
};

// 跟踪变更
let addedCount = 0;
let updatedCount = 0;
let unchangedCount = 0;

// 复制每个schema文件到客户端目录
serverSchemaFiles.forEach(filename => {
  const serverFilePath = path.join(serverSchemaDir, filename);
  const clientFilePath = path.join(clientSchemaDir, filename);
  
  const serverSchema = JSON.parse(fs.readFileSync(serverFilePath, 'utf8'));
  
  // 添加同步元数据
  serverSchema._syncMetadata = {
    syncedAt: schemaMetadata.syncTimestamp,
    sourceRepo: 'math-project-server',
    schemaVersion: serverSchema.version || '1.0.0'
  };
  
  // 添加UI扩展如果它们不存在
  enhanceSchemaWithUIExtensions(serverSchema);
  
  // 检查客户端文件是否存在
  const clientFileExists = fs.existsSync(clientFilePath);
  
  schemaMetadata.schemas.push({
    name: filename.replace(schemaExtension, ''),
    version: serverSchema.version || '1.0.0',
    lastSync: schemaMetadata.syncTimestamp
  });
  
  if (clientFileExists) {
    // 比较内容以确定是否需要更新
    const clientSchema = JSON.parse(fs.readFileSync(clientFilePath, 'utf8'));
    
    // 保留客户端中已有的UI扩展
    preserveUIExtensions(serverSchema, clientSchema);
    
    // 比较schema(stringifying用于深度比较)
    if (JSON.stringify(clientSchema) !== JSON.stringify(serverSchema)) {
      // 写入更新后的schema到客户端
      fs.writeFileSync(clientFilePath, JSON.stringify(serverSchema, null, 2));
      console.log(`更新schema: ${filename}`);
      updatedCount++;
    } else {
      console.log(`Schema无变化: ${filename}`);
      unchangedCount++;
    }
  } else {
    // 写入新schema到客户端
    fs.writeFileSync(clientFilePath, JSON.stringify(serverSchema, null, 2));
    console.log(`添加新schema: ${filename}`);
    addedCount++;
  }
});

// 写入同步元数据文件
fs.writeFileSync(path.join(clientSchemaDir, 'schema-sync-metadata.json'), 
  JSON.stringify(schemaMetadata, null, 2));

console.log('\nSchema同步完成!');
console.log(`新增: ${addedCount}, 更新: ${updatedCount}, 无变化: ${unchangedCount}`);

// 生成索引文件以便于导入
generateSchemaIndex();

// 添加README文件以说明这个目录的用途
generateReadme();

/**
 * 如果schema属性中不存在UI扩展，则添加UI扩展
 * 
 * @param {Object} schema - 要增强的Schema对象
 */
function enhanceSchemaWithUIExtensions(schema) {
  if (!schema.properties) return;
  
  Object.entries(schema.properties).forEach(([name, property]) => {
    // Initialize UI property if it doesn't exist
    if (!property.ui) {
      property.ui = {};
    }
    
    // Set appropriate UI widget based on property type
    if (property.type === 'string') {
      // For text fields with length > 100, default to multiline
      if (property.maxLength && property.maxLength > 100 && !property.ui.widget) {
        property.ui.multiline = true;
      }
      
      // For enum fields, default to select unless specified
      if (property.enum && !property.ui.presentation) {
        property.ui.presentation = 'select';
      }
    }
    
    // For boolean fields, default to checkbox
    if (property.type === 'boolean' && !property.ui.presentation) {
      property.ui.presentation = 'checkbox';
    }
    
    // For number fields with min/max, consider slider
    if ((property.type === 'number' || property.type === 'integer') && 
        property.minimum !== undefined && 
        property.maximum !== undefined && 
        !property.ui.presentation) {
      // Only suggest slider if the range is reasonable
      if (property.maximum - property.minimum <= 100) {
        property.ui.presentation = 'slider';
      }
    }
    
    // Handle nested objects
    if (property.type === 'object' && property.properties) {
      enhanceSchemaWithUIExtensions(property);
    }
    
    // Handle array items
    if (property.type === 'array' && property.items && 
        property.items.type === 'object' && property.items.properties) {
      enhanceSchemaWithUIExtensions(property.items);
    }
  });
}

/**
 * 保留客户端schema中已有的UI扩展
 * 
 * @param {Object} serverSchema - 服务端schema
 * @param {Object} clientSchema - 客户端现有schema
 */
function preserveUIExtensions(serverSchema, clientSchema) {
  if (!serverSchema.properties || !clientSchema.properties) return;
  
  Object.keys(serverSchema.properties).forEach(name => {
    const serverProperty = serverSchema.properties[name];
    const clientProperty = clientSchema.properties[name];
    
    // If property exists in both and client has UI extensions
    if (clientProperty && clientProperty.ui) {
      // Initialize UI property if it doesn't exist in server schema
      if (!serverProperty.ui) {
        serverProperty.ui = {};
      }
      
      // Copy UI extensions from client to server
      Object.assign(serverProperty.ui, clientProperty.ui);
    }
    
    // Handle nested objects
    if (serverProperty.type === 'object' && serverProperty.properties &&
        clientProperty && clientProperty.type === 'object' && clientProperty.properties) {
      preserveUIExtensions(serverProperty, clientProperty);
    }
    
    // Handle array items
    if (serverProperty.type === 'array' && serverProperty.items && 
        serverProperty.items.type === 'object' && serverProperty.items.properties &&
        clientProperty && clientProperty.type === 'array' && clientProperty.items &&
        clientProperty.items.type === 'object' && clientProperty.items.properties) {
      preserveUIExtensions(serverProperty.items, clientProperty.items);
    }
  });
}

/**
 * 生成便于导入的索引文件
 */
function generateSchemaIndex() {
  const schemaFiles = fs.readdirSync(clientSchemaDir)
    .filter(file => file.endsWith(schemaExtension) && !file.startsWith('.') && file !== 'schema-sync-metadata.json');
  
  let indexContent = `/**
 * Schema Index
 * 
 * This file provides centralized imports for all JSON Schema definitions.
 * Generated automatically by the schema-sync script on ${new Date().toISOString()}.
 * Source: math-project-server
 */\n\n`;
  
  // 添加导入
  schemaFiles.forEach(file => {
    const schemaName = file.replace(schemaExtension, '');
    indexContent += `import ${schemaName} from './${file}';\n`;
  });
  
  indexContent += '\n// Export individual schemas\n';
  
  // 添加单独导出
  schemaFiles.forEach(file => {
    const schemaName = file.replace(schemaExtension, '');
    indexContent += `export { ${schemaName} };\n`;
  });
  
  // 添加默认导出
  indexContent += '\n// Export all schemas as default\n';
  indexContent += 'export default {\n';
  schemaFiles.forEach(file => {
    const schemaName = file.replace(schemaExtension, '');
    indexContent += `  ${schemaName},\n`;
  });
  indexContent += '};\n';
  
  // 写入索引文件
  fs.writeFileSync(path.join(clientSchemaDir, 'index.js'), indexContent);
  console.log('生成schema索引文件');
}

/**
 * 生成README文件说明目录用途
 */
function generateReadme() {
  const readmeContent = `# Schema文件目录

此目录包含从math-project-server同步的JSON Schema定义文件。
这些Schema用于客户端表单生成和数据验证。

## 文件

- \`*.json\` - 各种Schema定义
- \`schema-sync-metadata.json\` - 同步元数据，包含时间戳和版本信息
- \`index.js\` - 自动生成的导入/导出文件，便于在代码中使用Schema

## 注意事项

- **请勿直接修改**.json文件 - 这些文件由服务端同步生成
- 客户端UI扩展将在同步过程中保留
- 如需更改基础Schema定义，请修改服务端项目中的对应文件

## 最后同步时间

${new Date().toISOString()}

`;

  fs.writeFileSync(path.join(clientSchemaDir, 'README.md'), readmeContent);
  console.log('生成Schema目录说明文件');
}