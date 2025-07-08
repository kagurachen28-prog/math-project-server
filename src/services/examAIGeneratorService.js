const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'knowledge.db');
const db = new Database(DB_PATH);

class ExamAIGeneratorService {
  /**
   * Get all active competition rules
   */
  static getCompetitionRules() {
    const query = `
      SELECT 
        cr.*,
        c.abbreviation as competition_abbreviation,
        cd.title as competition_title
      FROM competition_rules cr
      JOIN competitions c ON cr.competition_id = c.id
      LEFT JOIN competitions_details cd ON c.id = cd.competition_id AND cd.lang_code = 'en'
      WHERE cr.is_active = 1
      ORDER BY c.abbreviation, cr.year DESC
    `;
    
    return db.prepare(query).all();
  }

  /**
   * Get a specific competition rule by ID
   */
  static getCompetitionRule(ruleId) {
    const query = `
      SELECT 
        cr.*,
        c.abbreviation as competition_abbreviation,
        cd.title as competition_title
      FROM competition_rules cr
      JOIN competitions c ON cr.competition_id = c.id
      LEFT JOIN competitions_details cd ON c.id = cd.competition_id AND cd.lang_code = 'en'
      WHERE cr.id = ?
    `;
    
    return db.prepare(query).get(ruleId);
  }

  /**
   * Generate an AI exam based on competition rules
   */
  static async generateExam(params) {
    const {
      competitionRuleId,
      title,
      description,
      targetDifficulty,
      creatorId,
      isPublic = false,
      generationParams = {}
    } = params;

    // Get the competition rule
    const rule = this.getCompetitionRule(competitionRuleId);
    if (!rule) {
      throw new Error('Competition rule not found');
    }

    // Parse JSON fields
    const questionDistribution = JSON.parse(rule.question_distribution);
    const difficultyDistribution = JSON.parse(rule.difficulty_distribution || '{}');
    const problemCriteria = JSON.parse(rule.problem_criteria || '{}');
    const scoringRules = JSON.parse(rule.scoring_rules || '{}');

    // Generate exam
    const selectedProblems = await this.selectProblems(
      rule,
      questionDistribution,
      difficultyDistribution,
      problemCriteria,
      targetDifficulty
    );

    // Calculate total points and actual difficulty
    const totalPoints = this.calculateTotalPoints(selectedProblems, rule, scoringRules);
    const actualDifficulty = this.calculateActualDifficulty(selectedProblems);

    // Create exam record
    const examId = uuidv4();
    const now = new Date().toISOString();
    
    const insertQuery = `
      INSERT INTO exam_ai_generated (
        id,
        competition_rule_id,
        title,
        description,
        generation_seed,
        generation_params,
        target_difficulty,
        actual_difficulty,
        creator_id,
        is_public,
        problems_selected,
        total_points,
        estimated_duration_minutes,
        generated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const generationSeed = Math.floor(Math.random() * 1000000);
    
    db.prepare(insertQuery).run(
      examId,
      competitionRuleId,
      title,
      description,
      generationSeed,
      JSON.stringify({ ...generationParams, targetDifficulty }),
      targetDifficulty,
      actualDifficulty,
      creatorId,
      isPublic ? 1 : 0,
      JSON.stringify(selectedProblems),
      totalPoints,
      rule.duration_minutes,
      now
    );

    // Add to exam_problems table for compatibility
    this.addToExamProblems(examId, 'ai', selectedProblems);

    return {
      id: examId,
      title,
      competition_rule_id: competitionRuleId,
      competition_name: rule.competition_title || rule.competition_abbreviation,
      problems: selectedProblems,
      total_points: totalPoints,
      duration_minutes: rule.duration_minutes,
      actual_difficulty: actualDifficulty,
      generated_at: now
    };
  }

  /**
   * Select problems based on competition rules
   */
  static async selectProblems(rule, questionDistribution, difficultyDistribution, criteria, targetDifficulty) {
    const selectedProblems = [];
    let problemOrder = 1;

    // Get categories and their required counts
    const categories = Object.entries(questionDistribution);
    
    for (const [category, count] of categories) {
      // Build query for this category
      const categoryProblems = this.getProblemsForCategory(
        category,
        count,
        criteria,
        difficultyDistribution,
        targetDifficulty
      );

      // Add selected problems with metadata
      categoryProblems.forEach(problem => {
        selectedProblems.push({
          problem_id: problem.id,
          order: problemOrder++,
          points: rule.points_per_question,
          category: category,
          difficulty: problem.difficulty,
          metadata: {
            competition: problem.competition,
            year: problem.year,
            problem_number: problem.problem_number
          }
        });
      });
    }

    // Shuffle if needed (but maintain difficulty progression)
    if (rule.display_rules && JSON.parse(rule.display_rules).randomize_questions) {
      return this.shuffleWithDifficultyProgression(selectedProblems);
    }

    // Sort by difficulty (easier first)
    return selectedProblems.sort((a, b) => a.difficulty - b.difficulty);
  }

  /**
   * Get problems for a specific category
   */
  static getProblemsForCategory(category, count, criteria, difficultyDistribution, targetDifficulty) {
    let query = `
      SELECT 
        p.id,
        p.content,
        p.metadata,
        p.knowledge_tags,
        COALESCE(
          json_extract(p.metadata, '$.difficulty'),
          json_extract(p.content, '$.difficulty'),
          3
        ) as difficulty,
        json_extract(p.metadata, '$.competition') as competition,
        json_extract(p.metadata, '$.year') as year,
        json_extract(p.metadata, '$.problem_number') as problem_number
      FROM problems p
      WHERE 1=1
    `;

    const params = [];

    // Category filter (using knowledge_tags)
    query += ` AND (
      json_extract(p.knowledge_tags, '$[0]') = ? OR
      json_extract(p.knowledge_tags, '$[1]') = ? OR
      json_extract(p.metadata, '$.category') = ?
    )`;
    params.push(category, category, category);

    // Difficulty range
    if (criteria.min_difficulty) {
      query += ` AND difficulty >= ?`;
      params.push(criteria.min_difficulty);
    }
    if (criteria.max_difficulty) {
      query += ` AND difficulty <= ?`;
      params.push(criteria.max_difficulty);
    }

    // Exclude tags
    if (criteria.exclude_tags && criteria.exclude_tags.length > 0) {
      criteria.exclude_tags.forEach(tag => {
        query += ` AND NOT (
          json_extract(p.knowledge_tags, '$[0]') = ? OR
          json_extract(p.knowledge_tags, '$[1]') = ? OR
          json_extract(p.knowledge_tags, '$[2]') = ?
        )`;
        params.push(tag, tag, tag);
      });
    }

    // Order by random but prefer target difficulty
    query += ` ORDER BY ABS(difficulty - ?), RANDOM() LIMIT ?`;
    params.push(targetDifficulty || 3, count);

    return db.prepare(query).all(params);
  }

  /**
   * Add problems to exam_problems table for compatibility
   */
  static addToExamProblems(examId, examType, selectedProblems) {
    const insertQuery = `
      INSERT INTO exam_problems (
        exam_id,
        exam_type,
        problem_id,
        question_order,
        section,
        custom_score_rule
      ) VALUES (?, ?, ?, ?, ?, ?)
    `;

    const stmt = db.prepare(insertQuery);
    
    selectedProblems.forEach(problem => {
      stmt.run(
        examId,
        examType,
        problem.problem_id,
        problem.order,
        problem.category,
        JSON.stringify({ points: problem.points })
      );
    });
  }

  /**
   * Calculate total points for the exam
   */
  static calculateTotalPoints(problems, rule, scoringRules) {
    return problems.reduce((total, problem) => {
      return total + (problem.points || scoringRules.correct || rule.points_per_question);
    }, 0);
  }

  /**
   * Calculate actual difficulty of selected problems
   */
  static calculateActualDifficulty(problems) {
    if (problems.length === 0) return 0;
    
    const totalDifficulty = problems.reduce((sum, p) => sum + (p.difficulty || 3), 0);
    return Math.round((totalDifficulty / problems.length) * 10) / 10; // Round to 1 decimal
  }

  /**
   * Shuffle problems while maintaining difficulty progression
   */
  static shuffleWithDifficultyProgression(problems) {
    // Group by difficulty ranges
    const easy = problems.filter(p => p.difficulty <= 2);
    const medium = problems.filter(p => p.difficulty > 2 && p.difficulty <= 4);
    const hard = problems.filter(p => p.difficulty > 4);

    // Shuffle within each group
    const shuffle = (arr) => arr.sort(() => Math.random() - 0.5);
    
    // Combine: easy first, then medium, then hard
    const shuffled = [
      ...shuffle(easy),
      ...shuffle(medium),
      ...shuffle(hard)
    ];

    // Update order numbers
    shuffled.forEach((problem, index) => {
      problem.order = index + 1;
    });

    return shuffled;
  }

  /**
   * Get user's generated exams
   */
  static getUserGeneratedExams(userId) {
    const query = `
      SELECT 
        e.*,
        cr.rule_name,
        c.abbreviation as competition_abbreviation
      FROM exam_ai_generated e
      JOIN competition_rules cr ON e.competition_rule_id = cr.id
      JOIN competitions c ON cr.competition_id = c.id
      WHERE e.creator_id = ?
      ORDER BY e.generated_at DESC
    `;

    return db.prepare(query).all(userId);
  }

  /**
   * Get public generated exams
   */
  static getPublicGeneratedExams(limit = 50) {
    const query = `
      SELECT 
        e.*,
        cr.rule_name,
        c.abbreviation as competition_abbreviation,
        u.username as creator_name
      FROM exam_ai_generated e
      JOIN competition_rules cr ON e.competition_rule_id = cr.id
      JOIN competitions c ON cr.competition_id = c.id
      JOIN users u ON e.creator_id = u.id
      WHERE e.is_public = 1
      ORDER BY e.generated_at DESC
      LIMIT ?
    `;

    return db.prepare(query).all(limit);
  }
}

module.exports = ExamAIGeneratorService;