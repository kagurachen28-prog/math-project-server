/**
 * 题目管理控制器 - 处理所有与数学题目相关的业务逻辑
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

/**
 * 通用错误处理函数
 */
const handleError = (res, err, status = 500) => {
  console.error('数据库错误:', err);
  return res.status(status).json({ error: err.message });
};

/**
 * 解析过滤参数，构建查询条件
 */
function buildFilterQuery(queryParams) {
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

const problemsController = {
  /**
   * 聚合数据端点 - 一次性获取多种问题数据统计信息
   */
  getAggregate(req, res) {
    const { type = 'all' } = req.query; // 支持筛选问题类型
    
    try {
      // 构建查询条件
      let whereClause = '';
      const params = [];
      
      if (type !== 'all') {
        whereClause = "WHERE json_extract(metadata, '$.provenance.type') = ?";
        params.push(type);
      }
      
      // 获取所有分类
      db.all(
        `SELECT DISTINCT json_extract(content, '$.core.question_type.category') as category 
         FROM problems ${whereClause} 
         ORDER BY category`,
        params,
        (err, categories) => {
          if (err) return handleError(res, err);
          
          // 提取分类名称
          const categoryNames = categories
            .map(cat => cat.category)
            .filter(cat => cat); // 过滤空值
          
          // 获取每个分类的问题数量
          const categoryCounts = {};
          const promises = categoryNames.map(category => {
            return new Promise((resolve, reject) => {
              let countQuery = `SELECT COUNT(*) as count FROM problems 
                                WHERE json_extract(content, '$.core.question_type.category') = ?`;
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
          
          // 获取问题类型统计
          const typePromise = new Promise((resolve, reject) => {
            db.all(
              `SELECT json_extract(metadata, '$.provenance.type') as type, COUNT(*) as count 
               FROM problems 
               GROUP BY type`,
              (err, rows) => {
                if (err) {
                  reject(err);
                } else {
                  const typeCounts = {};
                  rows.forEach(row => {
                    if (row.type) {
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
              
              res.json({
                totalCategories: categoryNames.length,
                categories: categoryNames,
                categoryCounts: categoryCounts,
                totalProblems: Object.values(categoryCounts).reduce((a, b) => a + b, 0),
                types: typeCounts
              });
            })
            .catch(err => {
              console.error('获取聚合数据出错:', err);
              res.status(500).json({ error: '服务器内部错误' });
            });
        }
      );
    } catch (error) {
      console.error('聚合端点错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 获取题目数量
   */
  getProblemsCount(req, res) {
    const { whereClause, params } = buildFilterQuery(req.query);
    
    const query = `SELECT COUNT(*) as count FROM problems ${whereClause}`;
    
    db.get(query, params, (err, row) => {
      if (err) return handleError(res, err);
      res.json({ count: row.count });
    });
  },

  /**
   * 获取题目列表（分页）
   */
  getProblems(req, res) {
    const { whereClause, params } = buildFilterQuery(req.query);
    
    // 分页参数
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
    const offset = req.query.offset ? parseInt(req.query.offset, 10) : 0;
    
    // 排序参数
    let orderBy = req.query.order_by || 'created_at';
    // 特殊处理难度排序，需要从metadata中提取
    if (orderBy === 'difficulty') {
      orderBy = "json_extract(metadata, '$.pedagogical.difficulty_level')";
    }
    const order = req.query.order === 'asc' ? 'ASC' : 'DESC';
    
    // 获取总数
    db.get(`SELECT COUNT(*) as total FROM problems ${whereClause}`, params, (err, countRow) => {
      if (err) return handleError(res, err);
      
      const total = countRow.total;
      
      // 构建查询
      const query = `
        SELECT id, content, metadata, knowledge_tags, created_at, updated_at
        FROM problems
        ${whereClause}
        ORDER BY ${orderBy} ${order}
        LIMIT ? OFFSET ?
      `;
      
      const queryParams = [...params, limit, offset];
      
      db.all(query, queryParams, (err, rows) => {
        if (err) return handleError(res, err);
        
        // 处理JSON字段
        const formattedProblems = rows.map(row => {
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
        });
        
        res.json({
          problems: formattedProblems,
          total: total
        });
      });
    });
  },

  /**
   * 获取单个题目详情
   */
  getProblemById(req, res) {
    const problemId = req.params.id;
    
    db.get(
      'SELECT id, content, metadata, knowledge_tags, created_at, updated_at FROM problems WHERE id = ?',
      [problemId],
      (err, row) => {
        if (err) return handleError(res, err);
        
        if (!row) {
          return res.status(404).json({ error: '题目不存在' });
        }
        
        // 处理JSON字段
        try {
          let content = typeof row.content === 'string' ? JSON.parse(row.content) : row.content;
          const metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
          const difficulty = metadata?.pedagogical?.difficulty_level || 3;
          
          // 确保解析字段存在
          if (content && content.evaluation && content.evaluation.solution) {
            // 复制解析字段以确保前端能正确接收
            const solution = content.evaluation.solution;

            // 判断主解析的语言并设置相应的双语字段
            if (solution.text_analysis && !solution.text_analysis_zh && !solution.text_analysis_en) {
              const mainSolution = solution.text_analysis;
              // 简单判断是否是中文：检查第一个非空白字符是否是中文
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
          
          res.json({
            id: row.id,
            content: content,
            metadata: metadata,
            knowledge_tags: typeof row.knowledge_tags === 'string' ? JSON.parse(row.knowledge_tags) : row.knowledge_tags || [],
            difficulty: difficulty,
            created_at: row.created_at,
            updated_at: row.updated_at
          });
        } catch (e) {
          console.warn(`解析JSON字段出错 (ID: ${row.id}):`, e.message);
          res.status(500).json({ error: '解析题目数据出错' });
        }
      }
    );
  },

  /**
   * 创建新题目
   */
  createProblem(req, res) {
    const { content, knowledge_tags, difficulty, source, category, year } = req.body;
    
    // 验证必要字段
    if (!content || !content.core || !content.core.stem || !content.evaluation) {
      return res.status(400).json({ error: '题目结构不完整' });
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
    
    // 计算知识点hash
    const hash = crypto.createHash('md5').update(JSON.stringify(content.core.stem)).digest('hex');
    
    // 插入数据库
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
        if (err) return handleError(res, err);
        
        res.status(201).json({
          id: problemId,
          content,
          metadata,
          knowledge_tags: knowledge_tags || [],
          difficulty: difficulty || 3,
          message: '题目创建成功'
        });
      }
    );
  },

  /**
   * 更新题目
   */
  updateProblem(req, res) {
    const problemId = req.params.id;
    const { content, knowledge_tags, difficulty, source, year } = req.body;
    
    // 验证必要字段
    if (!content || !content.core || !content.core.stem || !content.evaluation) {
      return res.status(400).json({ error: '题目结构不完整' });
    }
    
    // 先检查题目是否存在
    db.get('SELECT * FROM problems WHERE id = ?', [problemId], (err, row) => {
      if (err) return handleError(res, err);
      
      if (!row) {
        return res.status(404).json({ error: '题目不存在' });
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
          JSON.stringify(knowledge_tags || row.knowledge_tags || []),
          hash,
          problemId
        ],
        function(err) {
          if (err) return handleError(res, err);
          
          if (this.changes === 0) {
            return res.status(404).json({ error: '题目不存在或未更新' });
          }
          
          res.json({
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
  },

  /**
   * 删除题目
   */
  deleteProblem(req, res) {
    const problemId = req.params.id;
    
    db.run('DELETE FROM problems WHERE id = ?', [problemId], function(err) {
      if (err) return handleError(res, err);
      
      if (this.changes === 0) {
        return res.status(404).json({ error: '删除失败，题目不存在' });
      }
      
      res.json({
        id: problemId,
        message: '题目删除成功'
      });
    });
  },

  /**
   * 批量获取题目
   */
  getBatchProblems(req, res) {
    const { ids } = req.body;
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: '请提供有效的题目ID数组' });
    }
    
    // 限制批量请求数量
    if (ids.length > 50) {
      return res.status(400).json({ error: '批量请求不能超过50个题目' });
    }
    
    // 构建参数
    const placeholders = ids.map(() => '?').join(',');
    
    db.all(
      `SELECT id, content, metadata, knowledge_tags, created_at, updated_at 
       FROM problems 
       WHERE id IN (${placeholders})`,
      ids,
      (err, rows) => {
        if (err) return handleError(res, err);
        
        // 处理JSON字段
        const formattedProblems = rows.map(row => {
          try {
            const metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
            const difficulty = metadata?.pedagogical?.difficulty_level || 3;
            
            return {
              id: row.id,
              content: typeof row.content === 'string' ? JSON.parse(row.content) : row.content,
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
        });
        
        res.json(formattedProblems);
      }
    );
  },

  /**
   * 获取所有知识点标签
   */
  getProblemTags(req, res) {
    db.all('SELECT DISTINCT knowledge_tags FROM problems', (err, rows) => {
      if (err) return handleError(res, err);
      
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
      
      res.json(Array.from(allTags));
    });
  },

  /**
   * 基于旧ID获取题目（向后兼容）
   */
  getLegacyProblem(req, res) {
    const legacyId = req.params.id;
    const type = req.query.type || 'mock'; // 默认为模拟问题类型
    
    // 从ID映射表获取新ID
    db.get(
      'SELECT new_id FROM problem_id_mappings WHERE old_id = ? AND type = ?',
      [legacyId, type],
      (err, row) => {
        if (err) return handleError(res, err);
        
        if (!row || !row.new_id) {
          return res.status(404).json({ error: '找不到对应的题目' });
        }
        
        // 使用新ID获取题目
        db.get(
          'SELECT id, content, metadata, knowledge_tags, created_at, updated_at FROM problems WHERE id = ?',
          [row.new_id],
          (err, problemRow) => {
            if (err) return handleError(res, err);
            
            if (!problemRow) {
              return res.status(404).json({ error: '题目不存在' });
            }
            
            // 处理JSON字段
            try {
              const metadata = typeof problemRow.metadata === 'string' ? JSON.parse(problemRow.metadata) : problemRow.metadata;
              const difficulty = metadata?.pedagogical?.difficulty_level || 3;
              
              res.json({
                id: legacyId, // 返回旧ID以保持兼容性
                legacy_id: legacyId,
                new_id: problemRow.id,
                content: typeof problemRow.content === 'string' ? JSON.parse(problemRow.content) : problemRow.content,
                metadata: metadata,
                knowledge_tags: typeof problemRow.knowledge_tags === 'string' ? JSON.parse(problemRow.knowledge_tags) : problemRow.knowledge_tags || [],
                difficulty: difficulty,
                created_at: problemRow.created_at,
                updated_at: problemRow.updated_at
              });
            } catch (e) {
              console.warn(`解析JSON字段出错 (ID: ${problemRow.id}):`, e.message);
              res.status(500).json({ error: '解析题目数据出错' });
            }
          }
        );
      }
    );
  }
};

module.exports = problemsController;