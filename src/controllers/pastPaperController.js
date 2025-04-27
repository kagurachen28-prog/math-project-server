/**
 * 试卷控制器 - 处理所有与试卷相关的业务逻辑
 */
const pastPaperRepository = require('../data/repositories/pastPaperRepository');
const competitionRepository = require('../data/repositories/competitionRepository');

const pastPaperController = {
  /**
   * 获取所有可用年份
   */
  async getYears(req, res) {
    try {
      const years = await pastPaperRepository.getYears();
      res.json(years);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
  
  /**
   * 获取试卷列表
   */
  async getPapersList(req, res) {
    try {
      const { year, competitionId } = req.query;
      const papers = await pastPaperRepository.getPapers({ year, competitionId });
      res.json(papers);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
  
  /**
   * 获取特定试卷的详细信息及其所有题目
   */
  async getPaperDetail(req, res) {
    try {
      const { paperId } = req.query;
      if (!paperId) {
        return res.status(400).json({ error: 'paperId parameter is required' });
      }
      
      const paperDetail = await pastPaperRepository.getPaperDetail(paperId);
      if (!paperDetail) {
        return res.status(404).json({ error: 'Paper not found' });
      }
      
      res.json(paperDetail);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
  
  /**
   * 提交用户的历年试卷答案
   */
  async submitPaperAnswers(req, res) {
    try {
      const { paperId, answers } = req.body;
      
      if (!paperId || !answers || !Array.isArray(answers)) {
        return res.status(400).json({ error: 'Invalid submission data' });
      }
      
      if (!req.user || !req.user.id) {
        return res.status(401).json({ error: 'User not authenticated' });
      }
      
      // 获取试卷的所有题目和正确答案
      const problems = await pastPaperRepository.getPaperProblems(paperId);
      
      if (problems.length === 0) {
        return res.status(404).json({ error: 'Paper not found or has no problems' });
      }
      
      // 计算得分
      let score = 0;
      let totalPoints = 0;
      
      // 映射答案到题目ID
      const userAnswers = {};
      answers.forEach(ans => {
        userAnswers[ans.problemId] = ans.answer;
      });
      
      // 计算得分
      problems.forEach(problem => {
        totalPoints += problem.points;
        if (userAnswers[problem.id] === problem.answer) {
          score += problem.points;
        }
      });
      
      // 将做题记录保存到数据库
      const result = await pastPaperRepository.saveUserAttempt(
        req.user.id, 
        paperId, 
        answers, 
        score, 
        totalPoints
      );
      
      res.json({
        success: true,
        attemptId: result.attemptId,
        score,
        totalPoints
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
  
  /**
   * 获取用户的历年试卷做题历史
   */
  async getPaperHistory(req, res) {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ error: 'User not authenticated' });
      }
      
      const history = await pastPaperRepository.getUserPaperHistory(req.user.id);
      res.json(history);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
  
  /**
   * 获取特定做题记录的详细结果
   */
  async getPaperResult(req, res) {
    try {
      const { attemptId } = req.params;
      
      if (!req.user || !req.user.id) {
        return res.status(401).json({ error: 'User not authenticated' });
      }
      
      if (!attemptId) {
        return res.status(400).json({ error: 'attemptId parameter is required' });
      }
      
      const attemptDetail = await pastPaperRepository.getUserAttemptDetail(attemptId, req.user.id);
      
      if (!attemptDetail) {
        return res.status(404).json({ error: 'Attempt not found or unauthorized' });
      }
      
      res.json(attemptDetail);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
  
  /**
   * 获取特定竞赛和年份的所有试卷
   */
  async getPapersByCompetitionAndYear(req, res) {
    try {
      const { competitionId, year } = req.query;
      
      if (!competitionId) {
        return res.status(400).json({ error: 'competitionId parameter is required' });
      }
      
      if (!year) {
        return res.status(400).json({ error: 'year parameter is required' });
      }
      
      // 请求竞赛信息
      const competition = await competitionRepository.getCompetition(competitionId);
      
      if (!competition) {
        return res.status(404).json({ error: 'Competition not found' });
      }
      
      // 获取试卷列表
      const papers = await pastPaperRepository.getPapersByCompetitionAndYear(competitionId, year);
      
      // 构建响应
      res.json({
        competition,
        year,
        papers
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
};

module.exports = pastPaperController;