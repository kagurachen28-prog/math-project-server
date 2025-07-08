/**
 * 题目服务 - 处理与数学题目相关的业务逻辑
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./data/knowledge.db');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

class ProblemsService {
  /**
   * 构建过滤查询条件
   * @param {Object} queryParams - 查询参数
   * @returns {Object} 包含查询条件的对象
   */
  buildFilterQuery(queryParams) {
    const conditions = [];
    const params = [];
    
    // 根据难度过滤 (从metadata.pedagogical.difficulty_level字段)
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
   * 获取问题聚合统计数据
   * @param {string} type - 问题类型筛选
   * @returns {Promise<Object>} 聚合统计数据
   */
  async getAggregateData(type = 'all') {
    return new Promise(async (resolve, reject) => {
      try {
        // 构建查询条件
        let whereClause = '';
        const params = [];
        
        if (type !== 'all') {
          whereClause = "WHERE json_extract(metadata, '$.provenance.type') = ?";
          params.push(type);
        }
        
        // 获取所有分类
        const categoriesPromise = new Promise((resolveCategories, rejectCategories) => {
          db.all(
            `SELECT DISTINCT json_extract(content, '$.core.question_type.category') as category 
             FROM problems ${whereClause} 
             ORDER BY category`,
            params,
            (err, categories) => {
              if (err) rejectCategories(err);
              else resolveCategories(categories.map(cat => cat.category).filter(cat => cat));
            }
          );
        });
        
        const categories = await categoriesPromise;
        
        // 获取每个分类的问题数量
        const categoryCounts = {};
        const countPromises = categories.map(category => {
          return new Promise((resolveCount, rejectCount) => {
            let countQuery = `SELECT COUNT(*) as count FROM problems 
                              WHERE json_extract(content, '$.core.question_type.category') = ?`;
            let countParams = [category];
            
            if (type !== 'all') {
              countQuery += " AND json_extract(metadata, '$.provenance.type') = ?";
              countParams.push(type);
            }
            
            db.get(countQuery, countParams, (err, result) => {
              if (err) rejectCount(err);
              else {
                categoryCounts[category] = result.count;
                resolveCount();
              }
            });
          });
        });
        
        // 获取问题类型统计
        const typePromise = new Promise((resolveType, rejectType) => {
          db.all(
            `SELECT json_extract(metadata, '$.provenance.type') as type, COUNT(*) as count 
             FROM problems 
             GROUP BY type`,
            (err, rows) => {
              if (err) rejectType(err);
              else {
                const typeCounts = {};
                rows.forEach(row => {
                  if (row.type) {
                    typeCounts[row.type] = row.count;
                  }
                });
                resolveType(typeCounts);
              }
            }
          );
        });
        
        // 等待所有Promise完成
        await Promise.all([...countPromises, typePromise]);
        const typeCounts = await typePromise;
        
        // 组装结果
        resolve({
          totalCategories: categories.length,
          categories: categories,
          categoryCounts: categoryCounts,
          totalProblems: Object.values(categoryCounts).reduce((a, b) => a + b, 0),
          types: typeCounts
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 获取题目数量
   * @param {Object} queryParams - 查询参数
   * @returns {Promise<number>} 题目数量
   */
  async getProblemsCount(queryParams) {
    const { whereClause, params } = this.buildFilterQuery(queryParams);
    
    return new Promise((resolve, reject) => {
      const query = `SELECT COUNT(*) as count FROM problems ${whereClause}`;
      
      db.get(query, params, (err, row) => {
        if (err) reject(err);
        else resolve(row.count);
      });
    });
  }

  /**
   * 获取题目列表（分页）
   * @param {Object} queryParams - 查询参数
   * @param {number} limit - 每页数量
   * @param {number} offset - 偏移量
   * @returns {Promise<Object>} 题目列表和总数
   */
  async getProblems(queryParams, limit = 20, offset = 0) {
    const { whereClause, params } = this.buildFilterQuery(queryParams);
    
    // 排序参数
    let orderBy = queryParams.order_by || 'created_at';
    if (orderBy === 'difficulty') {
      orderBy = "json_extract(metadata, '$.pedagogical.difficulty_level')";
    }
    const order = queryParams.order === 'asc' ? 'ASC' : 'DESC';
    
    return new Promise(async (resolve, reject) => {
      try {
        // 获取总数
        const total = await this.getProblemsCount(queryParams);
        
        // 构建查询
        const query = `
          SELECT id, content, metadata, knowledge_tags, created_at, updated_at
          FROM problems
          ${whereClause}
          ORDER BY ${orderBy} ${order}
          LIMIT ? OFFSET ?
        `;
        
        const allParams = [...params, limit, offset];
        
        db.all(query, allParams, (err, rows) => {
          if (err) return reject(err);
          
          // 处理JSON字段
          const formattedProblems = rows.map(row => this.formatProblemData(row));
          
          resolve({
            problems: formattedProblems,
            total: total
          });
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 获取单个题目详情
   * @param {string} problemId - 题目ID
   * @returns {Promise<Object>} 题目详情
   */
  async getProblemById(problemId) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT id, content, metadata, knowledge_tags, created_at, updated_at FROM problems WHERE id = ?',
        [problemId],
        (err, row) => {
          if (err) return reject(err);
          
          if (!row) {
            return reject(new Error('题目不存在'));
          }
          
          try {
            const formattedProblem = this.formatProblemData(row);
            resolve(formattedProblem);
          } catch (e) {
            reject(new Error(`解析题目数据出错: ${e.message}`));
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
    const { content, knowledge_tags, difficulty, source, category, year } = problemData;
    
    // 验证必要字段
    if (!content || !content.core || !content.core.stem || !content.evaluation) {
      throw new Error('题目结构不完整');
    }
    
    return new Promise((resolve, reject) => {
      try {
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
        const processedContent = this.processContentSolution(content);
        
        // 计算知识点hash
        const hash = crypto.createHash('md5').update(JSON.stringify(processedContent.core.stem)).digest('hex');
        
        // 插入数据库
        db.run(
          `INSERT INTO problems (id, content, metadata, knowledge_tags, content_hash, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
          [
            problemId,
            JSON.stringify(processedContent),
            JSON.stringify(metadata),
            JSON.stringify(knowledge_tags || []),
            hash
          ],
          function(err) {
            if (err) return reject(err);
            
            resolve({
              id: problemId,
              content: processedContent,
              metadata,
              knowledge_tags: knowledge_tags || [],
              difficulty: difficulty || 3,
              message: '题目创建成功'
            });
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 更新题目
   * @param {string} problemId - 题目ID
   * @param {Object} problemData - 题目数据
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
        if (err) return reject(err);
        
        if (!row) {
          return reject(new Error('题目不存在'));
        }
        
        try {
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
          const processedContent = this.processContentSolution(content);
          
          // 计算知识点hash
          const hash = crypto.createHash('md5').update(JSON.stringify(processedContent.core.stem)).digest('hex');
          
          // 更新数据库
          db.run(
            `UPDATE problems 
             SET content = ?, metadata = ?, knowledge_tags = ?, content_hash = ?, updated_at = datetime('now')
             WHERE id = ?`,
            [
              JSON.stringify(processedContent),
              JSON.stringify(metadata),
              JSON.stringify(knowledge_tags || row.knowledge_tags || []),
              hash,
              problemId
            ],
            function(err) {
              if (err) return reject(err);
              
              if (this.changes === 0) {
                return reject(new Error('题目不存在或未更新'));
              }
              
              resolve({
                id: problemId,
                content: processedContent,
                metadata,
                knowledge_tags: knowledge_tags || (row.knowledge_tags ? JSON.parse(row.knowledge_tags) : []),
                difficulty: difficulty || existingMetadata.pedagogical?.difficulty_level || 3,
                message: '题目更新成功'
              });
            }
          );
        } catch (error) {
          reject(error);
        }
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
        if (err) return reject(err);
        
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
   * @param {string[]} ids - 题目ID数组
   * @returns {Promise<Object[]>} 题目列表
   */
  async getBatchProblems(ids) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw new Error('请提供有效的题目ID数组');
    }
    
    // 限制批量请求数量
    if (ids.length > 50) {
      throw new Error('批量请求不能超过50个题目');
    }
    
    return new Promise((resolve, reject) => {
      // 构建参数
      const placeholders = ids.map(() => '?').join(',');
      
      db.all(
        `SELECT id, content, metadata, knowledge_tags, created_at, updated_at 
         FROM problems 
         WHERE id IN (${placeholders})`,
        ids,
        (err, rows) => {
          if (err) return reject(err);
          
          // 处理JSON字段
          const formattedProblems = rows.map(row => this.formatProblemData(row));
          
          resolve(formattedProblems);
        }
      );
    });
  }

  /**
   * 获取所有知识点标签
   * @returns {Promise<string[]>} 标签列表
   */
  async getProblemTags() {
    return new Promise((resolve, reject) => {
      db.all('SELECT DISTINCT knowledge_tags FROM problems', (err, rows) => {
        if (err) return reject(err);
        
        // 提取所有不同的标签
        const allTags = new Set();
        
        rows.forEach(row => {
          try {
            if (row.knowledge_tags) {
              const tags = typeof row.knowledge_tags === 'string' ? JSON.parse(row.knowledge_tags) : row.knowledge_tags;
              if (Array.isArray(tags)) {
                tags.forEach(tag => {
                  if (tag) allTags.add(tag);
                });
              }
            }
          } catch (e) {
            console.warn(`解析知识点标签出错:`, e.message);
          }
        });
        
        resolve(Array.from(allTags));
      });
    });
  }

  /**
   * 基于旧ID获取题目（向后兼容）
   * @param {string} legacyId - 旧ID
   * @param {string} type - 问题类型
   * @returns {Promise<Object>} 题目详情
   */
  async getLegacyProblem(legacyId, type = 'mock') {
    return new Promise((resolve, reject) => {
      // 从ID映射表获取新ID
      db.get(
        'SELECT new_id FROM problem_id_mappings WHERE old_id = ? AND type = ?',
        [legacyId, type],
        (err, row) => {
          if (err) return reject(err);
          
          if (!row || !row.new_id) {
            return reject(new Error('找不到对应的题目'));
          }
          
          // 使用新ID获取题目
          db.get(
            'SELECT id, content, metadata, knowledge_tags, created_at, updated_at FROM problems WHERE id = ?',
            [row.new_id],
            (err, problemRow) => {
              if (err) return reject(err);
              
              if (!problemRow) {
                return reject(new Error('题目不存在'));
              }
              
              // 处理JSON字段
              try {
                const formattedProblem = this.formatProblemData(problemRow);
                
                resolve({
                  id: legacyId, // 返回旧ID以保持兼容性
                  legacy_id: legacyId,
                  new_id: problemRow.id,
                  ...formattedProblem
                });
              } catch (e) {
                reject(new Error(`解析JSON字段出错: ${e.message}`));
              }
            }
          );
        }
      );
    });
  }

  /**
   * 格式化题目数据
   * @private
   * @param {Object} row - 数据库行
   * @returns {Object} 格式化后的题目数据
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
        const solution = content.evaluation.solution;
        
        // 判断主解析的语言并设置相应的双语字段
        if (solution.text_analysis && !solution.text_analysis_zh && !solution.text_analysis_en) {
          const mainSolution = solution.text_analysis;
          // 简单判断是否是中文
          const isChineseSolution = /^[\s]*[\u4e00-\u9fff]/.test(mainSolution);
          
          if (isChineseSolution) {
            // 如果主解析是中文，设置中文解析字段
            solution.text_analysis_zh = mainSolution;
          } else {
            // 如果主解析是英文，设置英文解析字段
            solution.text_analysis_en = mainSolution;
          }
        }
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
      return row;
    }
  }

  /**
   * 处理题目内容解析部分
   * @private
   * @param {Object} content - 题目内容
   * @returns {Object} 处理后的内容
   */
  processContentSolution(content) {
    // 创建内容的深拷贝
    const processedContent = JSON.parse(JSON.stringify(content));
    
    if (processedContent.evaluation && processedContent.evaluation.solution) {
      const solution = processedContent.evaluation.solution;
      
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
    
    return processedContent;
  }
}

module.exports = new ProblemsService();