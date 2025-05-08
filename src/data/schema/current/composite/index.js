/**
 * Composite Schemas Index
 * 
 * This file exports all composite data type schemas used in the application.
 * These schemas typically combine multiple base schemas.
 * @module schemas/composite
 */

const competitionDetailsSchema = require('./competition-details.schema.json');
const competitionRuleSchema = require('./competition-rule.schema.json');
const competitionTablesSchema = require('./competition-tables.schema.json');
const examAiGeneratedSchema = require('./exam-ai-generated.schema.json');
const examMockSchema = require('./exam-mock.schema.json');
const examOfficialSchema = require('./exam-official.schema.json');
const examProblemsSchema = require('./exam-problems.schema.json');
const examResultSchema = require('./exam-result.schema.json');

module.exports = {
  competitionDetailsSchema,
  competitionRuleSchema,
  competitionTablesSchema,
  examAiGeneratedSchema,
  examMockSchema,
  examOfficialSchema,
  examProblemsSchema,
  examResultSchema,
};


// Export individual schemas with proper JSDoc
/**
 * CompetitionDetails Schema
 * 
 * @type {Object} JSON Schema for CompetitionDetails data
 * @category Composite Schemas
 */
const competitionDetailsSchema = competitionDetailsSchema;

/**
 * CompetitionRule Schema
 * 
 * @type {Object} JSON Schema for CompetitionRule data
 * @category Composite Schemas
 */
const competitionRuleSchema = competitionRuleSchema;

/**
 * CompetitionTables Schema
 * 
 * @type {Object} JSON Schema for CompetitionTables data
 * @category Composite Schemas
 */
const competitionTablesSchema = competitionTablesSchema;

/**
 * ExamAiGenerated Schema
 * 
 * @type {Object} JSON Schema for ExamAiGenerated data
 * @category Composite Schemas
 */
const examAiGeneratedSchema = examAiGeneratedSchema;

/**
 * ExamMock Schema
 * 
 * @type {Object} JSON Schema for ExamMock data
 * @category Composite Schemas
 */
const examMockSchema = examMockSchema;

/**
 * ExamOfficial Schema
 * 
 * @type {Object} JSON Schema for ExamOfficial data
 * @category Composite Schemas
 */
const examOfficialSchema = examOfficialSchema;

/**
 * ExamProblems Schema
 * 
 * @type {Object} JSON Schema for ExamProblems data
 * @category Composite Schemas
 */
const examProblemsSchema = examProblemsSchema;

/**
 * ExamResult Schema
 * 
 * @type {Object} JSON Schema for ExamResult data
 * @category Composite Schemas
 */
const examResultSchema = examResultSchema;

