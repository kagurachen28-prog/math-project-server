// Mock database instance
const mockGet = jest.fn();
const mockAll = jest.fn();
const mockRun = jest.fn();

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
const ProblemService = require('../../../src/services/problemService');

describe('ProblemService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    uuidv4.mockReturnValue('test-uuid-123');
    
    const mockHash = {
      update: jest.fn().mockReturnThis(),
      digest: jest.fn().mockReturnValue('test-hash')
    };
    crypto.createHash = jest.fn().mockReturnValue(mockHash);
    
    // Restore console methods
    console.log = jest.fn();
    console.error = jest.fn();
    console.warn = jest.fn();
  });

  describe('getProblems', () => {
    it('should get problems with pagination', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 2 });
      });

      mockAll.mockImplementation((query, params, callback) => {
        callback(null, [
          {
            id: '1',
            stem_content: 'Test problem 1',
            stem_multimedia: null,
            category: 'algebra',
            type: 'multiple_choice',
            difficulty_level: 3,
            source: 'AMC',
            year: 2023,
            knowledge_tags: '["algebra"]',
            created_at: '2023-01-01',
            updated_at: '2023-01-01'
          },
          {
            id: '2',
            stem_content: null,
            stem_multimedia: '{"images": ["image1.png"]}',
            category: 'geometry',
            type: 'short_answer',
            difficulty_level: 4,
            knowledge_tags: '["geometry"]'
          }
        ]);
      });

      const result = await ProblemService.getProblems({}, 10, 0);

      expect(result.total).toBe(2);
      expect(result.problems).toHaveLength(2);
      expect(result.problems[0].content.statement).toBe('Test problem 1');
      expect(result.problems[1].content.statement).toBe('[Contains image: image1.png]');
    });

    it('should handle filters', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 0 });
      });
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, []);
      });

      await ProblemService.getProblems({ 
        difficulty: 3,
        type: 'multiple_choice',
        category: 'algebra',
        source: 'AMC',
        tag: 'algebra',
        min_difficulty: 2,
        max_difficulty: 4
      });

      expect(mockAll).toHaveBeenCalledWith(
        expect.stringContaining('WHERE'),
        expect.arrayContaining([3, 'multiple_choice', 'algebra', 'AMC', 2, 4]),
        expect.any(Function)
      );
    });

    it('should handle order by difficulty', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 0 });
      });
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, []);
      });

      await ProblemService.getProblems({}, 20, 0, 'difficulty', 'ASC');

      expect(mockAll).toHaveBeenCalledWith(
        expect.stringContaining("json_extract(metadata, '$.pedagogical.difficulty_level')"),
        expect.any(Array),
        expect.any(Function)
      );
    });

    it('should handle count errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('Count error'));
      });

      await expect(ProblemService.getProblems()).rejects.toThrow('Count error');
    });

    it('should handle fetch errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 10 });
      });
      mockAll.mockImplementation((query, params, callback) => {
        callback(new Error('Fetch error'));
      });

      await expect(ProblemService.getProblems()).rejects.toThrow('Fetch error');
    });

    it('should handle empty stem content', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 1 });
      });
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, [{
          id: '1',
          stem_content: null,
          stem_multimedia: null,
          knowledge_tags: '[]'
        }]);
      });

      const result = await ProblemService.getProblems();

      expect(result.problems[0].content.statement).toBe('Problem content has no text description');
    });

    it('should parse multimedia JSON', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 1 });
      });
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, [{
          id: '1',
          stem_content: null,
          stem_multimedia: '{"images": ["test.jpg"]}',
          knowledge_tags: '[]'
        }]);
      });

      const result = await ProblemService.getProblems();

      expect(result.problems[0].content.statement).toBe('[Contains image: test.jpg]');
    });

    it('should handle invalid multimedia JSON', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { total: 1 });
      });
      mockAll.mockImplementation((query, params, callback) => {
        callback(null, [{
          id: '1',
          stem_content: null,
          stem_multimedia: 'invalid json',
          knowledge_tags: '[]'
        }]);
      });

      const result = await ProblemService.getProblems();

      expect(result.problems[0].content.statement).toBe('Problem content has no text description');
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

      const result = await ProblemService.getProblemById('test-id');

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

      await expect(ProblemService.getProblemById('non-existent'))
        .rejects.toThrow('Problem not found');
    });

    it('should handle database errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemService.getProblemById('test-id'))
        .rejects.toThrow('DB error');
    });

    it('should handle JSON parse errors', async () => {
      const mockProblem = {
        id: 'test-id',
        content: 'invalid json',
        metadata: '{}',
        knowledge_tags: '[]'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, mockProblem);
      });

      await expect(ProblemService.getProblemById('test-id'))
        .rejects.toThrow('Error parsing problem data');
    });

    it('should process analysis fields', async () => {
      const mockProblem = {
        id: 'test-id',
        content: JSON.stringify({
          core: { stem: { content: 'Test' } },
          evaluation: { solution: { text_analysis: 'This is Chinese analysis' } }
        }),
        metadata: '{}',
        knowledge_tags: '[]'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, mockProblem);
      });

      const result = await ProblemService.getProblemById('test-id');

      expect(result.content.evaluation.solution.text_analysis_zh).toBe('This is Chinese analysis');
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
      source: 'AMC',
      year: 2023
    };

    it('should create problem successfully', async () => {
      mockRun.mockImplementation(function(query, params, callback) {
        callback.call({ lastID: 1 }, null);
      });

      const result = await ProblemService.createProblem(validProblemData);

      expect(mockRun).toHaveBeenCalled();
      expect(result.id).toBe('test-uuid-123');
      expect(result.message).toBe('Problem created successfully');
    });

    it('should validate required fields', async () => {
      const invalidData = { content: {} };

      await expect(ProblemService.createProblem(invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should validate missing core', async () => {
      const invalidData = {
        content: {
          evaluation: { solution: {} }
        }
      };

      await expect(ProblemService.createProblem(invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should validate missing stem', async () => {
      const invalidData = {
        content: {
          core: {},
          evaluation: { solution: {} }
        }
      };

      await expect(ProblemService.createProblem(invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should validate missing evaluation', async () => {
      const invalidData = {
        content: {
          core: { stem: { content: 'Test' } }
        }
      };

      await expect(ProblemService.createProblem(invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should handle database errors', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemService.createProblem(validProblemData))
        .rejects.toThrow('DB error');
    });

    it('should use default values', async () => {
      const minimalData = {
        content: {
          core: { stem: { content: 'Test' } },
          evaluation: { solution: {} }
        }
      };

      mockRun.mockImplementation(function(query, params, callback) {
        // Check that default values are used
        const metadata = JSON.parse(params[2]);
        expect(metadata.pedagogical.difficulty_level).toBe(3);
        expect(metadata.provenance.source).toBe('AMC');
        expect(metadata.provenance.year).toBe(new Date().getFullYear());
        callback.call({ lastID: 1 }, null);
      });

      await ProblemService.createProblem(minimalData);
    });

    it('should process Chinese analysis', async () => {
      const dataWithChineseAnalysis = {
        content: {
          core: { stem: { content: 'Test' } },
          evaluation: { solution: { text_analysis: 'This is Chinese analysis' } }
        }
      };

      mockRun.mockImplementation(function(query, params, callback) {
        const content = JSON.parse(params[1]);
        expect(content.evaluation.solution.text_analysis_zh).toBe('This is Chinese analysis');
        callback.call({ lastID: 1 }, null);
      });

      await ProblemService.createProblem(dataWithChineseAnalysis);
    });

    it('should process English analysis', async () => {
      const dataWithEnglishAnalysis = {
        content: {
          core: { stem: { content: 'Test' } },
          evaluation: { solution: { text_analysis: 'This is English' } }
        }
      };

      mockRun.mockImplementation(function(query, params, callback) {
        const content = JSON.parse(params[1]);
        expect(content.evaluation.solution.text_analysis_en).toBe('This is English');
        callback.call({ lastID: 1 }, null);
      });

      await ProblemService.createProblem(dataWithEnglishAnalysis);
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
        metadata: JSON.stringify({ pedagogical: { difficulty_level: 3 } }),
        knowledge_tags: '["algebra"]'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, existingProblem);
      });

      mockRun.mockImplementation(function(query, params, callback) {
        callback.call({ changes: 1 }, null);
      });

      const result = await ProblemService.updateProblem('test-id', validUpdateData);

      expect(result.message).toBe('Problem updated successfully');
      expect(result.difficulty).toBe(4);
    });

    it('should validate required fields', async () => {
      const invalidData = { content: {} };

      await expect(ProblemService.updateProblem('test-id', invalidData))
        .rejects.toThrow('Problem structure incomplete');
    });

    it('should throw error when problem not found', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, null);
      });

      await expect(ProblemService.updateProblem('non-existent', validUpdateData))
        .rejects.toThrow('Problem not found');
    });

    it('should handle get errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemService.updateProblem('test-id', validUpdateData))
        .rejects.toThrow('DB error');
    });

    it('should handle update errors', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { id: 'test-id', metadata: '{}', knowledge_tags: '[]' });
      });

      mockRun.mockImplementation((query, params, callback) => {
        callback(new Error('Update error'));
      });

      await expect(ProblemService.updateProblem('test-id', validUpdateData))
        .rejects.toThrow('Update error');
    });

    it('should throw error when no changes made', async () => {
      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { id: 'test-id', metadata: '{}', knowledge_tags: '[]' });
      });

      mockRun.mockImplementation(function(query, params, callback) {
        callback.call({ changes: 0 }, null);
      });

      await expect(ProblemService.updateProblem('test-id', validUpdateData))
        .rejects.toThrow('Problem not found or not updated');
    });

    it('should preserve existing metadata when not provided', async () => {
      const existingProblem = {
        id: 'test-id',
        metadata: JSON.stringify({ 
          pedagogical: { difficulty_level: 5 },
          provenance: { source: 'AMC10', year: 2020 }
        }),
        knowledge_tags: '["geometry"]'
      };

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, existingProblem);
      });

      mockRun.mockImplementation(function(query, params, callback) {
        const metadata = JSON.parse(params[1]);
        expect(metadata.provenance.source).toBe('AMC10');
        expect(metadata.provenance.year).toBe(2020);
        callback.call({ changes: 1 }, null);
      });

      const updateData = {
        content: {
          core: { stem: { content: 'Updated' } },
          evaluation: { solution: {} }
        }
      };

      await ProblemService.updateProblem('test-id', updateData);
    });
  });

  describe('deleteProblem', () => {
    it('should delete problem successfully', async () => {
      mockRun.mockImplementation(function(query, params, callback) {
        callback.call({ changes: 1 }, null);
      });

      const result = await ProblemService.deleteProblem('test-id');

      expect(result.message).toBe('Problem deleted successfully');
      expect(result.id).toBe('test-id');
    });

    it('should throw error when problem not found', async () => {
      mockRun.mockImplementation(function(query, params, callback) {
        callback.call({ changes: 0 }, null);
      });

      await expect(ProblemService.deleteProblem('non-existent'))
        .rejects.toThrow('Delete failed, problem not found');
    });

    it('should handle database errors', async () => {
      mockRun.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemService.deleteProblem('test-id'))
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

      const result = await ProblemService.getBatchProblems(['1', '2']);

      expect(result).toHaveLength(2);
      expect(mockAll).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id IN (?,?)'),
        ['1', '2'],
        expect.any(Function)
      );
    });

    it('should validate input', async () => {
      await expect(ProblemService.getBatchProblems(null))
        .rejects.toThrow('Please provide valid problem ID array');

      await expect(ProblemService.getBatchProblems([]))
        .rejects.toThrow('Please provide valid problem ID array');

      await expect(ProblemService.getBatchProblems('not-array'))
        .rejects.toThrow('Please provide valid problem ID array');
    });

    it('should limit batch size', async () => {
      const ids = new Array(51).fill('id');

      await expect(ProblemService.getBatchProblems(ids))
        .rejects.toThrow('Batch request cannot exceed 50 problems');
    });

    it('should handle database errors', async () => {
      mockAll.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemService.getBatchProblems(['1']))
        .rejects.toThrow('DB error');
    });

    it('should format problem data', async () => {
      const mockProblems = [{
        id: '1',
        content: JSON.stringify({
          core: {},
          evaluation: { solution: { text_analysis: 'This is Chinese' } }
        }),
        metadata: '{"pedagogical": {"difficulty_level": 4}}',
        knowledge_tags: '["algebra"]'
      }];

      mockAll.mockImplementation((query, params, callback) => {
        callback(null, mockProblems);
      });

      const result = await ProblemService.getBatchProblems(['1']);

      expect(result[0].difficulty).toBe(4);
      expect(result[0].content.evaluation.solution.text_analysis_zh).toBe('This is Chinese');
    });
  });

  describe('getAggregateData', () => {
    it('should get aggregate data for all types', async () => {
      // Mock categories query
      mockAll.mockImplementationOnce((query, params, callback) => {
        callback(null, [
          { category: 'algebra' },
          { category: 'geometry' },
          { category: null } // Should be filtered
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

      // Mock type counts query
      mockAll.mockImplementationOnce((query, callback) => {
        callback(null, [
          { type: 'official', count: 50 },
          { type: 'mock', count: 30 },
          { type: null, count: 5 } // Should be filtered
        ]);
      });

      const result = await ProblemService.getAggregateData();

      expect(result.totalCategories).toBe(2);
      expect(result.categories).toEqual(['algebra', 'geometry']);
      expect(result.categoryCounts).toEqual({ algebra: 20, geometry: 15 });
      expect(result.totalProblems).toBe(35);
      expect(result.types).toEqual({ official: 50, mock: 30 });
    });

    it('should filter by type', async () => {
      mockAll.mockImplementationOnce((query, params, callback) => {
        expect(params[0]).toBe('official');
        callback(null, [{ category: 'algebra' }]);
      });

      mockGet.mockImplementation((query, params, callback) => {
        callback(null, { count: 10 });
      });

      mockAll.mockImplementationOnce((query, callback) => {
        callback(null, [{ type: 'official', count: 50 }]);
      });

      const result = await ProblemService.getAggregateData('official');

      expect(result.totalCategories).toBe(1);
    });

    it('should handle category query errors', async () => {
      mockAll.mockImplementation((query, params, callback) => {
        callback(new Error('DB error'));
      });

      await expect(ProblemService.getAggregateData())
        .rejects.toThrow('DB error');
    });

    it('should handle count query errors', async () => {
      mockAll.mockImplementationOnce((query, params, callback) => {
        callback(null, [{ category: 'algebra' }]);
      });

      mockGet.mockImplementation((query, params, callback) => {
        callback(new Error('Count error'));
      });

      await expect(ProblemService.getAggregateData())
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

      await expect(ProblemService.getAggregateData())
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

      const result = await ProblemService.getAggregateData();

      expect(result.totalCategories).toBe(0);
      expect(result.categories).toEqual([]);
      expect(result.totalProblems).toBe(0);
    });
  });

  describe('buildFilterQuery', () => {
    it('should build query with difficulty filter', () => {
      const result = ProblemService.buildFilterQuery({ difficulty: '3' });
      expect(result.whereClause).toContain("difficulty_level') = ?");
      expect(result.params).toEqual([3]);
    });

    it('should build query with type filter', () => {
      const result = ProblemService.buildFilterQuery({ type: 'multiple_choice' });
      expect(result.whereClause).toContain("question_type.type') = ?");
      expect(result.params).toEqual(['multiple_choice']);
    });

    it('should handle multiple filters', () => {
      const result = ProblemService.buildFilterQuery({
        difficulty: '4',
        type: 'multiple_choice',
        category: 'algebra'
      });
      expect(result.whereClause).toContain(' AND ');
      expect(result.params).toEqual([4, 'multiple_choice', 'algebra']);
    });

    it('should return empty where clause for no filters', () => {
      const result = ProblemService.buildFilterQuery({});
      expect(result.whereClause).toBe('');
      expect(result.params).toEqual([]);
    });

    it('should handle min and max difficulty', () => {
      const result = ProblemService.buildFilterQuery({
        min_difficulty: '2',
        max_difficulty: '4'
      });
      expect(result.whereClause).toContain('>= ?');
      expect(result.whereClause).toContain('<= ?');
      expect(result.params).toEqual([2, 4]);
    });

    it('should handle tag filter', () => {
      const result = ProblemService.buildFilterQuery({ tag: 'geometry' });
      expect(result.whereClause).toContain(`knowledge_tags LIKE '%geometry%'`);
      expect(result.params).toEqual([]);
    });

    it('should handle source filter', () => {
      const result = ProblemService.buildFilterQuery({ source: 'AMC' });
      expect(result.whereClause).toContain("provenance.source') = ?");
      expect(result.params).toEqual(['AMC']);
    });
  });

  describe('processAnalysisFields', () => {
    it('should set main analysis from zh when missing', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis_zh: 'Chinese analysis'
          }
        }
      };

      ProblemService.processAnalysisFields(content);

      expect(content.evaluation.solution.text_analysis).toBe('Chinese analysis');
    });

    it('should set main analysis from en when missing and no zh', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis_en: 'English analysis'
          }
        }
      };

      ProblemService.processAnalysisFields(content);

      expect(content.evaluation.solution.text_analysis).toBe('English analysis');
    });

    it('should detect and set Chinese analysis', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis: 'This is Chinese analysis'
          }
        }
      };

      ProblemService.processAnalysisFields(content);

      expect(content.evaluation.solution.text_analysis_zh).toBe('This is Chinese analysis');
    });

    it('should detect and set English analysis', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis: 'This is English'
          }
        }
      };

      ProblemService.processAnalysisFields(content);

      expect(content.evaluation.solution.text_analysis_en).toBe('This is English');
    });

    it('should not overwrite existing language-specific fields', () => {
      const content = {
        evaluation: {
          solution: {
            text_analysis: 'Main',
            text_analysis_zh: 'Chinese',
            text_analysis_en: 'English'
          }
        }
      };

      ProblemService.processAnalysisFields(content);

      expect(content.evaluation.solution.text_analysis_zh).toBe('Chinese');
      expect(content.evaluation.solution.text_analysis_en).toBe('English');
    });

    it('should handle content without evaluation', () => {
      const content = { core: {} };

      // Should not throw
      ProblemService.processAnalysisFields(content);

      expect(content).toEqual({ core: {} });
    });

    it('should handle content without solution', () => {
      const content = { evaluation: {} };

      // Should not throw
      ProblemService.processAnalysisFields(content);

      expect(content).toEqual({ evaluation: {} });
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

      const result = ProblemService.formatProblemData(row);

      expect(result.difficulty).toBe(4);
      expect(result.content.evaluation.solution.text_analysis_zh).toBe('This is Chinese analysis');
    });

    it('should handle already parsed fields', () => {
      const row = {
        id: 'test-id',
        content: { core: {} },
        metadata: { pedagogical: { difficulty_level: 5 } },
        knowledge_tags: ['geometry']
      };

      const result = ProblemService.formatProblemData(row);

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

      const result = ProblemService.formatProblemData(row);

      expect(result.difficulty).toBe(3); // default
    });

    it('should throw on parse errors', () => {
      const row = {
        id: 'test-id',
        content: 'invalid json'
      };

      expect(() => ProblemService.formatProblemData(row))
        .toThrow();
    });

    it('should handle missing difficulty level', () => {
      const row = {
        id: 'test-id',
        content: '{"core": {}}',
        metadata: '{"pedagogical": {}}',
        knowledge_tags: '[]'
      };

      const result = ProblemService.formatProblemData(row);

      expect(result.difficulty).toBe(3); // default
    });

    it('should handle non-string knowledge_tags', () => {
      const row = {
        id: 'test-id',
        content: '{"core": {}}',
        metadata: '{}',
        knowledge_tags: null
      };

      const result = ProblemService.formatProblemData(row);

      expect(result.knowledge_tags).toEqual([]);
    });
  });
});