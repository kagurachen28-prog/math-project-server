// Create mocks
const mockGet = jest.fn();
const mockAll = jest.fn();
const mockRun = jest.fn();
const mockPrepare = jest.fn();

const mockDb = {
  prepare: mockPrepare
};

// Mock modules before requiring the service
jest.mock('better-sqlite3', () => {
  return jest.fn(() => mockDb);
});

const mockUuidv4 = jest.fn();
jest.mock('uuid', () => ({
  v4: mockUuidv4
}));

// Now require the service after mocks are set up
const ExamAIGeneratorService = require('../../../src/services/examAIGeneratorService');

describe('ExamAIGeneratorService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mock implementations
    mockPrepare.mockReturnValue({
      get: mockGet,
      all: mockAll,
      run: mockRun
    });
    
    mockUuidv4.mockReturnValue('test-uuid');
  });

  describe('getCompetitionRules', () => {
    it('should get all active competition rules', () => {
      const mockRules = [
        { id: 1, competition_abbreviation: 'AMC8', year: 2023, is_active: 1 },
        { id: 2, competition_abbreviation: 'AMC10', year: 2023, is_active: 1 }
      ];
      mockAll.mockReturnValue(mockRules);

      const result = ExamAIGeneratorService.getCompetitionRules();

      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('WHERE cr.is_active = 1'));
      expect(mockAll).toHaveBeenCalled();
      expect(result).toEqual(mockRules);
    });
  });

  describe('getCompetitionRule', () => {
    it('should get a specific competition rule by ID', () => {
      const mockRule = {
        id: 1,
        competition_abbreviation: 'AMC8',
        rule_name: 'AMC 8 Standard Rules'
      };
      mockGet.mockReturnValue(mockRule);

      const result = ExamAIGeneratorService.getCompetitionRule(1);

      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('WHERE cr.id = ?'));
      expect(mockGet).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockRule);
    });

    it('should return undefined when rule not found', () => {
      mockGet.mockReturnValue(undefined);

      const result = ExamAIGeneratorService.getCompetitionRule(999);

      expect(result).toBeUndefined();
    });
  });

  describe('generateExam', () => {
    const mockRule = {
      id: 1,
      competition_abbreviation: 'AMC8',
      competition_title: 'AMC 8',
      question_distribution: '{"algebra": 5, "geometry": 5}',
      difficulty_distribution: '{"easy": 0.3, "medium": 0.5, "hard": 0.2}',
      problem_criteria: '{"min_difficulty": 1, "max_difficulty": 5}',
      scoring_rules: '{"correct": 1, "incorrect": 0}',
      points_per_question: 1,
      duration_minutes: 40
    };

    beforeEach(() => {
      // Mock the methods that generateExam calls
      jest.spyOn(ExamAIGeneratorService, 'getCompetitionRule').mockReturnValue(mockRule);
      jest.spyOn(ExamAIGeneratorService, 'selectProblems').mockResolvedValue([
        { problem_id: 1, order: 1, points: 1, category: 'algebra', difficulty: 2 },
        { problem_id: 2, order: 2, points: 1, category: 'geometry', difficulty: 3 }
      ]);
      jest.spyOn(ExamAIGeneratorService, 'calculateTotalPoints').mockReturnValue(10);
      jest.spyOn(ExamAIGeneratorService, 'calculateActualDifficulty').mockReturnValue(2.5);
      jest.spyOn(ExamAIGeneratorService, 'addToExamProblems').mockImplementation(() => {});
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should successfully generate an exam', async () => {
      const params = {
        competitionRuleId: 1,
        title: 'Test Exam',
        description: 'Test Description',
        targetDifficulty: 3,
        creatorId: 1,
        isPublic: true
      };

      const result = await ExamAIGeneratorService.generateExam(params);

      expect(ExamAIGeneratorService.getCompetitionRule).toHaveBeenCalledWith(1);
      expect(ExamAIGeneratorService.selectProblems).toHaveBeenCalled();
      expect(mockRun).toHaveBeenCalledWith(
        'test-uuid',
        1,
        'Test Exam',
        'Test Description',
        expect.any(Number),
        expect.any(String),
        3,
        2.5,
        1,
        1,
        expect.any(String),
        10,
        40,
        expect.any(String)
      );
      expect(result).toMatchObject({
        id: 'test-uuid',
        title: 'Test Exam',
        total_points: 10,
        actual_difficulty: 2.5
      });
    });

    it('should throw error when competition rule not found', async () => {
      jest.spyOn(ExamAIGeneratorService, 'getCompetitionRule').mockReturnValue(null);

      await expect(ExamAIGeneratorService.generateExam({ competitionRuleId: 999 }))
        .rejects.toThrow('Competition rule not found');
    });

    it('should handle default parameters', async () => {
      const params = {
        competitionRuleId: 1,
        title: 'Test Exam',
        creatorId: 1
      };

      await ExamAIGeneratorService.generateExam(params);

      expect(mockRun).toHaveBeenCalledWith(
        expect.any(String),
        1,
        'Test Exam',
        undefined,
        expect.any(Number),
        expect.any(String),
        undefined,
        2.5,
        1,
        0, // isPublic defaults to false
        expect.any(String),
        10,
        40,
        expect.any(String)
      );
    });
  });

  describe('selectProblems', () => {
    const mockRule = {
      points_per_question: 1,
      display_rules: null
    };

    beforeEach(() => {
      jest.spyOn(ExamAIGeneratorService, 'getProblemsForCategory')
        .mockReturnValueOnce([
          { id: 1, difficulty: 2, competition: 'AMC8', year: 2023, problem_number: 1 },
          { id: 2, difficulty: 3, competition: 'AMC8', year: 2023, problem_number: 2 }
        ])
        .mockReturnValueOnce([
          { id: 3, difficulty: 4, competition: 'AMC8', year: 2023, problem_number: 3 },
          { id: 4, difficulty: 5, competition: 'AMC8', year: 2023, problem_number: 4 }
        ]);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should select problems based on distribution', async () => {
      const questionDistribution = { algebra: 2, geometry: 2 };
      const difficultyDistribution = {};
      const criteria = {};

      const result = await ExamAIGeneratorService.selectProblems(
        mockRule,
        questionDistribution,
        difficultyDistribution,
        criteria,
        3
      );

      expect(ExamAIGeneratorService.getProblemsForCategory).toHaveBeenCalledTimes(2);
      expect(ExamAIGeneratorService.getProblemsForCategory).toHaveBeenCalledWith(
        'algebra', 2, criteria, difficultyDistribution, 3
      );
      expect(result).toHaveLength(4);
      expect(result[0]).toMatchObject({
        problem_id: 1,
        order: 1,
        points: 1,
        category: 'algebra',
        difficulty: 2
      });
    });

    it('should sort by difficulty when no randomization', async () => {
      // Reset any previous mocks for this specific test
      jest.restoreAllMocks();
      
      const questionDistribution = { mixed: 4 };
      jest.spyOn(ExamAIGeneratorService, 'getProblemsForCategory').mockReturnValue([
        { id: 1, difficulty: 5, competition: 'AMC8', year: 2023, problem_number: 1 },
        { id: 2, difficulty: 1, competition: 'AMC8', year: 2023, problem_number: 2 },
        { id: 3, difficulty: 3, competition: 'AMC8', year: 2023, problem_number: 3 },
        { id: 4, difficulty: 2, competition: 'AMC8', year: 2023, problem_number: 4 }
      ]);

      const result = await ExamAIGeneratorService.selectProblems(
        mockRule,
        questionDistribution,
        {},
        {},
        3
      );

      // Verify it was sorted by difficulty (ascending)
      expect(result).toHaveLength(4);
      expect(result[0].difficulty).toBe(1);
      expect(result[1].difficulty).toBe(2);
      expect(result[2].difficulty).toBe(3);
      expect(result[3].difficulty).toBe(5);
    });

    it('should shuffle with difficulty progression when randomize is true', async () => {
      const ruleWithRandomize = {
        ...mockRule,
        display_rules: '{"randomize_questions": true}'
      };
      jest.spyOn(ExamAIGeneratorService, 'shuffleWithDifficultyProgression')
        .mockReturnValue([{ problem_id: 1, order: 1 }]);

      await ExamAIGeneratorService.selectProblems(
        ruleWithRandomize,
        { algebra: 1 },
        {},
        {},
        3
      );

      expect(ExamAIGeneratorService.shuffleWithDifficultyProgression).toHaveBeenCalled();
    });
  });

  describe('getProblemsForCategory', () => {
    it('should build correct query for category problems', () => {
      const mockProblems = [
        { id: 1, difficulty: 2 },
        { id: 2, difficulty: 3 }
      ];
      mockAll.mockReturnValue(mockProblems);

      const result = ExamAIGeneratorService.getProblemsForCategory(
        'algebra',
        5,
        { min_difficulty: 1, max_difficulty: 5 },
        {},
        3
      );

      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('FROM problems p'));
      expect(mockAll).toHaveBeenCalledWith(['algebra', 'algebra', 'algebra', 1, 5, 3, 5]);
      expect(result).toEqual(mockProblems);
    });

    it('should handle exclude tags', () => {
      mockAll.mockReturnValue([]);

      ExamAIGeneratorService.getProblemsForCategory(
        'geometry',
        3,
        { exclude_tags: ['advanced', 'calculus'] },
        {},
        3
      );

      expect(mockAll).toHaveBeenCalledWith([
        'geometry', 'geometry', 'geometry',
        'advanced', 'advanced', 'advanced',
        'calculus', 'calculus', 'calculus',
        3, 3
      ]);
    });

    it('should handle missing criteria', () => {
      mockAll.mockReturnValue([]);

      ExamAIGeneratorService.getProblemsForCategory('algebra', 5, {}, {}, null);

      expect(mockAll).toHaveBeenCalledWith(['algebra', 'algebra', 'algebra', 3, 5]);
    });
  });

  describe('addToExamProblems', () => {
    it('should add problems to exam_problems table', () => {
      const selectedProblems = [
        { problem_id: 1, order: 1, category: 'algebra', points: 1 },
        { problem_id: 2, order: 2, category: 'geometry', points: 2 }
      ];

      ExamAIGeneratorService.addToExamProblems('exam-123', 'ai', selectedProblems);

      expect(mockRun).toHaveBeenCalledTimes(2);
      expect(mockRun).toHaveBeenNthCalledWith(1,
        'exam-123', 'ai', 1, 1, 'algebra', '{"points":1}'
      );
      expect(mockRun).toHaveBeenNthCalledWith(2,
        'exam-123', 'ai', 2, 2, 'geometry', '{"points":2}'
      );
    });
  });

  describe('calculateTotalPoints', () => {
    it('should calculate total points from problems', () => {
      const problems = [
        { points: 1 },
        { points: 2 },
        { points: 1 }
      ];
      const rule = { points_per_question: 1 };
      const scoringRules = { correct: 1 };

      const result = ExamAIGeneratorService.calculateTotalPoints(problems, rule, scoringRules);

      expect(result).toBe(4);
    });

    it('should use rule points when problem points missing', () => {
      const problems = [
        { points: 2 },
        {}, // no points
        { points: 1 }
      ];
      const rule = { points_per_question: 1 };
      const scoringRules = { correct: 1.5 };

      const result = ExamAIGeneratorService.calculateTotalPoints(problems, rule, scoringRules);

      expect(result).toBe(4.5); // 2 + 1.5 + 1
    });

    it('should handle empty problems array', () => {
      const result = ExamAIGeneratorService.calculateTotalPoints([], {}, {});
      expect(result).toBe(0);
    });
  });

  describe('calculateActualDifficulty', () => {
    it('should calculate average difficulty', () => {
      const problems = [
        { difficulty: 1 },
        { difficulty: 2 },
        { difficulty: 3 },
        { difficulty: 4 }
      ];

      const result = ExamAIGeneratorService.calculateActualDifficulty(problems);

      expect(result).toBe(2.5);
    });

    it('should handle missing difficulty values', () => {
      const problems = [
        { difficulty: 2 },
        {}, // defaults to 3
        { difficulty: 4 }
      ];

      const result = ExamAIGeneratorService.calculateActualDifficulty(problems);

      expect(result).toBe(3);
    });

    it('should return 0 for empty array', () => {
      const result = ExamAIGeneratorService.calculateActualDifficulty([]);
      expect(result).toBe(0);
    });

    it('should round to 1 decimal place', () => {
      const problems = [
        { difficulty: 1 },
        { difficulty: 2 },
        { difficulty: 2 }
      ];

      const result = ExamAIGeneratorService.calculateActualDifficulty(problems);

      expect(result).toBe(1.7);
    });
  });

  describe('shuffleWithDifficultyProgression', () => {
    it('should maintain difficulty progression', () => {
      const problems = [
        { difficulty: 5, id: 1 },
        { difficulty: 1, id: 2 },
        { difficulty: 3, id: 3 },
        { difficulty: 2, id: 4 },
        { difficulty: 4, id: 5 }
      ];

      Math.random = jest.fn().mockReturnValue(0.5);

      const result = ExamAIGeneratorService.shuffleWithDifficultyProgression(problems);

      // Check that easy problems come first
      expect(result[0].difficulty).toBeLessThanOrEqual(2);
      expect(result[1].difficulty).toBeLessThanOrEqual(2);
      
      // Check that hard problems come last
      expect(result[result.length - 1].difficulty).toBeGreaterThan(4);
      
      // Check order numbers are updated
      expect(result[0].order).toBe(1);
      expect(result[result.length - 1].order).toBe(5);
    });

    it('should handle empty array', () => {
      const result = ExamAIGeneratorService.shuffleWithDifficultyProgression([]);
      expect(result).toEqual([]);
    });

    it('should handle single difficulty level', () => {
      const problems = [
        { difficulty: 3, id: 1 },
        { difficulty: 3, id: 2 },
        { difficulty: 3, id: 3 }
      ];

      const result = ExamAIGeneratorService.shuffleWithDifficultyProgression(problems);

      expect(result).toHaveLength(3);
      expect(result.every(p => p.difficulty === 3)).toBe(true);
    });
  });

  describe('getUserGeneratedExams', () => {
    it('should get user generated exams', () => {
      const mockExams = [
        { id: 'exam1', creator_id: 1, generated_at: '2023-01-01' },
        { id: 'exam2', creator_id: 1, generated_at: '2023-01-02' }
      ];
      mockAll.mockReturnValue(mockExams);

      const result = ExamAIGeneratorService.getUserGeneratedExams(1);

      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('WHERE e.creator_id = ?'));
      expect(mockAll).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockExams);
    });
  });

  describe('getPublicGeneratedExams', () => {
    it('should get public generated exams with default limit', () => {
      const mockExams = [
        { id: 'exam1', is_public: 1, creator_name: 'user1' },
        { id: 'exam2', is_public: 1, creator_name: 'user2' }
      ];
      mockAll.mockReturnValue(mockExams);

      const result = ExamAIGeneratorService.getPublicGeneratedExams();

      expect(mockPrepare).toHaveBeenCalledWith(expect.stringContaining('WHERE e.is_public = 1'));
      expect(mockAll).toHaveBeenCalledWith(50);
      expect(result).toEqual(mockExams);
    });

    it('should accept custom limit', () => {
      mockAll.mockReturnValue([]);

      ExamAIGeneratorService.getPublicGeneratedExams(20);

      expect(mockAll).toHaveBeenCalledWith(20);
    });
  });
});