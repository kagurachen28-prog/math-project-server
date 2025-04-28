/**
 * 知识点服务 - 处理知识点相关的核心业务逻辑
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

/**
 * 知识点服务类 - 提供知识点相关的业务逻辑服务
 */
class KnowledgeService {
  /**
   * 获取知识点列表
   * @param {Object} filters - 筛选条件
   * @param {string} filters.category - 按类别筛选
   * @param {string} filters.subcategory - 按子类别筛选
   * @param {string} filters.language - 按语言筛选
   * @returns {Promise<Array>} 知识点列表
   */
  async getKnowledgePoints(filters = {}) {
    return new Promise((resolve, reject) => {
      let query = 'SELECT * FROM knowledge_points';
      const params = [];
      const whereConditions = [];
      
      // 应用筛选条件
      if (filters.category) {
        whereConditions.push('category_key = ?');
        params.push(filters.category);
      }
      
      if (filters.subcategory) {
        whereConditions.push('subcategory_key = ?');
        params.push(filters.subcategory);
      }
      
      if (whereConditions.length > 0) {
        query += ' WHERE ' + whereConditions.join(' AND ');
      }
      
      query += ' ORDER BY category_key, subcategory_key, id';
      
      db.all(query, params, (err, rows) => {
        if (err) {
          console.error('获取知识点列表错误:', err);
          return reject(err);
        }
        
        // 如果指定了语言，过滤多语言内容
        if (filters.language) {
          rows = this.filterKnowledgePointsByLanguage(rows, filters.language);
        }
        
        resolve(rows);
      });
    });
  }
  
  /**
   * 按语言过滤知识点
   * @param {Array} knowledgePoints - 知识点列表
   * @param {string} language - 目标语言
   * @returns {Array} 过滤后的知识点
   * @private
   */
  filterKnowledgePointsByLanguage(knowledgePoints, language) {
    return knowledgePoints.map(point => {
      // 如果没有多语言内容，直接返回原始数据
      if (!point.content_i18n) {
        return point;
      }
      
      try {
        // 解析多语言内容
        const contentI18n = typeof point.content_i18n === 'string' 
          ? JSON.parse(point.content_i18n) 
          : point.content_i18n;
        
        // 获取指定语言的内容
        if (contentI18n[language]) {
          const filteredPoint = { ...point };
          Object.assign(filteredPoint, contentI18n[language]);
          return filteredPoint;
        }
      } catch (e) {
        console.warn('解析多语言内容出错:', e);
      }
      
      return point;
    });
  }
  
  /**
   * 获取分类和子分类列表
   * @returns {Promise<Object>} 分类和子分类数据
   */
  async getCategoriesAndSubcategories() {
    return new Promise((resolve, reject) => {
      db.all('SELECT DISTINCT category_key, subcategory_key FROM knowledge_points ORDER BY category_key, subcategory_key', (err, rows) => {
        if (err) {
          console.error('获取分类列表错误:', err);
          return reject(err);
        }
        
        // 组织分类数据结构
        const categories = {};
        rows.forEach(row => {
          if (!categories[row.category_key]) {
            categories[row.category_key] = [];
          }
          
          if (row.subcategory_key && !categories[row.category_key].includes(row.subcategory_key)) {
            categories[row.category_key].push(row.subcategory_key);
          }
        });
        
        resolve(categories);
      });
    });
  }
  
  /**
   * 获取单个知识点详情
   * @param {number} id - 知识点ID
   * @param {string} language - 目标语言 (可选)
   * @returns {Promise<Object>} 知识点详情
   */
  async getKnowledgePointById(id, language = null) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM knowledge_points WHERE id = ?', [id], (err, row) => {
        if (err) {
          console.error('获取知识点详情错误:', err);
          return reject(err);
        }
        
        if (!row) {
          return reject(new Error('知识点不存在'));
        }
        
        // 处理多语言内容
        if (language && row.content_i18n) {
          try {
            const contentI18n = typeof row.content_i18n === 'string' 
              ? JSON.parse(row.content_i18n) 
              : row.content_i18n;
              
            if (contentI18n[language]) {
              Object.assign(row, contentI18n[language]);
            }
          } catch (e) {
            console.warn('解析多语言内容出错:', e);
          }
        }
        
        resolve(row);
      });
    });
  }
  
  /**
   * 创建新知识点
   * @param {Object} knowledgePointData - 知识点数据
   * @returns {Promise<Object>} 创建的知识点
   */
  async createKnowledgePoint(knowledgePointData) {
    const { 
      category, 
      subcategory, 
      title, 
      content, 
      examples, 
      related_knowledge_points, 
      difficulty_level,
      content_i18n 
    } = knowledgePointData;
    
    // 验证必填字段
    if (!category || !title || !content) {
      throw new Error('分类、标题和内容为必填项');
    }
    
    // 准备查询和参数
    const query = `
      INSERT INTO knowledge_points 
      (category, subcategory, title, content, examples, related_knowledge_points, difficulty_level, content_i18n, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `;
    
    const params = [
      category,
      subcategory || null,
      title,
      content,
      examples || null,
      related_knowledge_points ? JSON.stringify(related_knowledge_points) : null,
      difficulty_level || 1,
      content_i18n ? JSON.stringify(content_i18n) : null
    ];
    
    return new Promise((resolve, reject) => {
      db.run(query, params, function(err) {
        if (err) {
          console.error('创建知识点错误:', err);
          return reject(err);
        }
        
        // 获取创建的知识点
        db.get('SELECT * FROM knowledge_points WHERE id = ?', [this.lastID], (err, row) => {
          if (err) {
            console.error('获取新创建的知识点错误:', err);
            return reject(err);
          }
          
          resolve({
            ...row,
            message: '知识点创建成功'
          });
        });
      });
    });
  }
  
  /**
   * 更新知识点
   * @param {number} id - 知识点ID
   * @param {Object} knowledgePointData - 更新的知识点数据
   * @returns {Promise<Object>} 更新后的知识点
   */
  async updateKnowledgePoint(id, knowledgePointData) {
    // 检查知识点是否存在
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM knowledge_points WHERE id = ?', [id], (err, existingPoint) => {
        if (err) {
          console.error('检查知识点存在错误:', err);
          return reject(err);
        }
        
        if (!existingPoint) {
          return reject(new Error('知识点不存在'));
        }
        
        // 准备更新字段
        const updateFields = [];
        const params = [];
        
        // 只更新提供的字段
        if (knowledgePointData.category !== undefined) {
          updateFields.push('category_key = ?');
          params.push(knowledgePointData.category);
        }
        
        if (knowledgePointData.subcategory !== undefined) {
          updateFields.push('subcategory_key = ?');
          params.push(knowledgePointData.subcategory || null);
        }
        
        if (knowledgePointData.title !== undefined) {
          updateFields.push('title = ?');
          params.push(knowledgePointData.title);
        }
        
        if (knowledgePointData.content !== undefined) {
          updateFields.push('content = ?');
          params.push(knowledgePointData.content);
        }
        
        if (knowledgePointData.examples !== undefined) {
          updateFields.push('examples = ?');
          params.push(knowledgePointData.examples || null);
        }
        
        if (knowledgePointData.related_knowledge_points !== undefined) {
          updateFields.push('related_knowledge_points = ?');
          params.push(knowledgePointData.related_knowledge_points ? 
            JSON.stringify(knowledgePointData.related_knowledge_points) : null);
        }
        
        if (knowledgePointData.difficulty_level !== undefined) {
          updateFields.push('difficulty_level = ?');
          params.push(knowledgePointData.difficulty_level);
        }
        
        if (knowledgePointData.content_i18n !== undefined) {
          updateFields.push('content_i18n = ?');
          
          // 如果提供的是新的多语言内容，直接使用
          if (typeof knowledgePointData.content_i18n === 'object') {
            params.push(JSON.stringify(knowledgePointData.content_i18n));
          } 
          // 如果提供的是单个语言的更新，则合并到现有多语言内容
          else if (knowledgePointData.language && knowledgePointData.language_content) {
            try {
              let contentI18n = {};
              
              // 解析现有多语言内容
              if (existingPoint.content_i18n) {
                contentI18n = typeof existingPoint.content_i18n === 'string' 
                  ? JSON.parse(existingPoint.content_i18n) 
                  : existingPoint.content_i18n;
              }
              
              // 更新指定语言
              contentI18n[knowledgePointData.language] = knowledgePointData.language_content;
              params.push(JSON.stringify(contentI18n));
            } catch (e) {
              console.error('处理多语言内容错误:', e);
              return reject(e);
            }
          } else {
            params.push(null);
          }
        }
        
        // 更新时间
        updateFields.push('updated_at = datetime("now")');
        
        // 如果没有需要更新的字段
        if (updateFields.length === 0) {
          return reject(new Error('没有提供需要更新的字段'));
        }
        
        // 构建更新查询
        const query = `UPDATE knowledge_points SET ${updateFields.join(', ')} WHERE id = ?`;
        params.push(id);
        
        // 执行更新
        db.run(query, params, function(err) {
          if (err) {
            console.error('更新知识点错误:', err);
            return reject(err);
          }
          
          if (this.changes === 0) {
            return reject(new Error('知识点更新失败'));
          }
          
          // 获取更新后的知识点
          db.get('SELECT * FROM knowledge_points WHERE id = ?', [id], (err, updatedPoint) => {
            if (err) {
              console.error('获取更新后的知识点错误:', err);
              return reject(err);
            }
            
            resolve({
              ...updatedPoint,
              message: '知识点更新成功'
            });
          });
        });
      });
    });
  }
  
  /**
   * 删除知识点
   * @param {number} id - 知识点ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteKnowledgePoint(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM knowledge_points WHERE id = ?', [id], function(err) {
        if (err) {
          console.error('删除知识点错误:', err);
          return reject(err);
        }
        
        if (this.changes === 0) {
          return reject(new Error('知识点不存在'));
        }
        
        resolve({
          id,
          message: '知识点删除成功'
        });
      });
    });
  }
  
  /**
   * 搜索知识点
   * @param {string} keyword - 搜索关键词
   * @param {string} language - 目标语言 (可选)
   * @returns {Promise<Array>} 搜索结果
   */
  async searchKnowledgePoints(keyword, language = null) {
    if (!keyword || keyword.trim() === '') {
      return this.getKnowledgePoints({ language });
    }
    
    const searchTerm = `%${keyword}%`;
    
    return new Promise((resolve, reject) => {
      const query = `
        SELECT * FROM knowledge_points 
        WHERE title LIKE ? OR content LIKE ? OR category_key LIKE ? OR subcategory_key LIKE ?
        ORDER BY category_key, subcategory_key, id
      `;
      
      db.all(query, [searchTerm, searchTerm, searchTerm, searchTerm], (err, rows) => {
        if (err) {
          console.error('搜索知识点错误:', err);
          return reject(err);
        }
        
        // 过滤语言
        if (language) {
          rows = this.filterKnowledgePointsByLanguage(rows, language);
        }
        
        resolve(rows);
      });
    });
  }
  
  /**
   * 获取推荐知识点
   * @param {number} id - 当前知识点ID
   * @param {number} limit - 推荐数量限制
   * @returns {Promise<Array>} 推荐知识点列表
   */
  async getRecommendedKnowledgePoints(id, limit = 5) {
    return new Promise((resolve, reject) => {
      // 先获取当前知识点
      db.get('SELECT * FROM knowledge_points WHERE id = ?', [id], (err, currentPoint) => {
        if (err) {
          console.error('获取当前知识点错误:', err);
          return reject(err);
        }
        
        if (!currentPoint) {
          return reject(new Error('知识点不存在'));
        }
        
        // 查找相关知识点
        let relatedIds = [];
        try {
          if (currentPoint.related_knowledge_points) {
            relatedIds = JSON.parse(currentPoint.related_knowledge_points);
          }
        } catch (e) {
          console.warn('解析相关知识点错误:', e);
        }
        
        if (relatedIds.length > 0) {
          // 如果有明确的相关知识点，优先使用
          const placeholders = relatedIds.map(() => '?').join(',');
          db.all(`SELECT * FROM knowledge_points WHERE id IN (${placeholders}) LIMIT ?`, 
            [...relatedIds, limit], (err, recommendations) => {
              if (err) {
                console.error('获取推荐知识点错误:', err);
                return reject(err);
              }
              
              resolve(recommendations);
            });
        } else {
          // 否则根据相同分类推荐
          db.all(`
            SELECT * FROM knowledge_points 
            WHERE id != ? AND category_key = ? 
            ORDER BY RANDOM() LIMIT ?
          `, [id, currentPoint.category_key, limit], (err, recommendations) => {
            if (err) {
              console.error('获取推荐知识点错误:', err);
              return reject(err);
            }
            
            resolve(recommendations);
          });
        }
      });
    });
  }
}

module.exports = new KnowledgeService();