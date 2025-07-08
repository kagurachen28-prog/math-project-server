/**
 * 题目服务 - 处理数学题目的核心业务逻辑
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./data/knowledge.db');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

/**
 * 题目服务类 - 提供数学题目相关的业务逻辑服务
 */
class ProblemService {
  /**
   * 获取题目列表，支持各种筛选条件
   * @param {Object} filters - 筛选条件对象
   * @param {number} limit - 返回结果数量限制
   * @param {number} offset - 分页偏移量
   * @param {string} orderBy - 排序字段
   * @param {string} order - 排序方向 (asc/desc)
   * @returns {Promise<Object>} 题目列表和总数
   */
  async getProblems(filters = {}, limit = 20, offset = 0, orderBy = 'created_at', order = 'DESC') {
    // Debug: Log service method parameters for troubleshooting
    console.log('ProblemService.getProblems called with:', { filters, limit, offset, orderBy, order });
    
    const { whereClause, params } = this.buildFilterQuery(filters);
    // Debug: Log generated SQL components for query verification
    console.log('Generated WHERE clause:', whereClause);
    console.log('Query params:', params);
    
    // 处理排序
    let orderByClause = orderBy;
    if (orderBy === 'difficulty') {
      orderByClause = "json_extract(metadata, '$.pedagogical.difficulty_level')";
    }
    const orderDirection = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    
    return new Promise((resolve, reject) => {
      // 获取总数
      db.get(`SELECT COUNT(*) as total FROM problems ${whereClause}`, params, (err, countRow) => {
        if (err) {
          console.error('Error counting problems:', err);
          return reject(err);
        }
        
        const total = countRow.total;
        
        // 构建查询
        const query = `
          SELECT id, 
                 json_extract(content, '$.core.stem.content') AS stem_content,      -- Extract text content
                 json_extract(content, '$.core.stem.multimedia') AS stem_multimedia,  -- Extract multimedia data
                 json_extract(content, '$.core.question_type.category') AS category,
                 json_extract(content, '$.core.question_type.type') AS type,
                 json_extract(metadata, '$.pedagogical.difficulty_level') AS difficulty_level,
                 json_extract(metadata, '$.provenance.source') AS source,
                 json_extract(metadata, '$.provenance.year') AS year,
                 knowledge_tags, created_at, updated_at
          FROM problems
          ${whereClause}
          ORDER BY ${orderByClause} ${orderDirection}
          LIMIT ? OFFSET ?
        `;
        
        const queryParams = [...params, limit, offset];
        
        db.all(query, queryParams, (err, rows) => {
          if (err) {
            console.error('Error fetching problems:', err);
            return reject(err);
          }
          
          // 处理JSON字段
          const formattedProblems = rows.map(row => {
            // Extract actual problem content from JSON structure
            let actualContent = '';
            
            // Priority 1: Get text content from stem_content field
            if (row.stem_content && typeof row.stem_content === 'string' && row.stem_content.trim()) {
              actualContent = row.stem_content;
            } else {
              // Priority 2: Check for multimedia content (images)
              let multimedia = row.stem_multimedia;
              try {
                if (typeof multimedia === 'string') {
                  multimedia = JSON.parse(multimedia);
                }
              } catch (e) {
                multimedia = null;
              }
              
              if (multimedia && multimedia.images && multimedia.images.length > 0) {
                actualContent = `[包含图片: ${multimedia.images[0]}]`;
              } else {
                actualContent = '题目内容暂无文字描述';
              }
            }

            // Format simplified problem data for list view with enhanced content structure
            return {
              id: row.id,
              content: {
                core: {
                  stem: {
                    content: row.stem_content || '',
                    multimedia: row.stem_multimedia
                  }
                },
                statement: actualContent
              },
              stem_content: row.stem_content,
              stem_multimedia: row.stem_multimedia,
              category: row.category,
              type: row.type,
              difficulty: row.difficulty_level || 3,
              difficulty_level: row.difficulty_level || 3,
              source: row.source,
              year: row.year,
              knowledge_tags: typeof row.knowledge_tags === 'string' ? JSON.parse(row.knowledge_tags) : row.knowledge_tags || [],
              created_at: row.created_at,
              updated_at: row.updated_at
            };
          });
          
          resolve({
            problems: formattedProblems,
            total: total
          });
        });
      });
    });
  }

  /**
   * 获取单个题目详情
   * @param {string} problemId - 题目ID
   * @returns {Promise<Object>} 题目详细信息
   */
  async getProblemById(problemId) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT id, content, metadata, knowledge_tags, created_at, updated_at FROM problems WHERE id = ? AND json_valid(content) = 1 AND json_valid(metadata) = 1',
        [problemId],
        (err, row) => {
          if (err) {
            console.error('Error fetching problem by ID:', err);
            return reject(err);
          }
          
          if (!row) {
            return reject(new Error('Problem not found or has invalid JSON data'));
          }
          
          try {
            const formattedProblem = this.formatProblemData(row);
            resolve(formattedProblem);
          } catch (e) {
            console.warn(`Error parsing problem data (ID: ${row.id}):`, e.message);
            reject(new Error('Error parsing problem data'));
          }
        }
      );
    });
  }

  /**
   * 创建新题目
   * @param {Object} problemData - 题目数据
   * @returns {Promise<Object>} 创建的题目
   */
  async createProblem(problemData) {
    const { content, knowledge_tags, difficulty, source, year } = problemData;
    
    // 验证必要字段
    if (!content || !content.core || !content.core.stem || !content.evaluation) {
      throw new Error('题目结构不完整');
    }
    
    // 生成UUID
    const problemId = uuidv4();
    
    // 构建元数据结构
    const metadata = {
      pedagogical: {
        difficulty_level: difficulty || 3
      },
      provenance: {
        source: source || 'AMC',
        year: year || new Date().getFullYear()
      }
    };
    
    // 处理解析字段
    this.processAnalysisFields(content);
    
    // 计算知识点hash
    const hash = crypto.createHash('md5').update(JSON.stringify(content.core.stem)).digest('hex');
    
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO problems (id, content, metadata, knowledge_tags, content_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        [
          problemId,
          JSON.stringify(content),
          JSON.stringify(metadata),
          JSON.stringify(knowledge_tags || []),
          hash
        ],
        function(err) {
          if (err) {
            console.error('Error creating problem:', err);
            return reject(err);
          }
          
          resolve({
            id: problemId,
            content,
            metadata,
            knowledge_tags: knowledge_tags || [],
            difficulty: difficulty || 3,
            message: '题目创建成功'
          });
        }
      );
    });
  }

  /**
   * 更新题目
   * @param {string} problemId - 题目ID
   * @param {Object} problemData - 更新的题目数据
   * @returns {Promise<Object>} 更新后的题目
   */
  async updateProblem(problemId, problemData) {
    const { content, knowledge_tags, difficulty, source, year } = problemData;
    
    // 验证必要字段
    if (!content || !content.core || !content.core.stem || !content.evaluation) {
      throw new Error('题目结构不完整');
    }
    
    return new Promise((resolve, reject) => {
      // 先检查题目是否存在
      db.get('SELECT * FROM problems WHERE id = ?', [problemId], (err, row) => {
        if (err) {
          console.error('Error checking problem existence:', err);
          return reject(err);
        }
        
        if (!row) {
          return reject(new Error('题目不存在'));
        }
        
        // 构建元数据结构
        const existingMetadata = row.metadata ? JSON.parse(row.metadata) : {};
        const metadata = {
          pedagogical: {
            difficulty_level: difficulty || existingMetadata.pedagogical?.difficulty_level || 3
          },
          provenance: {
            source: source || existingMetadata.provenance?.source || 'AMC',
            year: year || existingMetadata.provenance?.year || new Date().getFullYear()
          }
        };
        
        // 处理解析字段
        this.processAnalysisFields(content);
        
        // 计算知识点hash
        const hash = crypto.createHash('md5').update(JSON.stringify(content.core.stem)).digest('hex');
        
        // 更新数据库
        db.run(
          `UPDATE problems 
           SET content = ?, metadata = ?, knowledge_tags = ?, content_hash = ?, updated_at = datetime('now')
           WHERE id = ?`,
          [
            JSON.stringify(content),
            JSON.stringify(metadata),
            JSON.stringify(knowledge_tags || (row.knowledge_tags ? JSON.parse(row.knowledge_tags) : [])),
            hash,
            problemId
          ],
          function(err) {
            if (err) {
              console.error('Error updating problem:', err);
              return reject(err);
            }
            
            if (this.changes === 0) {
              return reject(new Error('题目不存在或未更新'));
            }
            
            resolve({
              id: problemId,
              content,
              metadata,
              knowledge_tags: knowledge_tags || (row.knowledge_tags ? JSON.parse(row.knowledge_tags) : []),
              difficulty: difficulty || existingMetadata.pedagogical?.difficulty_level || 3,
              message: '题目更新成功'
            });
          }
        );
      });
    });
  }

  /**
   * 删除题目
   * @param {string} problemId - 题目ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteProblem(problemId) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM problems WHERE id = ?', [problemId], function(err) {
        if (err) {
          console.error('Error deleting problem:', err);
          return reject(err);
        }
        
        if (this.changes === 0) {
          return reject(new Error('删除失败，题目不存在'));
        }
        
        resolve({
          id: problemId,
          message: '题目删除成功'
        });
      });
    });
  }

  /**
   * 批量获取题目
   * @param {Array<string>} ids - 题目ID数组
   * @returns {Promise<Array<Object>>} 题目列表
   */
  async getBatchProblems(ids) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw new Error('请提供有效的题目ID数组');
    }
    
    // 限制批量请求数量
    if (ids.length > 50) {
      throw new Error('批量请求不能超过50个题目');
    }
    
    const placeholders = ids.map(() => '?').join(',');
    
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT id, content, metadata, knowledge_tags, created_at, updated_at 
         FROM problems 
         WHERE id IN (${placeholders})`,
        ids,
        (err, rows) => {
          if (err) {
            console.error('Error fetching batch problems:', err);
            return reject(err);
          }
          
          // 处理JSON字段
          const formattedProblems = rows.map(row => this.formatProblemData(row));
          
          resolve(formattedProblems);
        }
      );
    });
  }

  /**
   * 获取聚合统计信息
   * @param {string} type - 问题类型过滤
   * @returns {Promise<Object>} 聚合数据
   */
  async getAggregateData(type = 'all') {
    // 构建查询条件 - 添加JSON有效性检查
    let whereClause = 'WHERE json_valid(content) = 1 AND json_valid(metadata) = 1';
    const params = [];
    
    if (type !== 'all') {
      whereClause += " AND json_extract(metadata, '$.provenance.type') = ?";
      params.push(type);
    }
    
    return new Promise((resolve, reject) => {
      // 获取所有分类，只处理有效JSON
      db.all(
        `SELECT DISTINCT json_extract(content, '$.core.question_type.category') as category 
         FROM problems ${whereClause} 
         ORDER BY category`,
        params,
        (err, categories) => {
          if (err) {
            console.error('Error fetching categories for aggregate:', err);
            return reject(err);
          }
          
          // 提取分类名称
          const categoryNames = categories
            .map(cat => cat.category)
            .filter(cat => cat && cat !== null); // 过滤空值和null
          
          // 获取每个分类的问题数量
          const categoryCounts = {};
          const promises = categoryNames.map(category => {
            return new Promise((resolve, reject) => {
              let countQuery = `SELECT COUNT(*) as count FROM problems 
                                WHERE json_valid(content) = 1 AND json_valid(metadata) = 1 
                                AND json_extract(content, '$.core.question_type.category') = ?`;
              let countParams = [category];
              
              if (type !== 'all') {
                countQuery += " AND json_extract(metadata, '$.provenance.type') = ?";
                countParams.push(type);
              }
              
              db.get(countQuery, countParams, (err, result) => {
                if (err) {
                  reject(err);
                } else {
                  categoryCounts[category] = result.count;
                  resolve();
                }
              });
            });
          });
          
          // 获取问题类型统计，只统计有效JSON
          const typePromise = new Promise((resolve, reject) => {
            db.all(
              `SELECT json_extract(metadata, '$.provenance.type') as type, COUNT(*) as count 
               FROM problems 
               WHERE json_valid(content) = 1 AND json_valid(metadata) = 1
               GROUP BY type`,
              (err, rows) => {
                if (err) {
                  reject(err);
                } else {
                  const typeCounts = {};
                  rows.forEach(row => {
                    if (row.type && row.type !== null) {
                      typeCounts[row.type] = row.count;
                    }
                  });
                  resolve(typeCounts);
                }
              }
            );
          });
          
          // 执行所有Promise并返回聚合结果
          Promise.all([...promises, typePromise])
            .then(results => {
              const typeCounts = results[results.length - 1];
              
              resolve({
                totalCategories: categoryNames.length,
                categories: categoryNames,
                categoryCounts: categoryCounts,
                totalProblems: Object.values(categoryCounts).reduce((a, b) => a + b, 0),
                types: typeCounts
              });
            })
            .catch(err => {
              console.error('Error processing aggregate data:', err);
              reject(err);
            });
        }
      );
    });
  }

  /**
   * 解析过滤参数，构建查询条件
   * @param {Object} queryParams - 查询参数
   * @returns {Object} 查询条件和参数
   * @private
   */
  buildFilterQuery(queryParams) {
    const conditions = [];
    const params = [];
    
    // 添加JSON有效性检查作为基础条件
    conditions.push("json_valid(content) = 1");
    conditions.push("json_valid(metadata) = 1");
    
    // 根据难度过滤
    if (queryParams.difficulty) {
      conditions.push("json_extract(metadata, '$.pedagogical.difficulty_level') = ?");
      params.push(parseInt(queryParams.difficulty, 10));
    }
    
    // 根据难度范围过滤
    if (queryParams.min_difficulty) {
      conditions.push("json_extract(metadata, '$.pedagogical.difficulty_level') >= ?");
      params.push(parseInt(queryParams.min_difficulty, 10));
    }
    
    if (queryParams.max_difficulty) {
      conditions.push("json_extract(metadata, '$.pedagogical.difficulty_level') <= ?");
      params.push(parseInt(queryParams.max_difficulty, 10));
    }
    
    // 根据知识点标签过滤
    if (queryParams.tag) {
      conditions.push(`knowledge_tags LIKE '%${queryParams.tag}%'`);
    }
    
    // 按题目类型过滤
    if (queryParams.type) {
      conditions.push("json_extract(content, '$.core.question_type.type') = ?");
      params.push(queryParams.type);
    }
    
    // 按分类过滤
    if (queryParams.category) {
      conditions.push("json_extract(content, '$.core.question_type.category') = ?");
      params.push(queryParams.category);
    }
    
    // 按来源过滤
    if (queryParams.source) {
      conditions.push("json_extract(metadata, '$.provenance.source') = ?");
      params.push(queryParams.source);
    }
    
    // 构建完整的查询条件
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    return { whereClause, params };
  }

  /**
   * 处理题目数据结构中的解析字段
   * @param {Object} content - 题目内容
   * @private
   */
  processAnalysisFields(content) {
    if (content.evaluation && content.evaluation.solution) {
      const solution = content.evaluation.solution;
      
      // 如果提供了中文或英文解析，但没有主解析，则设置主解析
      if (!solution.text_analysis) {
        if (solution.text_analysis_zh) {
          solution.text_analysis = solution.text_analysis_zh;
        } else if (solution.text_analysis_en) {
          solution.text_analysis = solution.text_analysis_en;
        }
      }
      
      // 如果只有主解析，自动判断语言并设置对应的字段
      if (solution.text_analysis && !solution.text_analysis_zh && !solution.text_analysis_en) {
        const mainSolution = solution.text_analysis;
        // 简单判断是否是中文
        const isChineseSolution = /^[\s]*[\u4e00-\u9fff]/.test(mainSolution);
        
        if (isChineseSolution) {
          solution.text_analysis_zh = mainSolution;
        } else {
          solution.text_analysis_en = mainSolution;
        }
      }
    }
  }

  /**
   * 格式化从数据库获取的题目数据
   * @param {Object} row - 数据库行数据
   * @returns {Object} 格式化后的题目数据
   * @private
   */
  formatProblemData(row) {
    try {
      // 提取difficulty并放到顶层
      const metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
      const difficulty = metadata?.pedagogical?.difficulty_level || 3;
      
      // 解析content
      let content = typeof row.content === 'string' ? JSON.parse(row.content) : row.content;
      
      // 处理解析字段
      if (content && content.evaluation && content.evaluation.solution) {
        this.processAnalysisFields(content);
      }
      
      return {
        id: row.id,
        content: content,
        metadata: metadata,
        knowledge_tags: typeof row.knowledge_tags === 'string' ? JSON.parse(row.knowledge_tags) : row.knowledge_tags || [],
        difficulty: difficulty,
        created_at: row.created_at,
        updated_at: row.updated_at
      };
    } catch (e) {
      console.warn(`解析JSON字段出错 (ID: ${row.id}):`, e.message);
      throw e;
    }
  }
}

module.exports = new ProblemService();