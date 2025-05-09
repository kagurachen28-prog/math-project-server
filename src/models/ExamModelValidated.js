/**
 * Validated Exam Model
 * 
 * Extends BaseModel to provide schema validation for all exam types:
 * - Official exams (competitions, standardized tests)
 * - Mock exams (practice tests)
 * - AI-generated exams (dynamically created based on templates)
 * 
 * This model ensures all exam data conforms to the defined schemas
 * before any database operations are performed.
 */

const BaseModel = require('./BaseModel');
const ExamModel = require('./ExamModel');
const db = require('../data/db');
const { ValidationError } = require('../middleware/errors/ValidationError');
const { v4: uuidv4 } = require('uuid');

class ExamModelValidated {
  constructor() {
    // Initialize models for each exam type with appropriate table and schema
    this.officialExamModel = new BaseModel('exam_official', 'official_exam_schema');
    this.mockExamModel = new BaseModel('exam_mock', 'mock_exam_schema');
    this.aiExamModel = new BaseModel('exam_ai_generated', 'ai_exam_schema');
    this.examProblemsModel = new BaseModel('exam_problems', 'exam_problems_schema');
    this.examDetailsModel = new BaseModel('exam_details', 'exam_details_schema');
  }

  /**
   * Get a list of official exams with schema validation
   * @param {Object} filters - Filter criteria
   * @returns {Promise<Array>} Array of validated exam objects
   */
  async getOfficialExams(filters = {}) {
    try {
      // Validate the filters with a dedicated schema if needed
      if (Object.keys(filters).length > 0) {
        const filterSchema = 'exam_filters_schema';
        const validation = await validateWithFriendlyErrors(filterSchema, filters, { partial: true });
        if (!validation.valid) {
          throw new ValidationError('Invalid filter parameters', validation.errors);
        }
      }
      
      // Use the existing implementation but with added validation
      return await ExamModel.getOfficialExams(filters);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to fetch official exams: ${error.message}`);
    }
  }

  /**
   * Get a single official exam by ID with validation
   * @param {string} id - Exam ID
   * @param {string} language - Preferred language (en/zh)
   * @returns {Promise<Object>} Validated exam object
   */
  async getOfficialExamById(id, language = 'en') {
    try {
      const exam = await ExamModel.getOfficialExamById(id, language);
      
      if (!exam) {
        return null;
      }
      
      // Validate the structure of the retrieved exam
      const validation = this.officialExamModel.validate(exam, { skipMissing: true });
      if (!validation.valid) {
        console.error(`Retrieved exam data doesn't match schema: ${JSON.stringify(validation.errors)}`);
        // We don't throw here because we're retrieving existing data
        // Instead, log the error and continue
      }
      
      return exam;
    } catch (error) {
      throw new Error(`Failed to get official exam: ${error.message}`);
    }
  }

  /**
   * Create a new official exam with validation
   * @param {Object} examData - Exam data
   * @returns {Promise<Object>} Created exam
   */
  async createOfficialExam(examData) {
    try {
      // Validate the exam data against schema
      const validation = this.officialExamModel.validate(examData);
      if (!validation.valid) {
        throw new ValidationError('Invalid exam data', validation.errors);
      }
      
      // If problems are included, validate each problem
      if (examData.problems && Array.isArray(examData.problems)) {
        for (const problem of examData.problems) {
          const problemValidation = this.examProblemsModel.validate({
            problem_id: problem.id,
            problem_index: problem.problem_index,
            points: problem.points
          });
          
          if (!problemValidation.valid) {
            throw new ValidationError(
              `Invalid problem data for problem ${problem.id}`, 
              problemValidation.errors
            );
          }
        }
      }
      
      // All validation passed, proceed with creation
      return await ExamModel.createOfficialExam(examData);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to create official exam: ${error.message}`);
    }
  }

  /**
   * Update an official exam with validation
   * @param {string} id - Exam ID
   * @param {Object} examData - Updated exam data
   * @returns {Promise<Object>} Updated exam
   */
  async updateOfficialExam(id, examData) {
    try {
      // Validate the exam data against schema (partial validation for updates)
      const validation = this.officialExamModel.validate(examData, { partial: true });
      if (!validation.valid) {
        throw new ValidationError('Invalid exam data for update', validation.errors);
      }
      
      // Validate problem updates if included
      if (examData.problems && Array.isArray(examData.problems)) {
        for (const problem of examData.problems) {
          const problemValidation = this.examProblemsModel.validate({
            problem_id: problem.id,
            problem_index: problem.problem_index,
            points: problem.points
          }, { partial: true });
          
          if (!problemValidation.valid) {
            throw new ValidationError(
              `Invalid problem data for problem ${problem.id}`, 
              problemValidation.errors
            );
          }
        }
      }
      
      // All validation passed, proceed with update
      return await ExamModel.updateOfficialExam(id, examData);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to update official exam: ${error.message}`);
    }
  }

  /**
   * Create a new mock exam with validation
   * @param {Object} examData - Exam data
   * @returns {Promise<Object>} Created mock exam
   */
  async createMockExam(examData) {
    try {
      // Validate the exam data against schema
      const validation = this.mockExamModel.validate(examData);
      if (!validation.valid) {
        throw new ValidationError('Invalid mock exam data', validation.errors);
      }
      
      // All validation passed, proceed with creation
      return await ExamModel.createMockExam(examData);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to create mock exam: ${error.message}`);
    }
  }

  /**
   * Create an AI-generated exam with validation
   * @param {Object} examData - Exam data
   * @returns {Promise<Object>} Created AI-generated exam
   */
  async createAIExam(examData) {
    try {
      // Validate the exam data against schema
      const validation = this.aiExamModel.validate(examData);
      if (!validation.valid) {
        throw new ValidationError('Invalid AI-generated exam data', validation.errors);
      }
      
      // Validate base exam reference if present
      if (examData.base_exam_id) {
        const baseExam = await this.getExamById(examData.base_exam_id, examData.base_exam_type || 'official');
        if (!baseExam) {
          throw new ValidationError('Referenced base exam does not exist', {
            base_exam_id: [`Exam with ID ${examData.base_exam_id} not found`]
          });
        }
      }
      
      // All validation passed, proceed with creation
      return await ExamModel.createAIExam(examData);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to create AI-generated exam: ${error.message}`);
    }
  }

  /**
   * Get an exam by ID and type with validation
   * @param {string} id - Exam ID
   * @param {string} type - Exam type (official, mock, ai)
   * @param {string} language - Preferred language
   * @returns {Promise<Object>} Exam object
   */
  async getExamById(id, type = 'official', language = 'en') {
    try {
      // Validate parameters
      if (!id) {
        throw new ValidationError('Exam ID is required');
      }
      
      if (!['official', 'mock', 'ai'].includes(type)) {
        throw new ValidationError('Invalid exam type', {
          type: [`Type must be one of: official, mock, ai. Got: ${type}`]
        });
      }
      
      // Route to the appropriate method based on type
      switch (type) {
        case 'official':
          return await this.getOfficialExamById(id, language);
        case 'mock':
          return await ExamModel.getMockExamById(id, language);
        case 'ai':
          return await ExamModel.getAIExamById(id, language);
        default:
          return null;
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to get exam: ${error.message}`);
    }
  }

  /**
   * Add problems to an exam with validation
   * @param {string} examId - Exam ID
   * @param {string} examType - Exam type (official, mock, ai)
   * @param {Array} problems - Array of problem objects
   * @returns {Promise<boolean>} Success status
   */
  async addProblemsToExam(examId, examType, problems) {
    try {
      // Validate the exam exists
      const exam = await this.getExamById(examId, examType);
      if (!exam) {
        throw new ValidationError(`Exam not found: ${examId}`);
      }
      
      // Validate each problem
      for (const problem of problems) {
        const problemData = {
          exam_id: examId,
          exam_type: examType,
          problem_id: problem.id,
          problem_index: problem.problem_index || 0,
          points: problem.points || 1
        };
        
        const validation = this.examProblemsModel.validate(problemData);
        if (!validation.valid) {
          throw new ValidationError(
            `Invalid problem data for problem ${problem.id}`, 
            validation.errors
          );
        }
      }
      
      // All validation passed, proceed with adding problems
      return await ExamModel.addProblemsToExam(examId, examType, problems);
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to add problems to exam: ${error.message}`);
    }
  }
}

module.exports = new ExamModelValidated();