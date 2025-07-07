// Create DB mock methods
const mockGet = jest.fn();
const mockAll = jest.fn();
const mockRun = jest.fn();

// Mock database instance
const mockDb = {
  get: mockGet,
  all: mockAll,
  run: mockRun
};

const mockVerbose = jest.fn().mockReturnValue({
  Database: jest.fn().mockImplementation(() => mockDb)
});

jest.mock('sqlite3', () => ({
  verbose: mockVerbose
}));

jest.mock('uuid');
jest.mock('crypto');

// Now require the modules after mocks are set up
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const ProblemsService = require('../../../src/services/problemsService');

describe('ProblemsService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    uuidv4.mockReturnValue('test-uuid-123');
    
    const mockHash = {
      update: jest.fn().mockReturnThis(),
      digest: jest.fn().mockReturnValue('test-hash')
    };
    crypto.createHash = jest.fn().mockReturnValue(mockHash);
  });

  describe('buildFilterQuery', () => {
    it('should build query with difficulty filter', () => {
      const result = ProblemsService.buildFilterQuery({ difficulty: '3' });
      expect(result.whereClause).toContain("difficulty_level') = ?");
      expect(result.params).toEqual([3]);
    });

    it('should build query with type filter', () => {
      const result = ProblemsService.buildFilterQuery({ type: 'multiple_choice' });
      expect(result.whereClause).toContain("question_type.type') = ?");
      expect(result.params).toEqual(['multiple_choice']);
    });

    it('should handle multiple filters', () => {
      const result = ProblemsService.buildFilterQuery({
        difficulty: '4',
        type: 'multiple_choice',
        category: 'algebra'
      });
      expect(result.whereClause).toContain(' AND ');
      expect(result.params).toEqual([4, 'multiple_choice', 'algebra']);
    });

    it('should return empty where clause for no filters', () => {
      const result = ProblemsService.buildFilterQuery({});
      expect(result.whereClause).toBe('');
      expect(result.params).toEqual([]);
    });

    it('should handle min and max difficulty', () => {
      const result = ProblemsService.buildFilterQuery({
        min_difficulty: '2',
        max_difficulty: '4'
      });
      expect(result.whereClause).toContain('>= ?');
      expect(result.whereClause).toContain('<= ?');
      expect(result.params).toEqual([2, 4]);
    });

    it('should handle tag filter', () => {
      const result = ProblemsService.buildFilterQuery({ tag: 'geometry' });
      expect(result.whereClause).toContain(`knowledge_tags LIKE '%geometry%'`);
      expect(result.params).toEqual([]);
    });

    it('should handle source filter', () => {
      const result = ProblemsService.buildFilterQuery({ source: 'AMC' });
      expect(result.whereClause).toContain("provenance.source') = ?");
      expect(result.params).toEqual(['AMC']);
    });
  });

  describe('getProblemsCount', () => {
    it('should return count of all problems', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { count: 42 });
      });

      const count = await ProblemsService.getProblemsCount({});
      
      expect(mockGet).toHaveBeenCalled();
      expect(count).toBe(42);
    });

    it('should return count with filters', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { count: 10 });
      });

      const count = await ProblemsService.getProblemsCount({ difficulty: '3' });
      
      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('WHERE'),
        [3],
        expect.any(Function)
      );
      expect(count).toBe(10);
    });

    it('should handle database errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getProblemsCount({}))
        .rejects.toThrow('DB error');
    });
  });

  describe('getProblems', () => {
    it('should get problems list with pagination', async () => {
      const mockProblems = [
        {
          id: '1',
          content: '{"core": {"stem": {"content": "Test"}}}',
          metadata: '{"pedagogical": {"difficulty_level": 3}}',
          knowledge_tags: '["algebra"]',
          created_at: '2023-01-01',
          updated_at: '2023-01-01'
        }
      ];

      // Mock count query
      ProblemsService.getProblemsCount = jest.fn().mockResolvedValue(1);
      
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, mockProblems);
      });

      const result = await ProblemsService.getProblems({}, 10, 0);

      expect(result.problems).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.problems[0].difficulty).toBe(3);
    });

    it('should handle order by difficulty', async () => {
      ProblemsService.getProblemsCount = jest.fn().mockResolvedValue(0);
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, []);
      });

      await ProblemsService.getProblems({ order_by: 'difficulty', order: 'asc' });

      expect(mockAll).toHaveBeenCalledWith(
        expect.stringContaining("difficulty_level')"),
        expect.any(Array),
        expect.any(Function)
      );
    });

    it('should handle database errors', async () => {
      ProblemsService.getProblemsCount = jest.fn().mockResolvedValue(10);
      mockAll.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getProblems({}))
        .rejects.toThrow('DB error');
    });

    it('should handle count error', async () => {
      ProblemsService.getProblemsCount = jest.fn().mockRejectedValue(new Error('Count error'));

      await expect(ProblemsService.getProblems({}))
        .rejects.toThrow('Count error');
    });
  });

  describe('getProblemById', () => {
    it('should get problem by ID', async () => {
      const mockProblem = {
        id: 'test-id',
        content: '{"core": {"stem": {"content": "Test"}}}',
        metadata: '{"pedagogical": {"difficulty_level": 4}}',
        knowledge_tags: '["geometry"]',
        created_at: '2023-01-01',
        updated_at: '2023-01-01'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, mockProblem);
      });

      const result = await ProblemsService.getProblemById('test-id');

      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = ?'),
        ['test-id'],
        expect.any(Function)
      );
      expect(result.id).toBe('test-id');
      expect(result.difficulty).toBe(4);
    });

    it('should throw error when problem not found', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, null);
      });

      await expect(ProblemsService.getProblemById('non-existent'))
        .rejects.toThrow('Problem not found');
    });

    it('should handle database errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getProblemById('test-id'))
        .rejects.toThrow('DB error');
    });

    it('should handle JSON parse errors', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      
      const mockProblem = {
        id: 'test-id',
        content: 'invalid json',
        metadata: '{}',
        knowledge_tags: '[]'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, mockProblem);
      });

      const result = await ProblemsService.getProblemById('test-id');
      
      // When JSON parsing fails, it returns the raw row
      expect(result).toEqual(mockProblem);
      expect(consoleWarn).toHaveBeenCalled();
      
      consoleWarn.mockRestore();
    });
  });

  describe('createProblem', () => {
    const validProblemData = {
      content: {
        core: {
          stem: { content: 'Test problem' },
          question_type: { type: 'multiple_choice' }
        },
        evaluation: {
          solution: { text_analysis: 'Solution' }
        }
      },
      knowledge_tags: ['algebra'],
      difficulty: 3,
      source: 'AMC'
    };

    it('should create problem successfully', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback.call({ lastID: 1, changes: 1 }, null);
      });

      const result = await ProblemsService.createProblem(validProblemData);

      expect(mockRun).toHaveBeenCalled();
      expect(result.id).toBe('test-uuid-123');
      expect(result.message).toBe('Problem created successfully');
    });

    it('should validate required fields', async () => {
      const invalidData = { content: {} };

      await expect(ProblemsService.createProblem(invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should handle database errors', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.createProblem(validProblemData))
        .rejects.toThrow('DB error');
    });

    it('should use default values when not provided', async () => {
      const minimalData = {
        content: {
          core: { stem: { content: 'Test' } },
          evaluation: { solution: {} }
        }
      };

      mockRun.mockImplementation((query, params, callback) => {
        // Check that default values are used
        const metadata = JSON.parse(params[2]);
        expect(metadata.pedagogical.difficulty_level).toBe(3);
        expect(metadata.provenance.source).toBe('AMC');
        callback.call({ lastID: 1 }, null);
      });

      await ProblemsService.createProblem(minimalData);
    });
  });

  describe('updateProblem', () => {
    const validUpdateData = {
      content: {
        core: {
          stem: { content: 'Updated problem' },
          question_type: { type: 'multiple_choice' }
        },
        evaluation: {
          solution: { text_analysis: 'Updated solution' }
        }
      },
      difficulty: 4
    };

    it('should update problem successfully', async () => {
      const existingProblem = {
        id: 'test-id',
        metadata: '{"pedagogical": {"difficulty_level": 3}}',
        knowledge_tags: '["algebra"]'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, existingProblem);
      });

      mockRun.mockImplementation((query, params, callback) => {
        callback.call({ changes: 1 }, null);
      });

      const result = await ProblemsService.updateProblem('test-id', validUpdateData);

      expect(result.message).toBe('Problem updated successfully');
      expect(result.difficulty).toBe(4);
    });

    it('should validate required fields', async () => {
      const invalidData = { content: {} };

      await expect(ProblemsService.updateProblem('test-id', invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should throw error when problem not found', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, null);
      });

      await expect(ProblemsService.updateProblem('non-existent', validUpdateData))
        .rejects.toThrow('Problem not found');
    });

    it('should handle get errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.updateProblem('test-id', validUpdateData))
        .rejects.toThrow('DB error');
    });

    it('should handle update errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { id: 'test-id' });
      });

      mockRun.mockImplementation((query, params, callback) => {
        callback(new Error('Update error'));
      });

      await expect(ProblemsService.updateProblem('test-id', validUpdateData))
        .rejects.toThrow('Update error');
    });

    it('should throw error when no changes made', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { id: 'test-id' });
      });

      mockRun.mockImplementation((query, params, callback) => {
        callback.call({ changes: 0 }, null);
      });

      await expect(ProblemsService.updateProblem('test-id', validUpdateData))
        .rejects.toThrow('Problem not found or not updated');
    });
  });

  describe('deleteProblem', () => {
    it('should delete problem successfully', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback.call({ changes: 1 }, null);
      });

      const result = await ProblemsService.deleteProblem('test-id');

      expect(result.message).toBe('Problem deleted successfully');
      expect(result.id).toBe('test-id');
    });

    it('should throw error when problem not found', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback.call({ changes: 0 }, null);
      });

      await expect(ProblemsService.deleteProblem('non-existent'))
        .rejects.toThrow('Delete failed, problem not found');
    });

    it('should handle database errors', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.deleteProblem('test-id'))
        .rejects.toThrow('DB error');
    });
  });

  describe('getBatchProblems', () => {
    it('should get batch problems', async () => {
      const mockProblems = [
        {
          id: '1',
          content: '{"core": {}}',
          metadata: '{}',
          knowledge_tags: '[]'
        },
        {
          id: '2',
          content: '{"core": {}}',
          metadata: '{}',
          knowledge_tags: '[]'
        }
      ];

      mockAll.mockImplementation((query, params, callback) => {
        callback(null, mockProblems);
      });

      const result = await ProblemsService.getBatchProblems(['1', '2']);

      expect(result).toHaveLength(2);
      expect(mockAll).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id IN (?,?)'),
        ['1', '2'],
        expect.any(Function)
      );
    });

    it('should validate input', async () => {
      await expect(ProblemsService.getBatchProblems(null))
        .rejects.toThrow('Please provide valid problem ID array');

      await expect(ProblemsService.getBatchProblems([]))
        .rejects.toThrow('Please provide valid problem ID array');

      await expect(ProblemsService.getBatchProblems('not-array'))
        .rejects.toThrow('Please provide valid problem ID array');
    });

    it('should limit batch size', async () => {
      const ids = new Array(51).fill('id');

      await expect(ProblemsService.getBatchProblems(ids))
        .rejects.toThrow('Batch request cannot exceed 50 problems');
    });

    it('should handle database errors', async () => {
      mockAll.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getBatchProblems(['1']))
        .rejects.toThrow('DB error');
    });
  });

  describe('getProblemTags', () => {
    it('should return unique tags', async () => {
      mockAll.mockImplementation((query, callback) => {
        callback(null, [
          { knowledge_tags: '["algebra", "geometry"]' },
          { knowledge_tags: '["algebra", "calculus"]' },
          { knowledge_tags: null }
        ]);
      });

      const tags = await ProblemsService.getProblemTags();
      
      expect(tags).toEqual(expect.arrayContaining(['algebra', 'geometry', 'calculus']));
      expect(tags).toHaveLength(3);
    });

    it('should handle empty tags', async () => {
      mockAll.mockImplementation((query, callback) => {
        callback(null, []);
      });

      const tags = await ProblemsService.getProblemTags();
      
      expect(tags).toEqual([]);
    });

    it('should handle invalid JSON', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      
      mockAll.mockImplementation((query, callback) => {
        callback(null, [
          { knowledge_tags: 'invalid json' },
          { knowledge_tags: '["valid"]' }
        ]);
      });

      const tags = await ProblemsService.getProblemTags();
      
      expect(tags).toEqual(['valid']);
      expect(consoleWarn).toHaveBeenCalled();
      
      consoleWarn.mockRestore();
    });

    it('should handle database errors', async () => {
      mockAll.mockImplementation((query, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getProblemTags())
        .rejects.toThrow('DB error');
    });

    it('should handle non-array tags', async () => {
      mockAll.mockImplementation((query, callback) => {
        callback(null, [
          { knowledge_tags: '{"not": "array"}' },
          { knowledge_tags: '["valid"]' }
        ]);
      });

      const tags = await ProblemsService.getProblemTags();
      
      expect(tags).toEqual(['valid']);
    });
  });

  describe('getLegacyProblem', () => {
    it('should return problem by legacy ID', async () => {
      mockGet
        .mockImplementationOnce((query, params, callback) => {
          // First call - get mapping
          callback(null, { new_id: 'new-uuid' });
        })
        .mockImplementationOnce((query, params, callback) => {
          // Second call - get problem
          callback(null, {
            id: 'new-uuid',
            content: '{"core": {}}',
            metadata: '{}',
            knowledge_tags: '[]'
          });
        });

      const result = await ProblemsService.getLegacyProblem('old-123');
      
      expect(result.id).toBe('new-uuid'); // The formatProblemData spreads and overwrites id
      expect(result.new_id).toBe('new-uuid');
      expect(result.legacy_id).toBe('old-123');
    });

    it('should throw error for non-existent legacy ID', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, null);
      });

      await expect(ProblemsService.getLegacyProblem('non-existent'))
        .rejects.toThrow('Corresponding problem not found');
    });

    it('should handle mapping errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getLegacyProblem('old-123'))
        .rejects.toThrow('DB error');
    });

    it('should throw error when new problem not found', async () => {
      mockGet
        .mockImplementationOnce((query, params, callback) => {
          callback(null, { new_id: 'new-uuid' });
        })
        .mockImplementationOnce((query, params, callback) => {
          callback(null, null);
        });

      await expect(ProblemsService.getLegacyProblem('old-123'))
        .rejects.toThrow('Problem not found');
    });

    it('should handle problem fetch errors', async () => {
      mockGet
        .mockImplementationOnce((query, params, callback) => {
          callback(null, { new_id: 'new-uuid' });
        })
        .mockImplementationOnce((query, params, callback) => {
          callback(new Error('Fetch error'));
        });

      await expect(ProblemsService.getLegacyProblem('old-123'))
        .rejects.toThrow('Fetch error');
    });

    it('should handle JSON parse errors in legacy problem', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      
      mockGet
        .mockImplementationOnce((query, params, callback) => {
          callback(null, { new_id: 'new-uuid' });
        })
        .mockImplementationOnce((query, params, callback) => {
          callback(null, {
            id: 'new-uuid',
            content: 'invalid json',
            metadata: '{}',
            knowledge_tags: '[]'
          });
        });

      const result = await ProblemsService.getLegacyProblem('old-123');
      
      // When JSON parsing fails, it returns the raw data
      expect(result.id).toBe('new-uuid'); // The formatProblemData spreads and overwrites id
      expect(result.content).toBe('invalid json');
      expect(consoleWarn).toHaveBeenCalled();
      
      consoleWarn.mockRestore();
    });
  });

  describe('formatProblemData', () => {
    it('should format problem data correctly', () => {
      const row = {
        id: 'test-id',
        content: JSON.stringify({
          core: { stem: { content: 'Test' } },
          evaluation: { solution: { text_analysis: 'This is Chinese analysis' } }
        }),
        metadata: JSON.stringify({ pedagogical: { difficulty_level: 4 } }),
        knowledge_tags: JSON.stringify(['algebra']),
        created_at: '2023-01-01',
        updated_at: '2023-01-01'
      };

      const result = ProblemsService.formatProblemData(row);

      expect(result.difficulty).toBe(4);
      expect(result.content.evaluation.solution.text_analysis_zh).toBe('This is Chinese analysis');
    });

    it('should handle English solutions', () => {
      const row = {
        id: 'test-id',
        content: JSON.stringify({
          core: {},
          evaluation: { solution: { text_analysis: 'This is English' } }
        }),
        metadata: '{}',
        knowledge_tags: '[]'
      };

      const result = ProblemsService.formatProblemData(row);

      expect(result.content.evaluation.solution.text_analysis_en).toBe('This is English');
    });

    it('should handle already parsed fields', () => {
      const row = {
        id: 'test-id',
        content: { core: {} },
        metadata: { pedagogical: { difficulty_level: 5 } },
        knowledge_tags: ['geometry']
      };

      const result = ProblemsService.formatProblemData(row);

      expect(result.difficulty).toBe(5);
      expect(result.knowledge_tags).toEqual(['geometry']);
    });

    it('should handle missing metadata', () => {
      const row = {
        id: 'test-id',
        content: '{"core": {}}',
        metadata: null,
        knowledge_tags: '[]'
      };

      const result = ProblemsService.formatProblemData(row);

      expect(result.difficulty).toBe(3); // default
    });

    it('should handle parse errors', () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      
      const row = {
        id: 'test-id',
        content: 'invalid json'
      };

      const result = ProblemsService.formatProblemData(row);

      expect(result).toEqual(row); // Returns original row on error
      expect(consoleWarn).toHaveBeenCalled();
      
      consoleWarn.mockRestore();
    });
  });

  describe('processContentSolution', () => {
    it('should process Chinese solution', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis: 'This is Chinese analysis'
          }
        }
      };

      const result = ProblemsService.processContentSolution(content);

      expect(result.evaluation.solution.text_analysis_zh).toBe('This is Chinese analysis');
    });

    it('should process English solution', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis: 'This is English'
          }
        }
      };

      const result = ProblemsService.processContentSolution(content);

      expect(result.evaluation.solution.text_analysis_en).toBe('This is English');
    });

    it('should use zh solution when no main solution', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis_zh: 'Chinese analysis'
          }
        }
      };

      const result = ProblemsService.processContentSolution(content);

      expect(result.evaluation.solution.text_analysis).toBe('Chinese analysis');
    });

    it('should use en solution when no main or zh solution', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis_en: 'English solution'
          }
        }
      };

      const result = ProblemsService.processContentSolution(content);

      expect(result.evaluation.solution.text_analysis).toBe('English solution');
    });

    it('should handle content without evaluation', () => {
      const content = { core: {} };

      const result = ProblemsService.processContentSolution(content);

      expect(result).toEqual(content);
    });

    it('should not modify existing language-specific solutions', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis: 'Main',
            text_analysis_zh: 'Chinese',
            text_analysis_en: 'English'
          }
        }
      };

      const result = ProblemsService.processContentSolution(content);

      expect(result.evaluation.solution.text_analysis_zh).toBe('Chinese');
      expect(result.evaluation.solution.text_analysis_en).toBe('English');
    });
  });

  describe('getAggregateData', () => {
    it('should get aggregate data for all types', async () => {
      // Mock categories query
      mockAll
        .mockImplementationOnce((query, params, callback) => {
          callback(null, [
            { category: 'algebra' },
            { category: 'geometry' },
            { category: null } // Should be filtered
          ]);
        })
        .mockImplementationOnce((query, callback) => {
          // Type counts query
          callback(null, [
            { type: 'official', count: 50 },
            { type: 'mock', count: 30 }
          ]);
        });

      // Mock count queries for each category
      mockGet
        .mockImplementationOnce((query, params, callback) => {
          callback(null, { count: 20 });
        })
        .mockImplementationOnce((query, params, callback) => {
          callback(null, { count: 15 });
        });

      const result = await ProblemsService.getAggregateData();

      expect(result.totalCategories).toBe(2);
      expect(result.categories).toEqual(['algebra', 'geometry']);
      expect(result.categoryCounts).toEqual({ algebra: 20, geometry: 15 });
      expect(result.totalProblems).toBe(35);
      expect(result.types).toEqual({ official: 50, mock: 30 });
    });

    it('should filter by type', async () => {
      mockAll
        .mockImplementationOnce((query, params, callback) => {
          expect(params[0]).toBe('official');
          callback(null, [{ category: 'algebra' }]);
        })
        .mockImplementationOnce((query, callback) => {
          callback(null, [{ type: 'official', count: 50 }]);
        });

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { count: 10 });
      });

      const result = await ProblemsService.getAggregateData('official');

      expect(result.totalCategories).toBe(1);
    });

    it('should handle category query errors', async () => {
      mockAll.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemsService.getAggregateData())
        .rejects.toThrow('DB error');
    });

    it('should handle count query errors', async () => {
      mockAll
        .mockImplementationOnce((query, params, callback) => {
          callback(null, [{ category: 'algebra' }]);
        })
        .mockImplementationOnce((query, callback) => {
          callback(null, []);
        });

      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('Count error'));
      });

      await expect(ProblemsService.getAggregateData())
        .rejects.toThrow('Count error');
    });

    it('should handle type query errors', async () => {
      mockAll
        .mockImplementationOnce((query, params, callback) => {
          callback(null, [{ category: 'algebra' }]);
        })
        .mockImplementationOnce((query, callback) => {
          callback(new Error('Type error'));
        });

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { count: 10 });
      });

      await expect(ProblemsService.getAggregateData())
        .rejects.toThrow('Type error');
    });

    it('should handle empty results', async () => {
      mockAll
        .mockImplementationOnce((query, params, callback) => {
          callback(null, []);
        })
        .mockImplementationOnce((query, callback) => {
          callback(null, []);
        });

      const result = await ProblemsService.getAggregateData();

      expect(result.totalCategories).toBe(0);
      expect(result.categories).toEqual([]);
      expect(result.totalProblems).toBe(0);
    });
  });
});