/**
 * 竞赛控制器 - 处理与竞赛相关的所有业务逻辑
 */
const { CompetitionRepository } = require('../data/repositories');

/**
 * 通用错误处理函数
 */
const handleError = (res, err, status = 500) => {
  console.error('数据库错误:', err);
  return res.status(status).json({ error: err.message });
};

const competitionController = {
  /**
   * 获取竞赛数量
   */
  async getCompetitionsCount(req, res) {
    try {
      const count = await CompetitionRepository.getCompetitionsCount();
      res.json({ count });
    } catch (err) {
      handleError(res, err);
    }
  },

  /**
   * 获取竞赛列表 (带描述信息)
   */
  async getCompetitionsList(req, res) {
    try {
      const langCode = req.query.lang || 'all';
      const competitions = await CompetitionRepository.getCompetitionsList(langCode);
      res.json(competitions);
    } catch (err) {
      handleError(res, err);
    }
  },

  /**
   * 根据abbreviation获取竞赛详情
   */
  async getCompetitionDetail(req, res) {
    try {
      const { abbr } = req.query;
      if (!abbr) {
        return res.status(400).json({ error: '缺少abbr参数' });
      }

      const competition = await CompetitionRepository.getCompetitionByAbbreviation(abbr);
      if (!competition) {
        return res.status(404).json({ error: '竞赛未找到' });
      }
      
      res.json(competition);
    } catch (err) {
      handleError(res, err);
    }
  },

  /**
   * 创建新竞赛
   */
  async createCompetition(req, res) {
    try {
      const { abbreviation, country, details } = req.body;
      
      if (!abbreviation || !country || !details) {
        return res.status(400).json({ error: '缺少必要参数' });
      }
      
      const competition = await CompetitionRepository.createCompetition(abbreviation, country, details);
      res.status(201).json(competition);
    } catch (err) {
      if (err.message.includes('竞赛缩写已存在')) {
        return handleError(res, err, 409);
      }
      handleError(res, err);
    }
  },

  /**
   * 更新竞赛信息
   */
  async updateCompetition(req, res) {
    try {
      const competitionId = req.params.id;
      const { abbreviation, country, details } = req.body;
      
      if (!abbreviation && !country && (!details || Object.keys(details).length === 0)) {
        return res.status(400).json({ error: '未提供任何更新内容' });
      }
      
      const result = await CompetitionRepository.updateCompetition(competitionId, { abbreviation, country, details });
      res.json({ success: true, id: competitionId });
    } catch (err) {
      if (err.message.includes('竞赛缩写已存在')) {
        return handleError(res, err, 409);
      }
      handleError(res, err);
    }
  },

  /**
   * 删除竞赛
   */
  async deleteCompetition(req, res) {
    try {
      const competitionId = req.params.id;
      const result = await CompetitionRepository.deleteCompetition(competitionId);
      
      if (result.changes === 0) {
        return res.status(404).json({ error: '竞赛不存在' });
      }
      
      res.json({ success: true, message: '竞赛已删除' });
    } catch (err) {
      handleError(res, err);
    }
  },

  /**
   * 添加竞赛评分规则
   */
  async addCompetitionRule(req, res) {
    try {
      const competitionId = req.params.id;
      const { year, question_scores, metadata } = req.body;
      
      if (!year || !question_scores) {
        return res.status(400).json({ error: '缺少必要参数' });
      }
      
      const rule = await CompetitionRepository.addCompetitionRule(competitionId, year, question_scores, metadata);
      res.status(201).json({ 
        id: rule.id, 
        competition_id: competitionId, 
        year: year
      });
    } catch (err) {
      if (err.message.includes('该年份的规则已存在')) {
        return handleError(res, err, 409);
      }
      handleError(res, err);
    }
  },

  /**
   * 获取竞赛评分规则
   */
  async getCompetitionRules(req, res) {
    try {
      const competitionId = req.params.id;
      const year = req.query.year; // 可选参数，按年份筛选
      
      const rules = await CompetitionRepository.getCompetitionRules(competitionId, year);
      res.json(rules);
    } catch (err) {
      handleError(res, err);
    }
  },

  /**
   * 更新竞赛评分规则
   */
  async updateCompetitionRule(req, res) {
    try {
      const { competitionId, ruleId } = req.params;
      const { year, question_scores, metadata } = req.body;
      
      if (!year && !question_scores && metadata === undefined) {
        return res.status(400).json({ error: '未提供任何更新内容' });
      }
      
      const result = await CompetitionRepository.updateCompetitionRule(ruleId, competitionId, { year, question_scores, metadata });
      
      if (result.changes === 0) {
        return res.status(404).json({ error: '规则不存在或不属于该竞赛' });
      }
      
      res.json({ success: true, id: ruleId });
    } catch (err) {
      if (err.message.includes('该年份的规则已存在')) {
        return handleError(res, err, 409);
      }
      handleError(res, err);
    }
  },

  /**
   * 删除竞赛评分规则
   */
  async deleteCompetitionRule(req, res) {
    try {
      const { competitionId, ruleId } = req.params;
      
      const result = await CompetitionRepository.deleteCompetitionRule(ruleId, competitionId);
      
      if (result.changes === 0) {
        return res.status(404).json({ error: '规则不存在或不属于该竞赛' });
      }
      
      res.json({ success: true, message: '规则已删除' });
    } catch (err) {
      handleError(res, err);
    }
  }
};

module.exports = competitionController;