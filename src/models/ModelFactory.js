/**
 * Model Factory
 * 
 * This class provides a standardized way to create model instances
 * across the application, ensuring consistent validation and database access.
 */

const ExamModelValidated = require('./ExamModelValidated');
const UserModel = require('./UserModel');
const ProblemModel = require('./ProblemModel');
const CompetitionModel = require('./CompetitionModel');
const KnowledgePointModel = require('./KnowledgePointModel');

class ModelFactory {
  /**
   * Get a model instance by type
   * 
   * @param {string} modelType - The type of model to create
   * @param {Object} options - Additional options for model creation
   * @returns {Object} Model instance
   */
  static getModel(modelType, options = {}) {
    switch (modelType) {
      case 'exam':
        return new ExamModelValidated(options.examType || 'official');
        
      case 'user':
        return new UserModel();
        
      case 'problem':
        return new ProblemModel();
        
      case 'competition':
        return new CompetitionModel();
        
      case 'knowledgePoint':
        return new KnowledgePointModel();
        
      default:
        throw new Error(`Unknown model type: ${modelType}`);
    }
  }
  
  /**
   * Get a validated exam model instance
   * 
   * @param {string} examType - The type of exam ('official', 'mock', 'ai_generated')
   * @returns {ExamModelValidated} Exam model instance
   */
  static getExamModel(examType = 'official') {
    return new ExamModelValidated(examType);
  }
  
  /**
   * Get a user model instance
   * 
   * @returns {UserModel} User model instance
   */
  static getUserModel() {
    return new UserModel();
  }
  
  /**
   * Get a problem model instance
   * 
   * @returns {ProblemModel} Problem model instance
   */
  static getProblemModel() {
    return new ProblemModel();
  }
  
  /**
   * Get a competition model instance
   * 
   * @returns {CompetitionModel} Competition model instance
   */
  static getCompetitionModel() {
    return new CompetitionModel();
  }
  
  /**
   * Get a knowledge point model instance
   * 
   * @returns {KnowledgePointModel} KnowledgePoint model instance
   */
  static getKnowledgePointModel() {
    return new KnowledgePointModel();
  }
}

module.exports = ModelFactory;