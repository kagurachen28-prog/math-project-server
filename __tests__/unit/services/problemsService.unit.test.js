/**
 * Unit tests for problemsService
 * 
 * This file tests the actual problemsService implementation
 */

// Mock sqlite3 before requiring the service
const mockDb = {
  get: jest.fn(),
  all: jest.fn(),
  run: jest.fn(),
  close: jest.fn()
};

jest.mock('sqlite3', () => ({
  verbose: () => ({
    Database: jest.fn(() => mockDb)
  })
}));

const problemsService = require('../../../src/services/problemsService');

describe('ProblemsService Unit Tests', () => {
  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
  });

  describe('getProblemsCount', () => {
    it('should return count of all problems', async () => {
      mockDb.get.mockImplementation((sql, params, callback) => {
        callback(null, { count: 50 });
      });

      const result = await problemsService.getProblemsCount({});

      expect(mockDb.get).toHaveBeenCalled();
      expect(result).toBe(50);
    });

    it('should return count with filters', async () => {
      mockDb.get.mockImplementation((sql, params, callback) => {
        callback(null, { count: 10 });
      });

      const result = await problemsService.getProblemsCount({ type: 'official' });

      expect(mockDb.get).toHaveBeenCalled();
      expect(result).toBe(10);
    });
  });

  describe('buildFilterQuery', () => {
    it('should build query with difficulty filter', () => {
      const queryParams = { difficulty: 3 };
      const result = problemsService.buildFilterQuery(queryParams);

      expect(result.whereClause).toContain("json_extract(metadata, '$.pedagogical.difficulty_level') = ?");
      expect(result.params).toContain(3);
    });

    it('should build query with type filter', () => {
      const queryParams = { type: 'official' };
      const result = problemsService.buildFilterQuery(queryParams);

      expect(result.whereClause).toContain("json_extract(content, '$.core.question_type.type') = ?");
      expect(result.params).toContain('official');
    });

    it('should handle multiple filters', () => {
      const queryParams = { 
        type: 'official', 
        difficulty: 3,
        tag: 'algebra'
      };
      const result = problemsService.buildFilterQuery(queryParams);

      expect(result.whereClause).toContain("json_extract(content, '$.core.question_type.type') = ?");
      expect(result.whereClause).toContain("AND");
      expect(result.params).toHaveLength(2); // difficulty and type only, tag uses LIKE
    });

    it('should return empty where clause for no filters', () => {
      const result = problemsService.buildFilterQuery({});
      
      expect(result.whereClause).toBe('');
      expect(result.params).toEqual([]);
    });
  });

  describe('getProblemTags', () => {
    it('should return unique tags', async () => {
      mockDb.all.mockImplementation((sql, callback) => {
        callback(null, [
          { knowledge_tags: JSON.stringify(['algebra', 'equations']) },
          { knowledge_tags: JSON.stringify(['geometry', 'algebra']) },
          { knowledge_tags: JSON.stringify(['calculus']) }
        ]);
      });

      const result = await problemsService.getProblemTags();

      expect(mockDb.all).toHaveBeenCalled();
      expect(result).toContain('algebra');
      expect(result).toContain('geometry');
      expect(result).toContain('equations');
      expect(result).toContain('calculus');
      expect(result).toHaveLength(4); // Should be unique
    });

    it('should handle empty tags', async () => {
      mockDb.all.mockImplementation((sql, callback) => {
        callback(null, []);
      });

      const result = await problemsService.getProblemTags();

      expect(result).toEqual([]);
    });
  });

  describe('getLegacyProblem', () => {
    it('should return problem by legacy ID', async () => {
      const mockProblem = { 
        id: 1, 
        content: JSON.stringify({ core: { stem: 'Test' } }),
        metadata: JSON.stringify({ legacy_id: 'old-123' }),
        difficulty: 3,
        knowledge_tags: JSON.stringify(['algebra'])
      };

      mockDb.get
        .mockImplementationOnce((sql, params, callback) => {
          // First call - get mapping
          callback(null, { new_id: 1 });
        })
        .mockImplementationOnce((sql, params, callback) => {
          // Second call - get problem
          callback(null, mockProblem);
        });

      const result = await problemsService.getLegacyProblem('old-123');

      expect(mockDb.get).toHaveBeenCalledTimes(2);
      expect(result).toHaveProperty('id', 1);
    });

    it('should throw error for non-existent legacy ID', async () => {
      mockDb.get.mockImplementation((sql, params, callback) => {
        callback(null, null);
      });

      await expect(problemsService.getLegacyProblem('non-existent'))
        .rejects.toThrow('找不到对应的题目');
    });
  });
});