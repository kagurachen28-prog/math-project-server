/**
 * 知识点服务 - 处理知识点相关的核心业务逻辑
 */
const { KnowledgeRepository } = require('../data/repositories');

/**
 * 安全解析JSON字符串
 * @param {string} jsonString - 要解析的JSON字符串
 * @param {Array|Object} defaultValue - 解析失败时的默认值
 * @param {number} id - 记录ID，用于调试
 * @returns {Array|Object} 解析结果或默认值
 */
function safeJsonParse(jsonString, defaultValue = [], id = 0) {
  if (!jsonString) return defaultValue;
  if (typeof jsonString !== 'string') return jsonString;

  // 如果以"以下是"开头，这不是有效的JSON
  if (jsonString.startsWith('以下是')) {
    console.warn(`ID: ${id} 的examples不是有效的JSON格式，而是纯文本`);
    return defaultValue;
  }

  try {
    // 修复常见的LaTeX转义问题
    let fixedJsonStr = jsonString;
    
    // 1. 修复 \sqrt{\1 这样的错误格式
    fixedJsonStr = fixedJsonStr.replace(/\\sqrt{\\(\d)/g, '\\\\sqrt{$1');
    
    // 2. 修复 \left(\frac 中错误的转义
    fixedJsonStr = fixedJsonStr.replace(/\\left\(/g, '\\\\left(');
    
    // 3. 修复 \right) 中错误的转义
    fixedJsonStr = fixedJsonStr.replace(/\\right\)/g, '\\\\right)');
    
    // 4. 修复 \} 错误的花括号转义
    fixedJsonStr = fixedJsonStr.replace(/\\}/g, '}');
    
    // 5. 修复 \{ 错误的花括号转义
    fixedJsonStr = fixedJsonStr.replace(/\\{/g, '{');
    
    // 6. 修复 \1, \2 等错误的数字转义
    fixedJsonStr = fixedJsonStr.replace(/\\(\d)/g, '$1');
    
    // 7. 修复 \\ 后跟非法转义字符的情况
    fixedJsonStr = fixedJsonStr.replace(/\\\\([^\\nrt"'/bfv])/g, '\\\\\\\\$1');

    return JSON.parse(fixedJsonStr);
  } catch (e) {
    console.warn(`解析examples失败，ID: ${id}`, e);
    return defaultValue;
  }
}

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
    try {
      // 获取知识点 - 由于KnowledgeRepository已经支持语言筛选，直接传递filters
      const knowledgePoints = await KnowledgeRepository.getKnowledgePoints(filters);
      
      // 不再在服务器端解析examples字段，而是将原始字符串传递给客户端
      return knowledgePoints.map(point => {
        // 标记examples字段未被解析，以便客户端知道需要解析它
        if (point.examples && typeof point.examples === 'string') {
          point._examplesNeedsParsing = true;
        }
        return point;
      });
    } catch (error) {
      console.error('获取知识点列表错误:', error);
      throw error;
    }
  }
  
  /**
   * 按语言过滤知识点
   * @param {Array} knowledgePoints - 知识点列表
   * @param {string} language - 目标语言
   * @returns {Array} 过滤后的知识点
   * @private
   */
  filterKnowledgePointsByLanguage(knowledgePoints, language) {
    // 简化实现，因为现在KnowledgeRepository.getKnowledgePoints已经支持语言筛选
    return knowledgePoints;
  }
  
  /**
   * 获取分类和子分类列表
   * @returns {Promise<Object>} 分类和子分类数据
   */
  async getCategoriesAndSubcategories() {
    try {
      // 获取所有分类和子分类
      const rows = await KnowledgeRepository.getCategoriesAndSubcategories();
      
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
      
      return categories;
    } catch (error) {
      console.error('获取分类列表错误:', error);
      throw error;
    }
  }
  
  /**
   * 获取单个知识点详情
   * @param {number} id - 知识点ID
   * @param {string} language - 目标语言 (可选)
   * @returns {Promise<Object>} 知识点详情
   */
  async getKnowledgePointById(id, language = null) {
    try {
      const row = await KnowledgeRepository.getKnowledgePointById(id);
      
      if (!row) {
        throw new Error('知识点不存在');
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
      
      // 标记examples字段未被解析，以便客户端知道需要解析它
      if (row.examples && typeof row.examples === 'string') {
        row._examplesNeedsParsing = true;
      }
      
      return row;
    } catch (error) {
      console.error('获取知识点详情错误:', error);
      throw error;
    }
  }
  
  /**
   * 创建新知识点
   * @param {Object} knowledgePointData - 知识点数据
   * @returns {Promise<Object>} 创建的知识点
   */
  async createKnowledgePoint(knowledgePointData) {
    try {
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
      
      // 创建知识点
      const result = await KnowledgeRepository.createKnowledgePoint({
        category,
        subcategory,
        title,
        content,
        examples,
        related_knowledge_points,
        difficulty_level,
        content_i18n
      });
      
      // 获取创建的知识点
      const newKnowledgePoint = await KnowledgeRepository.getKnowledgePointById(result.lastID);
      
      return {
        ...newKnowledgePoint,
        message: '知识点创建成功'
      };
    } catch (error) {
      console.error('创建知识点错误:', error);
      throw error;
    }
  }
  
  /**
   * 更新知识点
   * @param {number} id - 知识点ID
   * @param {Object} knowledgePointData - 更新的知识点数据
   * @returns {Promise<Object>} 更新后的知识点
   */
  async updateKnowledgePoint(id, knowledgePointData) {
    try {
      // 检查知识点是否存在
      const existingPoint = await KnowledgeRepository.getKnowledgePointById(id);
      
      if (!existingPoint) {
        throw new Error('知识点不存在');
      }
      
      // 处理特殊情况：更新单个语言内容
      if (knowledgePointData.language && knowledgePointData.language_content) {
        await KnowledgeRepository.updateKnowledgePointLanguage(
          id, 
          knowledgePointData.language, 
          knowledgePointData.language_content
        );
      } else {
        // 更新知识点
        const result = await KnowledgeRepository.updateKnowledgePoint(id, knowledgePointData);
        
        if (result.changes === 0) {
          throw new Error('没有提供需要更新的字段');
        }
      }
      
      // 获取更新后的知识点
      const updatedPoint = await KnowledgeRepository.getKnowledgePointById(id);
      
      return {
        ...updatedPoint,
        message: '知识点更新成功'
      };
    } catch (error) {
      console.error('更新知识点错误:', error);
      throw error;
    }
  }
  
  /**
   * 删除知识点
   * @param {number} id - 知识点ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteKnowledgePoint(id) {
    try {
      const result = await KnowledgeRepository.deleteKnowledgePoint(id);
      
      if (result.changes === 0) {
        throw new Error('知识点不存在');
      }
      
      return {
        id,
        message: '知识点删除成功'
      };
    } catch (error) {
      console.error('删除知识点错误:', error);
      throw error;
    }
  }
  
  /**
   * 搜索知识点
   * @param {string} keyword - 搜索关键词
   * @param {string} language - 目标语言 (可选)
   * @returns {Promise<Array>} 搜索结果
   */
  async searchKnowledgePoints(keyword, language = null) {
    try {
      let rows;
      
      if (!keyword || keyword.trim() === '') {
        rows = await this.getKnowledgePoints({ language });
      } else {
        rows = await KnowledgeRepository.searchKnowledgePoints(keyword);
        
        // 过滤语言
        if (language) {
          rows = this.filterKnowledgePointsByLanguage(rows, language);
        }
      }
      
      return rows;
    } catch (error) {
      console.error('搜索知识点错误:', error);
      throw error;
    }
  }
  
  /**
   * 获取推荐知识点
   * @param {number} id - 当前知识点ID
   * @param {number} limit - 推荐数量限制
   * @returns {Promise<Array>} 推荐知识点列表
   */
  async getRecommendedKnowledgePoints(id, limit = 5) {
    try {
      // 先获取当前知识点
      const currentPoint = await KnowledgeRepository.getKnowledgePointById(id);
      
      if (!currentPoint) {
        throw new Error('知识点不存在');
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
      
      let recommendations = [];
      
      if (relatedIds.length > 0) {
        // 如果有明确的相关知识点，分别获取每个并组合
        const promises = relatedIds.map(relatedId => 
          KnowledgeRepository.getKnowledgePointById(relatedId)
        );
        
        const results = await Promise.all(promises);
        recommendations = results.filter(point => point !== null).slice(0, limit);
      }
      
      // 如果没有足够的相关知识点，根据相同分类补充
      if (recommendations.length < limit) {
        // 获取同分类下的随机知识点
        const filters = { category: currentPoint.category_key };
        const categoryPoints = await KnowledgeRepository.getKnowledgePoints(filters);
        
        // 排除当前知识点和已经包含的推荐
        const additionalPoints = categoryPoints
          .filter(p => p.id !== parseInt(id) && !recommendations.some(r => r.id === p.id))
          // 随机排序并取需要的数量
          .sort(() => 0.5 - Math.random())
          .slice(0, limit - recommendations.length);
        
        recommendations = [...recommendations, ...additionalPoints];
      }
      
      return recommendations;
    } catch (error) {
      console.error('获取推荐知识点错误:', error);
      throw error;
    }
  }
}

module.exports = new KnowledgeService();