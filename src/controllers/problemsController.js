/**
 * 题目管理控制器 - 处理所有与数学题目相关的请求
 */
const problemService = require('../services/problemService');
const { ProblemRepository } = require('../data/repositories');

/**
 * 题目管理控制器 - 处理与数学题目相关的HTTP请求
 */
const problemsController = {
  /**
   * 聚合数据端点 - 一次性获取多种问题数据统计信息
   */
  async getAggregate(req, res) {
    const { type = 'all' } = req.query; // 支持筛选问题类型
    
    try {
      const aggregateData = await problemService.getAggregateData(type);
      res.json(aggregateData);
    } catch (error) {
      console.error('聚合端点错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 获取题目数量
   */
  async getProblemsCount(req, res) {
    try {
      // 使用过滤条件获取题目数量
      const result = await problemService.getProblems(req.query, 1, 0);
      res.json({ count: result.total });
    } catch (error) {
      console.error('获取题目计数错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 获取题目列表（分页）
   */
  async getProblems(req, res) {
    try {
      // Debug: Log incoming request parameters for troubleshooting
      console.log('ProblemsController.getProblems called with query:', req.query);
      
      // 解析分页参数
      const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
      const offset = req.query.offset ? parseInt(req.query.offset, 10) : 0;
      
      // 排序参数
      const orderBy = req.query.order_by || 'created_at';
      const order = req.query.order === 'asc' ? 'ASC' : 'DESC';
      
      // Debug: Log parsed pagination and sorting parameters
      console.log('Parsed parameters:', { limit, offset, orderBy, order });
      
      // 使用服务获取题目列表
      const result = await problemService.getProblems(
        req.query, // 筛选条件
        limit,
        offset,
        orderBy,
        order
      );
      
      // Debug: Log service response metadata for verification
      console.log('Service returned:', { total: result.total, problemsCount: result.problems?.length });
      
      res.json(result);
    } catch (error) {
      console.error('获取题目列表错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 获取单个题目详情
   */
  async getProblemById(req, res) {
    const problemId = req.params.id;
    
    try {
      const problem = await problemService.getProblemById(problemId);
      res.json(problem);
    } catch (error) {
      console.error(`获取题目 ${problemId} 错误:`, error);
      
      if (error.message === 'Problem not found') {
        return res.status(404).json({ error: '题目不存在' });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 创建新题目
   */
  async createProblem(req, res) {
    try {
      const problem = await problemService.createProblem(req.body);
      res.status(201).json(problem);
    } catch (error) {
      console.error('创建题目错误:', error);
      
      if (error.message === '题目结构不完整') {
        return res.status(400).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 更新题目
   */
  async updateProblem(req, res) {
    const problemId = req.params.id;
    
    try {
      const problem = await problemService.updateProblem(problemId, req.body);
      res.json(problem);
    } catch (error) {
      console.error(`更新题目 ${problemId} 错误:`, error);
      
      if (error.message === '题目结构不完整') {
        return res.status(400).json({ error: error.message });
      } else if (error.message === '题目不存在' || error.message === '题目不存在或未更新') {
        return res.status(404).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 删除题目
   */
  async deleteProblem(req, res) {
    const problemId = req.params.id;
    
    try {
      const result = await problemService.deleteProblem(problemId);
      res.json(result);
    } catch (error) {
      console.error(`删除题目 ${problemId} 错误:`, error);
      
      if (error.message === '删除失败，题目不存在') {
        return res.status(404).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 批量获取题目
   */
  async getBatchProblems(req, res) {
    try {
      const { ids } = req.body;
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: '请提供有效的题目ID数组' });
      }
      
      const problems = await problemService.getBatchProblems(ids);
      res.json(problems);
    } catch (error) {
      console.error('批量获取题目错误:', error);
      
      if (error.message.includes('批量请求不能超过')) {
        return res.status(400).json({ error: error.message });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 获取所有知识点标签
   */
  async getProblemTags(req, res) {
    try {
      // 使用仓库类获取所有知识点标签
      const tags = await ProblemRepository.getAllKnowledgeTags();
      res.json(tags);
    } catch (error) {
      console.error('获取题目标签错误:', error);
      res.status(500).json({ error: '服务器内部错误' });
    }
  },

  /**
   * 基于旧ID获取题目（向后兼容）
   */
  async getLegacyProblem(req, res) {
    const legacyId = req.params.id;
    const type = req.query.type || 'mock'; // 默认为模拟问题类型
    
    try {
      // 使用仓库类获取ID映射
      const mapping = await ProblemRepository.getProblemIdMapping(legacyId, type);
      
      if (!mapping || !mapping.new_id) {
        return res.status(404).json({ error: '找不到对应的题目' });
      }
      
      // 使用新ID获取题目
      const problem = await problemService.getProblemById(mapping.new_id);
      
      // 为保持兼容性，我们添加旧ID相关信息
      res.json({
        ...problem,
        id: legacyId, // 返回旧ID以保持兼容性
        legacy_id: legacyId,
        new_id: problem.id
      });
    } catch (error) {
      console.error(`获取旧ID题目错误 (ID: ${legacyId}):`, error);
      
      if (error.message === 'Problem not found') {
        return res.status(404).json({ error: '题目不存在' });
      }
      
      res.status(500).json({ error: '服务器内部错误' });
    }
  }
};

module.exports = problemsController;