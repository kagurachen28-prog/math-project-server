/**
 * 知识点数据仓库类
 * 处理与知识点相关的所有数据库操作
 */
const BaseRepository = require('./BaseRepository');

class KnowledgeRepository extends BaseRepository {
  /**
   * 获取知识点列表
   * @param {Object} filters - 筛选条件
   * @param {string} filters.category - 按类别筛选
   * @param {string} filters.subcategory - 按子类别筛选
   * @param {string} filters.language - 按语言筛选
   * @returns {Promise<Array>} - 知识点列表
   */
  async getKnowledgePoints(filters = {}) {
    // 如果指定了语言，使用JOIN查询获取多语言内容
    if (filters.language) {
      let query = `
        SELECT kp.id, kp.category_key, kp.subcategory_key, 
               kpi.title, kpi.description, kpi.detailed_description, kpi.examples,
               kp.created_at, kp.updated_at
        FROM knowledge_points kp
        LEFT JOIN knowledge_points_i18n kpi ON kp.id = kpi.knowledge_point_id AND kpi.lang_code = ?
      `;
      
      const params = [filters.language];
      const whereConditions = [];
      
      if (filters.category) {
        whereConditions.push('kp.category_key = ?');
        params.push(filters.category);
      }
      
      if (filters.subcategory) {
        whereConditions.push('kp.subcategory_key = ?');
        params.push(filters.subcategory);
      }
      
      if (whereConditions.length > 0) {
        query += ' WHERE ' + whereConditions.join(' AND ');
      }
      
      query += ' ORDER BY kp.category_key, kp.subcategory_key, kp.id';
      
      return this.all(query, params);
    } else {
      // 原有的查询逻辑（不指定语言）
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
      
      return this.all(query, params);
    }
  }

  /**
   * 获取分类和子分类列表
   * @returns {Promise<Array>} - 分类和子分类数据
   */
  async getCategoriesAndSubcategories() {
    const query = 'SELECT DISTINCT category_key, subcategory_key FROM knowledge_points ORDER BY category_key, subcategory_key';
    return this.all(query);
  }

  /**
   * 获取单个知识点详情
   * @param {number} id - 知识点ID
   * @returns {Promise<Object>} - 知识点详情
   */
  async getKnowledgePointById(id) {
    const query = 'SELECT * FROM knowledge_points WHERE id = ?';
    return this.get(query, [id]);
  }

  /**
   * 创建新知识点
   * @param {Object} knowledgePointData - 知识点数据
   * @returns {Promise<Object>} - 创建结果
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
    
    // 准备查询和参数
    const query = `
      INSERT INTO knowledge_points 
      (category_key, subcategory_key, title, content, examples, related_knowledge_points, difficulty_level, content_i18n, created_at, updated_at)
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
    
    return this.run(query, params);
  }

  /**
   * 更新知识点
   * @param {number} id - 知识点ID
   * @param {Object} knowledgePointData - 更新的知识点数据
   * @returns {Promise<Object>} - 更新结果
   */
  async updateKnowledgePoint(id, knowledgePointData) {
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
      params.push(typeof knowledgePointData.content_i18n === 'object' ? 
        JSON.stringify(knowledgePointData.content_i18n) : knowledgePointData.content_i18n);
    }
    
    // 更新时间
    updateFields.push('updated_at = datetime("now")');
    
    if (updateFields.length === 0) {
      return { changes: 0 };
    }
    
    // 构建更新查询
    const query = `UPDATE knowledge_points SET ${updateFields.join(', ')} WHERE id = ?`;
    params.push(id);
    
    return this.run(query, params);
  }

  /**
   * 获取随机知识点（包含examples字段）
   * @param {number} count - 要获取的随机知识点数量
   * @param {string} language - 语言代码
   * @returns {Promise<Array>} - 随机知识点列表
   */
  async getRandomKnowledgePointsWithExamples(count = 100, language = 'zh') {
    const query = `
      SELECT kp.id, kp.category_key, kp.subcategory_key, 
             kpi.title, kpi.description, kpi.detailed_description, kpi.examples,
             kp.created_at, kp.updated_at
      FROM knowledge_points kp
      LEFT JOIN knowledge_points_i18n kpi ON kp.id = kpi.knowledge_point_id AND kpi.lang_code = ?
      WHERE kpi.examples IS NOT NULL AND kpi.examples != '' AND kpi.examples != '[]'
      ORDER BY RANDOM()
      LIMIT ?
    `;
    
    return this.all(query, [language, count]);
  }

  /**
   * 更新特定语言的知识点内容
   * @param {number} id - 知识点ID
   * @param {string} language - 语言代码
   * @param {Object} languageContent - 该语言的内容
   * @returns {Promise<Object>} - 更新结果
   */
  async updateKnowledgePointLanguage(id, language, languageContent) {
    // 先获取当前知识点
    const point = await this.getKnowledgePointById(id);
    if (!point) {
      throw new Error('知识点不存在');
    }
    
    // 处理多语言内容
    let contentI18n = {};
    
    // 解析现有多语言内容
    if (point.content_i18n) {
      contentI18n = typeof point.content_i18n === 'string' 
        ? JSON.parse(point.content_i18n) 
        : point.content_i18n;
    }
    
    // 更新指定语言
    contentI18n[language] = languageContent;
    
    // 更新知识点
    return this.updateKnowledgePoint(id, {
      content_i18n: contentI18n
    });
  }

  /**
   * 删除知识点
   * @param {number} id - 知识点ID
   * @returns {Promise<Object>} - 删除结果
   */
  async deleteKnowledgePoint(id) {
    const query = 'DELETE FROM knowledge_points WHERE id = ?';
    return this.run(query, [id]);
  }

  /**
   * 搜索知识点
   * @param {string} keyword - 搜索关键词
   * @returns {Promise<Array>} - 搜索结果
   */
  async searchKnowledgePoints(keyword) {
    if (!keyword || keyword.trim() === '') {
      return this.getKnowledgePoints();
    }
    
    const searchTerm = `%${keyword}%`;
    
    const query = `
      SELECT * FROM knowledge_points 
      WHERE title LIKE ? OR content LIKE ? OR category_key LIKE ? OR subcategory_key LIKE ?
      ORDER BY category_key, subcategory_key, id
    `;
    
    return this.all(query, [searchTerm, searchTerm, searchTerm, searchTerm]);
  }
}

module.exports = new KnowledgeRepository();