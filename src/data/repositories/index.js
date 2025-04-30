/**
 * 数据仓库层索引文件
 * 导出所有仓库类，便于其他模块使用
 */

const ExamRepository = require('./ExamRepository');
const CompetitionRepository = require('./competitionRepository');
const ProblemRepository = require('./ProblemRepository');
const UserRepository = require('./UserRepository');
const SolutionRepository = require('./SolutionRepository');
const PastPaperProblemRepository = require('./PastPaperProblemRepository');
const PastPaperRepository = require('./pastPaperRepository');
const KnowledgeRepository = require('./KnowledgeRepository');
const UserKnowledgeProgressRepository = require('./UserKnowledgeProgressRepository');
const ExamResultRepository = require('./ExamResultRepository');
const ExamTemplateRepository = require('./ExamTemplateRepository');

module.exports = {
  ExamRepository,
  CompetitionRepository,
  ProblemRepository,
  UserRepository,
  SolutionRepository,
  PastPaperProblemRepository,
  PastPaperRepository,
  KnowledgeRepository,
  UserKnowledgeProgressRepository,
  ExamResultRepository,
  ExamTemplateRepository
};