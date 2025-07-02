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


