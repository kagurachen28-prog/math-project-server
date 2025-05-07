/**
 * Schema 文件结构迁移脚本
 * 
 * 此脚本将重组 schema 文件结构，遵循更清晰的目录结构和命名约定：
 * - /src/data/schema/current/ - 当前 schema 文件
 *   - /base/ - 基础数据类型 schema
 *   - /composite/ - 组合数据类型 schema
 *   - /request_response/ - 请求响应 schema
 * - /src/data/schema/versions/ - 历史版本 schema
 * - /src/data/schema/migrations/ - 迁移脚本
 * - /src/data/schema/archive/ - 废弃的 schema
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 目录定义
const BASE_DIR = path.join(__dirname, '../src/data/schema');
const CURRENT_DIR = path.join(BASE_DIR, 'current');
const BASE_SCHEMA_DIR = path.join(CURRENT_DIR, 'base');
const COMPOSITE_SCHEMA_DIR = path.join(CURRENT_DIR, 'composite');
const REQUEST_RESPONSE_DIR = path.join(CURRENT_DIR, 'request_response');
const VERSIONS_DIR = path.join(BASE_DIR, 'versions');
const MIGRATIONS_DIR = path.join(BASE_DIR, 'migrations');
const ARCHIVE_DIR = path.join(BASE_DIR, 'archive');

// 确保所有目录存在
function ensureDirectories() {
  const dirs = [
    CURRENT_DIR, 
    BASE_SCHEMA_DIR, 
    COMPOSITE_SCHEMA_DIR, 
    REQUEST_RESPONSE_DIR,
    path.join(REQUEST_RESPONSE_DIR, 'auth'),
    path.join(REQUEST_RESPONSE_DIR, 'exams'),
    path.join(REQUEST_RESPONSE_DIR, 'problems'),
    path.join(REQUEST_RESPONSE_DIR, 'competitions'),
    VERSIONS_DIR,
    MIGRATIONS_DIR,
    ARCHIVE_DIR
  ];
  
  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`创建目录: ${dir}`);
    }
  });
}

// Schema 文件映射 - 定义旧路径到新路径的映射
const schemaMapping = [
  // 基础 Schema
  {
    oldPath: path.join(BASE_DIR, 'user_schema.json'),
    newPath: path.join(BASE_SCHEMA_DIR, 'user.schema.json'),
    category: 'base'
  },
  {
    oldPath: path.join(BASE_DIR, 'problems_schema.json'),
    newPath: path.join(BASE_SCHEMA_DIR, 'problem.schema.json'),
    category: 'base'
  },
  
  // 组合 Schema
  {
    oldPath: path.join(BASE_DIR, 'exam_result_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'exam-result.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'exam_problems_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'exam-problems.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'exam_official_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'exam-official.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'exam_mock_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'exam-mock.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'exam_ai_generated_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'exam-ai-generated.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'competition_details_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'competition-details.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'competition_rule_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'competition-rule.schema.json'),
    category: 'composite'
  },
  {
    oldPath: path.join(BASE_DIR, 'competition_tables_schema.json'),
    newPath: path.join(COMPOSITE_SCHEMA_DIR, 'competition-tables.schema.json'),
    category: 'composite'
  }
];

// 创建新的 Schema 版本跟踪文件
async function createNewVersionsFile() {
  const oldVersionsPath = path.join(BASE_DIR, '.schema_versions.json');
  const newVersionsPath = path.join(BASE_DIR, 'schema-versions.json');
  
  if (fs.existsSync(oldVersionsPath)) {
    const oldVersions = JSON.parse(fs.readFileSync(oldVersionsPath, 'utf8'));
    const newVersions = {};
    
    // 转换旧的版本结构到新的结构
    for (const [schemaName, hash] of Object.entries(oldVersions)) {
      // 从 snake_case 转换为 kebab-case
      const newName = schemaName.replace(/_/g, '-');
      newVersions[newName] = {
        hash,
        lastUpdated: new Date().toISOString(),
        category: getCategoryForSchema(schemaName)
      };
    }
    
    fs.writeFileSync(newVersionsPath, JSON.stringify(newVersions, null, 2), 'utf8');
    console.log(`创建新的版本跟踪文件: ${newVersionsPath}`);
    
    // 备份旧的版本文件，但不删除它（为了兼容性）
    fs.copyFileSync(oldVersionsPath, path.join(ARCHIVE_DIR, '.schema_versions.backup.json'));
    console.log(`备份旧的版本跟踪文件到: ${path.join(ARCHIVE_DIR, '.schema_versions.backup.json')}`);
  } else {
    console.warn(`警告: 找不到旧的版本跟踪文件 ${oldVersionsPath}`);
    // 创建一个新的空版本文件
    fs.writeFileSync(newVersionsPath, JSON.stringify({}, null, 2), 'utf8');
  }
}

// 获取 schema 的分类
function getCategoryForSchema(schemaName) {
  if (schemaName.includes('user')) return 'base';
  if (schemaName.includes('problem')) return 'base';
  return 'composite';
}

// 计算文件的 hash 值
function calculateFileHash(filePath) {
  try {
    const content = fs.readFileSync(filePath);
    return crypto.createHash('md5').update(content).digest('hex').substring(0, 8);
  } catch (error) {
    console.error(`计算文件哈希时出错 (${filePath}): ${error.message}`);
    return null;
  }
}

// 迁移 schema 文件
async function migrateSchemaFiles() {
  // 首先确保所有目录存在
  ensureDirectories();
  
  // 处理每个定义的映射
  for (const mapping of schemaMapping) {
    if (fs.existsSync(mapping.oldPath)) {
      // 读取旧 schema 文件
      let schema = JSON.parse(fs.readFileSync(mapping.oldPath, 'utf8'));
      
      // 标准化 schema 结构（确保有统一的结构）
      if (!schema.version) {
        schema.version = "1.0.0";  // 默认版本
      }
      
      // 写入新文件
      fs.writeFileSync(mapping.newPath, JSON.stringify(schema, null, 2), 'utf8');
      console.log(`迁移 schema: ${mapping.oldPath} -> ${mapping.newPath}`);
    } else {
      console.warn(`警告: 找不到源文件 ${mapping.oldPath}`);
    }
  }
  
  // 迁移版本目录中的文件
  const versionSrcDir = path.join(BASE_DIR, 'versions');
  if (fs.existsSync(versionSrcDir)) {
    const schemaTypes = fs.readdirSync(versionSrcDir);
    
    for (const schemaType of schemaTypes) {
      const srcVersionDir = path.join(versionSrcDir, schemaType);
      if (fs.statSync(srcVersionDir).isDirectory()) {
        // 转换 schema 类型名称
        const newSchemaType = schemaType.replace(/_/g, '-').replace('_schema', '');
        const destVersionDir = path.join(VERSIONS_DIR, newSchemaType);
        
        // 创建目标目录
        if (!fs.existsSync(destVersionDir)) {
          fs.mkdirSync(destVersionDir, { recursive: true });
        }
        
        // 复制版本文件
        const versionFiles = fs.readdirSync(srcVersionDir);
        for (const versionFile of versionFiles) {
          if (versionFile.endsWith('.json')) {
            const srcPath = path.join(srcVersionDir, versionFile);
            const destPath = path.join(destVersionDir, versionFile);
            
            fs.copyFileSync(srcPath, destPath);
            console.log(`复制版本文件: ${srcPath} -> ${destPath}`);
          }
        }
      }
    }
  }
  
  // 处理完毕
  console.log('Schema 文件迁移完成');
}

// 创建 schema 索引文件
async function createSchemaIndex() {
  // 基础 schema 索引
  createCategoryIndex(BASE_SCHEMA_DIR, 'base-schemas');
  
  // 组合 schema 索引
  createCategoryIndex(COMPOSITE_SCHEMA_DIR, 'composite-schemas');
  
  // 请求/响应 schema 索引
  createCategoryIndex(REQUEST_RESPONSE_DIR, 'request-response-schemas');
  
  // 主索引文件
  createMainIndex();
  
  console.log('Schema 索引文件创建完成');
}

// 为指定目录创建 schema 索引
function createCategoryIndex(directory, indexName) {
  if (!fs.existsSync(directory)) {
    console.warn(`警告: 目录不存在 ${directory}`);
    return;
  }
  
  const schemas = fs.readdirSync(directory)
    .filter(file => file.endsWith('.schema.json'))
    .map(file => {
      const name = path.basename(file, '.schema.json');
      const varName = toCamelCase(name);
      return { file, name, varName };
    });
  
  if (schemas.length === 0) return;
  
  let content = `/**
 * ${indexName} 索引文件
 * 
 * 此文件自动生成，请勿手动修改
 * 生成时间: ${new Date().toISOString()}
 */

`;

  // 导入语句
  schemas.forEach(schema => {
    content += `const ${schema.varName}Schema = require('./${schema.file}');\n`;
  });
  
  content += `\nmodule.exports = {\n`;
  schemas.forEach(schema => {
    content += `  ${schema.varName}Schema,\n`;
  });
  content += `};\n`;
  
  fs.writeFileSync(path.join(directory, 'index.js'), content, 'utf8');
  console.log(`创建索引文件: ${path.join(directory, 'index.js')}`);
}

// 创建主索引文件
function createMainIndex() {
  let content = `/**
 * Schema 主索引文件
 * 
 * 此文件自动生成，提供对所有 schema 的集中访问
 * 生成时间: ${new Date().toISOString()}
 */

const baseSchemas = require('./current/base/index');
const compositeSchemas = require('./current/composite/index');

// 导出所有 schema
module.exports = {
  ...baseSchemas,
  ...compositeSchemas,
  
  // 提供按类别访问的方式
  base: baseSchemas,
  composite: compositeSchemas
};
`;

  fs.writeFileSync(path.join(BASE_DIR, 'index.js'), content, 'utf8');
  console.log(`创建主索引文件: ${path.join(BASE_DIR, 'index.js')}`);
}

// 工具函数：将 kebab-case 转换为 camelCase
function toCamelCase(str) {
  return str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
}

// 更新 schema-sync 脚本以适应新结构
async function updateSchemaSyncScript() {
  const syncScriptPath = path.join(__dirname, 'schema-sync/sync-schemas.js');
  
  if (!fs.existsSync(syncScriptPath)) {
    console.warn(`警告: 找不到 schema-sync 脚本 ${syncScriptPath}`);
    return;
  }
  
  // 备份原始脚本
  fs.copyFileSync(syncScriptPath, `${syncScriptPath}.backup`);
  console.log(`备份原始 schema-sync 脚本到 ${syncScriptPath}.backup`);
  
  // 读取原始脚本内容
  let scriptContent = fs.readFileSync(syncScriptPath, 'utf8');
  
  // 修改路径引用
  scriptContent = scriptContent.replace(
    /const serverSchemaDir = .*$/m,
    `const serverSchemaDir = path.join(__dirname, '../../src/data/schema/current');`
  );
  
  // 更新文件写入逻辑，以适应新的目录结构
  scriptContent = scriptContent.replace(
    /const destPath = path\.join\(clientSchemaDir, .*\);/g,
    `const category = getSchemaCategory(schemaName);
    const destPath = path.join(clientSchemaDir, category, schemaFile);
    
    // 确保目标目录存在
    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }`
  );
  
  // 添加 getSchemaCategory 辅助函数
  if (!scriptContent.includes('function getSchemaCategory')) {
    scriptContent = scriptContent.replace(
      /\/\/ 生成 schema 索引文件/,
      `// 确定 schema 的类别
function getSchemaCategory(schemaName) {
  if (schemaName.includes('user') || schemaName.includes('problem')) {
    return 'base';
  }
  if (schemaName.includes('request') || schemaName.includes('response')) {
    return 'request-response';
  }
  return 'composite';
}

// 生成 schema 索引文件`
    );
  }
  
  // 写入更新后的脚本
  fs.writeFileSync(syncScriptPath, scriptContent, 'utf8');
  console.log(`更新 schema-sync 脚本`);
}

// 更新文档生成脚本
async function updateDocGenScript() {
  const docGenPath = path.join(__dirname, 'generate-schema-docs.js');
  
  if (!fs.existsSync(docGenPath)) {
    console.warn(`警告: 找不到文档生成脚本 ${docGenPath}`);
    return;
  }
  
  // 备份原始脚本
  fs.copyFileSync(docGenPath, `${docGenPath}.backup`);
  console.log(`备份原始文档生成脚本到 ${docGenPath}.backup`);
  
  // 读取原始脚本内容
  let scriptContent = fs.readFileSync(docGenPath, 'utf8');
  
  // 更新 schema 目录路径
  scriptContent = scriptContent.replace(
    /schemaDirs: \[\s*path\.join\(__dirname, '[^']*'\),/m,
    `schemaDirs: [
    path.join(__dirname, '../src/data/schema/current/base'),
    path.join(__dirname, '../src/data/schema/current/composite'),
    path.join(__dirname, '../src/data/schema/current/request_response'),`
  );
  
  // 写入更新后的脚本
  fs.writeFileSync(docGenPath, scriptContent, 'utf8');
  console.log(`更新文档生成脚本`);
}

// 创建 README 文件，解释新的 schema 结构
async function createSchemaReadme() {
  const content = `# Schema 结构说明

## 目录结构

\`\`\`
src/data/schema/
├── current/                 # 当前使用的 schema 
│   ├── base/                # 基础数据类型 schema
│   │   ├── user.schema.json   # 用户
│   │   ├── problem.schema.json # 题目
│   │   └── index.js         # 基础 schema 索引
│   ├── composite/           # 组合数据类型 schema
│   │   ├── exam-result.schema.json
│   │   ├── competition-rule.schema.json
│   │   └── index.js         # 组合 schema 索引
│   └── request_response/    # 请求/响应 schema
│       ├── auth/            # 认证相关
│       ├── exams/           # 考试相关
│       ├── problems/        # 题目相关
│       └── competitions/    # 竞赛相关
├── versions/                # 历史版本
│   ├── user/                # 用户 schema 版本
│   │   ├── v1.0.0.json
│   │   └── v1.1.0.json
│   └── ...
├── migrations/              # 迁移脚本
├── archive/                 # 归档的废弃 schema
├── schema-versions.json     # 版本跟踪文件
└── index.js                 # 主索引文件
\`\`\`

## 命名约定

- 所有 schema 文件使用 kebab-case 命名: \`entity-name.schema.json\`
- 基础数据类型使用单数形式: \`user.schema.json\`, \`problem.schema.json\`
- 组合类型通常用连字符表示关系: \`exam-result.schema.json\`
- 请求/响应 schema 包含操作类型: \`create-problem-request.schema.json\`

## 版本控制

- schema 版本使用语义化版本号 (MAJOR.MINOR.PATCH)
- 主版本变更 (MAJOR): 破坏性变更，需要迁移脚本
- 次版本变更 (MINOR): 向后兼容的功能添加
- 补丁版本变更 (PATCH): 文档或非结构性变更

## 如何使用

\`\`\`javascript
// 使用主索引导入所有 schema
const schemas = require('../data/schema');

// 使用具体 schema
const { userSchema, problemSchema } = schemas;

// 按类别使用
const { examResultSchema } = schemas.composite;
\`\`\`

## 同步到客户端

使用 schema-sync 脚本同步到客户端:

\`\`\`bash
npm run schema:sync
\`\`\`

详见同步文档：\`docs/schema-client-server-integration.md\`
`;

  fs.writeFileSync(path.join(BASE_DIR, 'README.md'), content, 'utf8');
  console.log(`创建 Schema README 文件`);
}

// 更新客户端集成指南
async function updateClientIntegrationDoc() {
  const docPath = path.join(__dirname, '../docs/schema-client-server-integration.md');
  
  if (!fs.existsSync(docPath)) {
    // 如果文档不存在，创建一个新的
    const content = `# Schema 客户端与服务端整合指南

## 概述

本文档描述了在服务端重组 schema 结构后，客户端如何与之同步的方法。新的 schema 结构提供了更清晰的组织和更易于维护的代码。

## 目录结构变更

服务端 schema 已经从原来的扁平结构重组为:

\`\`\`
src/data/schema/
├── current/
│   ├── base/                # 基础数据类型
│   ├── composite/           # 组合数据类型
│   └── request_response/    # 请求/响应 schema
├── versions/                # 历史版本
├── migrations/              # 迁移脚本
├── archive/                 # 归档的废弃 schema
└── index.js                 # 主索引文件
\`\`\`

## 同步方法

### 自动同步

使用更新后的 schema-sync 脚本执行自动同步:

\`\`\`bash
npm run schema:sync
\`\`\`

此命令会:
1. 将服务端 schema 复制到客户端对应目录
2. 保持相同的目录结构
3. 生成客户端 TypeScript 类型定义
4. 创建客户端索引文件

### 手动同步

如果需要手动同步:

1. 复制 \`src/data/schema/current/\` 目录到客户端
2. 保持目录结构和文件命名
3. 在客户端生成类型定义:
   \`\`\`bash
   npm run generate-types
   \`\`\`

## 使用新 Schema 的最佳实践

### 服务端

\`\`\`javascript
// 导入所有 schema
const schemas = require('../data/schema');

// 使用特定 schema
const { userSchema } = schemas.base;
const { examResultSchema } = schemas.composite;

// 验证数据
const isValid = validateAgainstSchema(data, userSchema);
\`\`\`

### 客户端

\`\`\`typescript
// 导入所有 schema
import schemas from '../schemas';

// 使用特定 schema
import { userSchema } from '../schemas/base';
import { examResultSchema } from '../schemas/composite';

// 导入类型
import { User } from '../types/schemas/base/user';
import { ExamResult } from '../types/schemas/composite/exam-result';
\`\`\`

## 迁移指南

客户端开发人员需要:

1. 运行 \`npm update\` 获取最新的同步脚本
2. 执行 \`npm run schema:sync\` 同步 schema
3. 更新导入路径，从旧的扁平结构改为新的分层结构
4. 运行测试确保一切正常工作

## 兼容性注意事项

- schema 内容和验证逻辑保持不变，只有组织结构发生变化
- 类型定义会根据新路径自动更新
- 确保更新所有导入路径以避免运行时错误
`;
    
    fs.writeFileSync(docPath, content, 'utf8');
    console.log(`创建客户端集成指南`);
  } else {
    // 如果文档存在，更新它
    let content = fs.readFileSync(docPath, 'utf8');
    
    // 更新目录结构部分
    if (content.includes('## 目录结构')) {
      content = content.replace(
        /## 目录结构([\s\S]*?)(?=##)/m,
        `## 目录结构变更

服务端 schema 已经从原来的扁平结构重组为:

\`\`\`
src/data/schema/
├── current/
│   ├── base/                # 基础数据类型
│   ├── composite/           # 组合数据类型
│   └── request_response/    # 请求/响应 schema
├── versions/                # 历史版本
├── migrations/              # 迁移脚本
├── archive/                 # 归档的废弃 schema
└── index.js                 # 主索引文件
\`\`\`

`
      );
    }
    
    // 如果文档缺少迁移指南部分，添加它
    if (!content.includes('## 迁移指南')) {
      content += `\n## 迁移指南

客户端开发人员需要:

1. 运行 \`npm update\` 获取最新的同步脚本
2. 执行 \`npm run schema:sync\` 同步 schema
3. 更新导入路径，从旧的扁平结构改为新的分层结构
4. 运行测试确保一切正常工作

## 兼容性注意事项

- schema 内容和验证逻辑保持不变，只有组织结构发生变化
- 类型定义会根据新路径自动更新
- 确保更新所有导入路径以避免运行时错误
`;
    }
    
    fs.writeFileSync(docPath, content, 'utf8');
    console.log(`更新客户端集成指南`);
  }
}

// 主函数
async function main() {
  try {
    console.log('开始重组 Schema 文件结构...');
    
    // 迁移 schema 文件
    await migrateSchemaFiles();
    
    // 创建新的版本跟踪文件
    await createNewVersionsFile();
    
    // 创建 schema 索引文件
    await createSchemaIndex();
    
    // 更新同步脚本
    await updateSchemaSyncScript();
    
    // 更新文档生成脚本
    await updateDocGenScript();
    
    // 创建 README
    await createSchemaReadme();
    
    // 更新客户端集成指南
    await updateClientIntegrationDoc();
    
    console.log('Schema 文件结构重组完成！');
  } catch (error) {
    console.error('重组过程中出错:', error);
  }
}

// 执行主函数
main();