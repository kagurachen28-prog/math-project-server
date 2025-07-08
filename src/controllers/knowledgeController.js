/**
 * 知识点控制器 - 处理知识点相关的HTTP请求
 */
const knowledgeService = require('../services/knowledgeService');

/**
 * 安全解析JSON字符串 - 与knowledgeService中的实现保持一致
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
 * 知识点控制器 - 处理所有与知识点相关的API端点
 */
const knowledgeController = {
  /**
   * 获取知识点列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getKnowledgePoints(req, res) {
    try {
      // 获取筛选参数
      const filters = {
        category: req.query.category,
        subcategory: req.query.subcategory,
        language: req.query.language
      };
      
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      
      res.json(knowledgePoints);
    } catch (error) {
      console.error('获取知识点列表错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取知识点数量
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getKnowledgePointsCount(req, res) {
    try {
      // 获取筛选参数
      const filters = {
        category: req.query.category,
        subcategory: req.query.subcategory
      };
      
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      res.json({ count: knowledgePoints.length });
    } catch (error) {
      console.error('获取知识点数量错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取分类数量
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getCategoryCount(req, res) {
    try {
      const categories = await knowledgeService.getCategoriesAndSubcategories();
      res.json({ count: Object.keys(categories).length });
    } catch (error) {
      console.error('获取分类数量错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取分类列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getCategoryList(req, res) {
    try {
      const categories = await knowledgeService.getCategoriesAndSubcategories();
      res.json(Object.keys(categories));
    } catch (error) {
      console.error('获取分类列表错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取子分类数量
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSubcategoryCount(req, res) {
    const category = req.query.category;
    
    if (!category) {
      return res.status(400).json({ error: '必须提供分类参数' });
    }
    
    try {
      const categories = await knowledgeService.getCategoriesAndSubcategories();
      
      if (!categories[category]) {
        return res.status(404).json({ error: '分类不存在' });
      }
      
      res.json({ count: categories[category].length });
    } catch (error) {
      console.error('获取子分类数量错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取子分类列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getSubcategoryList(req, res) {
    const category = req.query.category;
    
    if (!category) {
      return res.status(400).json({ error: '必须提供分类参数' });
    }
    
    try {
      const categories = await knowledgeService.getCategoriesAndSubcategories();
      
      if (!categories[category]) {
        return res.status(404).json({ error: '分类不存在' });
      }
      
      res.json(categories[category]);
    } catch (error) {
      console.error('获取子分类列表错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取公式数量
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getFormulaCount(req, res) {
    const category = req.query.category;
    const subcategory = req.query.subcategory;
    
    try {
      // 获取筛选器
      const filters = {
        category,
        subcategory
      };
      
      // 这里假设公式是具有特定标记的知识点
      // 实际实现可能需要根据您的数据结构调整
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      const formulas = knowledgePoints.filter(point => 
        point.title && point.title.includes('公式'));
      
      res.json({ count: formulas.length });
    } catch (error) {
      console.error('获取公式数量错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取公式列表
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getFormulaList(req, res) {
    // 从路径参数或查询参数中获取分类
    const category = req.params.category || req.query.category;
    const subcategory = req.query.subcategory;
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 10;
    const offset = req.query.offset ? parseInt(req.query.offset, 10) : 0;
    // 语言参数可能来自req.query.lang或req.query.locale
    const lang = req.query.lang || req.query.locale || 'en';
    
    try {
      // 获取筛选器
      const filters = {
        category,
        subcategory,
        language: lang // 增加语言筛选
      };
      
      // 获取所有匹配的知识点
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      
      // 修复数据映射，确保每个字段都有值
      const formulas = knowledgePoints.map(point => {
        // 检查是否有内容字段，优先使用description或content
        let description = '';
        if (point.description) {
          description = point.description;
        } else if (point.content) {
          description = point.content;
        }
        
        // 返回精简的数据结构，只包含列表页需要的字段
        return {
          id: point.id,
          title: point.title || '',
          description: description,
          // 移除detailed_description和examples字段，列表页不需要显示
          category_key: point.category_key,
          subcategory_key: point.subcategory_key
        };
      });
      
      // 计算总数
      const total = formulas.length;
      
      // 应用分页
      const paginatedFormulas = formulas.slice(offset, offset + limit);
      
      // 返回符合客户端期望的响应格式
      res.json({
        data: paginatedFormulas,
        total: total
      });
    } catch (error) {
      console.error('获取公式列表错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取聚合数据
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getAggregateData(req, res) {
    try {
      // 获取所有分类和子分类
      const categoriesAndSubcategories = await knowledgeService.getCategoriesAndSubcategories();
      
      // 获取所有知识点
      const allKnowledgePoints = await knowledgeService.getKnowledgePoints({});
      
      // 为每个分类计算知识点数量
      const categoryCounts = {};
      const subcategoryCounts = {};
      
      Object.keys(categoriesAndSubcategories).forEach(category => {
        // 计算每个分类的知识点数量
        categoryCounts[category] = allKnowledgePoints.filter(
          point => point.category === category
        ).length;
        
        // 初始化子分类计数
        subcategoryCounts[category] = {};
        
        // 计算每个子分类的知识点数量
        categoriesAndSubcategories[category].forEach(subcategory => {
          subcategoryCounts[category][subcategory] = allKnowledgePoints.filter(
            point => point.category === category && point.subcategory === subcategory
          ).length;
        });
      });
      
      // 组装聚合数据
      const aggregateData = {
        categories: {
          list: Object.keys(categoriesAndSubcategories),
          count: Object.keys(categoriesAndSubcategories).length,
          details: categoryCounts
        },
        subcategories: {
          details: subcategoryCounts
        },
        totalKnowledgePoints: allKnowledgePoints.length
      };
      
      res.json(aggregateData);
    } catch (error) {
      console.error('获取聚合数据错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取知识点分类
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getCategories(req, res) {
    try {
      const categories = await knowledgeService.getCategoriesAndSubcategories();
      res.json(categories);
    } catch (error) {
      console.error('获取知识点分类错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取单个知识点详情
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getKnowledgePointById(req, res) {
    const id = req.params.id;
    const language = req.query.language;
    
    try {
      const knowledgePoint = await knowledgeService.getKnowledgePointById(id, language);
      res.json(knowledgePoint);
    } catch (error) {
      console.error(`获取知识点详情错误 (ID: ${id}):`, error);
      
      if (error.message === '知识点不存在') {
        return res.status(404).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 创建新知识点
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async createKnowledgePoint(req, res) {
    try {
      const knowledgePoint = await knowledgeService.createKnowledgePoint(req.body);
      res.status(201).json(knowledgePoint);
    } catch (error) {
      console.error('创建知识点错误:', error);
      
      if (error.message.includes('必填项')) {
        return res.status(400).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 更新知识点
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async updateKnowledgePoint(req, res) {
    const id = req.params.id;
    
    try {
      const knowledgePoint = await knowledgeService.updateKnowledgePoint(id, req.body);
      res.json(knowledgePoint);
    } catch (error) {
      console.error(`更新知识点错误 (ID: ${id}):`, error);
      
      if (error.message === '知识点不存在') {
        return res.status(404).json({ error: error.message });
      } else if (error.message === '没有提供需要更新的字段') {
        return res.status(400).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取随机知识点用于测试公式渲染
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getRandomKnowledgePointsForTesting(req, res) {
    try {
      const count = req.query.count ? parseInt(req.query.count, 10) : 100;
      const language = req.query.language || req.query.lang || 'zh';
      
      // 验证参数
      if (count < 1 || count > 500) {
        return res.status(400).json({ error: '数量必须在1-500之间' });
      }
      
      const knowledgePoints = await knowledgeService.getRandomKnowledgePointsForTesting(count, language);
      
      res.json({
        success: true,
        count: knowledgePoints.length,
        language: language,
        data: knowledgePoints,
        message: `成功获取${knowledgePoints.length}个随机知识点用于测试`
      });
    } catch (error) {
      console.error('获取随机知识点错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 删除知识点
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async deleteKnowledgePoint(req, res) {
    const id = req.params.id;
    
    try {
      const result = await knowledgeService.deleteKnowledgePoint(id);
      res.json(result);
    } catch (error) {
      console.error(`删除知识点错误 (ID: ${id}):`, error);
      
      if (error.message === '知识点不存在') {
        return res.status(404).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 搜索知识点
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async searchKnowledgePoints(req, res) {
    const keyword = req.query.q || '';
    const language = req.query.language;
    
    try {
      const results = await knowledgeService.searchKnowledgePoints(keyword, language);
      res.json(results);
    } catch (error) {
      console.error('搜索知识点错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },
  
  /**
   * 获取推荐知识点
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getRecommendedKnowledgePoints(req, res) {
    const id = req.params.id;
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 5;
    
    try {
      const recommendations = await knowledgeService.getRecommendedKnowledgePoints(id, limit);
      res.json(recommendations);
    } catch (error) {
      console.error(`获取推荐知识点错误 (ID: ${id}):`, error);
      
      if (error.message === '知识点不存在') {
        return res.status(404).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 获取随机问题用于测试renderFormula
   * @param {Object} req - 请求对象
   * @param {Object} res - 响应对象
   */
  async getRandomProblemsForTesting(req, res) {
    try {
      const count = req.query.count ? parseInt(req.query.count, 10) : 100;
      
      // 验证参数
      if (count < 1 || count > 500) {
        return res.status(400).json({ error: '数量必须在1-500之间' });
      }
      
      const problems = await knowledgeService.getRandomProblemsForTesting(count);
      
      res.json({
        success: true,
        count: problems.length,
        data: problems,
        message: `成功获取${problems.length}个含有公式的随机问题用于测试`
      });
    } catch (error) {
      console.error('获取随机问题错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  }
};

module.exports = knowledgeController;