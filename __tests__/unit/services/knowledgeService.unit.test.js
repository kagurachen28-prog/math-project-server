// We need to test the safeJsonParse function separately
// Since it's not exported, we'll need to test it indirectly through the service methods

jest.mock('../../../src/data/repositories');

const { KnowledgeRepository } = require('../../../src/data/repositories');
const knowledgeService = require('../../../src/services/knowledgeService');

// Mock console methods to avoid test output noise
const originalWarn = console.warn;
const originalError = console.error;

beforeAll(() => {
  console.warn = jest.fn();
  console.error = jest.fn();
});

afterAll(() => {
  console.warn = originalWarn;
  console.error = originalError;
});

describe('KnowledgeService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getKnowledgePoints', () => {
    it('should get knowledge points with filters', async () => {
      const mockPoints = [
        { id: 1, title: 'Point 1', examples: '["example1"]' },
        { id: 2, title: 'Point 2', examples: 'plain text' }
      ];
      KnowledgeRepository.getKnowledgePoints = jest.fn().mockResolvedValue(mockPoints);

      const filters = { category: 'Math', language: 'en' };
      const result = await knowledgeService.getKnowledgePoints(filters);

      expect(KnowledgeRepository.getKnowledgePoints).toHaveBeenCalledWith(filters);
      expect(result[0]._examplesNeedsParsing).toBe(true);
      expect(result[1]._examplesNeedsParsing).toBe(true);
    });

    it('should handle errors', async () => {
      KnowledgeRepository.getKnowledgePoints = jest.fn().mockRejectedValue(new Error('DB error'));

      await expect(knowledgeService.getKnowledgePoints()).rejects.toThrow('DB error');
    });

    it('should handle points without examples', async () => {
      const mockPoints = [{ id: 1, title: 'Point 1' }];
      KnowledgeRepository.getKnowledgePoints = jest.fn().mockResolvedValue(mockPoints);

      const result = await knowledgeService.getKnowledgePoints();

      expect(result[0]._examplesNeedsParsing).toBeUndefined();
    });

    it('should handle non-string examples', async () => {
      const mockPoints = [
        { id: 1, title: 'Point 1', examples: { already: 'parsed' } }
      ];
      KnowledgeRepository.getKnowledgePoints = jest.fn().mockResolvedValue(mockPoints);

      const result = await knowledgeService.getKnowledgePoints();

      expect(result[0]._examplesNeedsParsing).toBeUndefined();
    });
  });

  describe('filterKnowledgePointsByLanguage', () => {
    it('should return points unchanged', () => {
      const points = [{ id: 1 }, { id: 2 }];
      const result = knowledgeService.filterKnowledgePointsByLanguage(points, 'en');
      expect(result).toEqual(points);
    });
  });

  describe('getCategoriesAndSubcategories', () => {
    it('should organize categories and subcategories', async () => {
      const mockRows = [
        { category_key: 'math', subcategory_key: 'algebra' },
        { category_key: 'math', subcategory_key: 'geometry' },
        { category_key: 'science', subcategory_key: 'physics' },
        { category_key: 'science', subcategory_key: 'physics' }, // duplicate
        { category_key: 'empty', subcategory_key: null }
      ];
      KnowledgeRepository.getCategoriesAndSubcategories = jest.fn().mockResolvedValue(mockRows);

      const result = await knowledgeService.getCategoriesAndSubcategories();

      expect(result).toEqual({
        math: ['algebra', 'geometry'],
        science: ['physics'],
        empty: []
      });
    });

    it('should handle errors', async () => {
      KnowledgeRepository.getCategoriesAndSubcategories = jest.fn()
        .mockRejectedValue(new Error('DB error'));

      await expect(knowledgeService.getCategoriesAndSubcategories())
        .rejects.toThrow('DB error');
    });
  });

  describe('getKnowledgePointById', () => {
    it('should get knowledge point by id', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        examples: '["example"]'
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1);

      expect(KnowledgeRepository.getKnowledgePointById).toHaveBeenCalledWith(1);
      expect(result._examplesNeedsParsing).toBe(true);
    });

    it('should handle multilingual content', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        content_i18n: '{"en": {"title": "English Title", "content": "English Content"}}'
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1, 'en');

      expect(result.title).toBe('English Title');
      expect(result.content).toBe('English Content');
    });

    it('should handle non-string content_i18n', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        content_i18n: { en: { title: 'English Title' } }
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1, 'en');

      expect(result.title).toBe('English Title');
    });

    it('should handle invalid content_i18n JSON', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        content_i18n: 'invalid json'
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1, 'en');

      expect(result.title).toBe('Test Point'); // Original title unchanged
    });

    it('should throw error when point not found', async () => {
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(null);

      await expect(knowledgeService.getKnowledgePointById(999))
        .rejects.toThrow('Knowledge point not found');
    });

    it('should handle non-string examples in getKnowledgePointById', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        examples: { already: 'parsed' }
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1);

      expect(result._examplesNeedsParsing).toBeUndefined();
    });

    it('should handle language not found in content_i18n', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        content_i18n: '{"en": {"title": "English Title"}}'
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1, 'fr');

      expect(result.title).toBe('Test Point'); // Original title unchanged
    });
  });

  describe('createKnowledgePoint', () => {
    it('should create knowledge point successfully', async () => {
      const knowledgePointData = {
        category: 'Math',
        title: 'New Point',
        content: 'Content',
        examples: '["example"]',
        related_knowledge_points: '[1, 2]',
        difficulty_level: 3
      };

      KnowledgeRepository.createKnowledgePoint = jest.fn()
        .mockResolvedValue({ lastID: 10 });
      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue({ id: 10, ...knowledgePointData });

      const result = await knowledgeService.createKnowledgePoint(knowledgePointData);

      expect(KnowledgeRepository.createKnowledgePoint).toHaveBeenCalledWith(knowledgePointData);
      expect(result.message).toBe('Knowledge point created successfully');
      expect(result.id).toBe(10);
    });

    it('should validate required fields', async () => {
      const invalidData = { title: 'Title only' };

      await expect(knowledgeService.createKnowledgePoint(invalidData))
        .rejects.toThrow('Category, title and content are required');
    });

    it('should handle optional fields', async () => {
      const minimalData = {
        category: 'Math',
        title: 'Title',
        content: 'Content'
      };

      KnowledgeRepository.createKnowledgePoint = jest.fn()
        .mockResolvedValue({ lastID: 10 });
      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue({ id: 10, ...minimalData });

      const result = await knowledgeService.createKnowledgePoint(minimalData);

      expect(KnowledgeRepository.createKnowledgePoint).toHaveBeenCalledWith(minimalData);
      expect(result.id).toBe(10);
    });

    it('should handle createKnowledgePoint errors', async () => {
      const knowledgePointData = {
        category: 'Math',
        title: 'New Point',
        content: 'Content'
      };

      KnowledgeRepository.createKnowledgePoint = jest.fn()
        .mockRejectedValue(new Error('DB error'));

      await expect(knowledgeService.createKnowledgePoint(knowledgePointData))
        .rejects.toThrow('DB error');
    });
  });

  describe('updateKnowledgePoint', () => {
    it('should update knowledge point successfully', async () => {
      const updateData = { title: 'Updated Title' };

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValueOnce({ id: 1, title: 'Old Title' })
        .mockResolvedValueOnce({ id: 1, title: 'Updated Title' });
      KnowledgeRepository.updateKnowledgePoint = jest.fn()
        .mockResolvedValue({ changes: 1 });

      const result = await knowledgeService.updateKnowledgePoint(1, updateData);

      expect(result.message).toBe('Knowledge point updated successfully');
      expect(result.title).toBe('Updated Title');
    });

    it('should handle language-specific update', async () => {
      const updateData = {
        language: 'en',
        language_content: { title: 'English Title' }
      };

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValueOnce({ id: 1 })
        .mockResolvedValueOnce({ id: 1, title: 'Updated' });
      KnowledgeRepository.updateKnowledgePointLanguage = jest.fn();

      const result = await knowledgeService.updateKnowledgePoint(1, updateData);

      expect(KnowledgeRepository.updateKnowledgePointLanguage)
        .toHaveBeenCalledWith(1, 'en', { title: 'English Title' });
      expect(result.message).toBe('Knowledge point updated successfully');
    });

    it('should throw error when point not found', async () => {
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(null);

      await expect(knowledgeService.updateKnowledgePoint(999, {}))
        .rejects.toThrow('Knowledge point not found');
    });

    it('should throw error when no changes made', async () => {
      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue({ id: 1 });
      KnowledgeRepository.updateKnowledgePoint = jest.fn()
        .mockResolvedValue({ changes: 0 });

      await expect(knowledgeService.updateKnowledgePoint(1, {}))
        .rejects.toThrow('No fields provided for update');
    });

    it('should handle updateKnowledgePoint errors', async () => {
      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue({ id: 1 });
      KnowledgeRepository.updateKnowledgePoint = jest.fn()
        .mockRejectedValue(new Error('Update error'));

      await expect(knowledgeService.updateKnowledgePoint(1, { title: 'Test' }))
        .rejects.toThrow('Update error');
    });
  });

  describe('deleteKnowledgePoint', () => {
    it('should delete knowledge point successfully', async () => {
      KnowledgeRepository.deleteKnowledgePoint = jest.fn()
        .mockResolvedValue({ changes: 1 });

      const result = await knowledgeService.deleteKnowledgePoint(1);

      expect(result.message).toBe('Knowledge point deleted successfully');
      expect(result.id).toBe(1);
    });

    it('should throw error when point not found', async () => {
      KnowledgeRepository.deleteKnowledgePoint = jest.fn()
        .mockResolvedValue({ changes: 0 });

      await expect(knowledgeService.deleteKnowledgePoint(999))
        .rejects.toThrow('Knowledge point not found');
    });

    it('should handle deleteKnowledgePoint errors', async () => {
      KnowledgeRepository.deleteKnowledgePoint = jest.fn()
        .mockRejectedValue(new Error('Delete error'));

      await expect(knowledgeService.deleteKnowledgePoint(1))
        .rejects.toThrow('Delete error');
    });
  });

  describe('searchKnowledgePoints', () => {
    it('should search knowledge points with keyword', async () => {
      const mockResults = [{ id: 1, title: 'Math' }, { id: 2, title: 'Mathematics' }];
      KnowledgeRepository.searchKnowledgePoints = jest.fn()
        .mockResolvedValue(mockResults);

      const result = await knowledgeService.searchKnowledgePoints('math');

      expect(KnowledgeRepository.searchKnowledgePoints).toHaveBeenCalledWith('math');
      expect(result).toEqual(mockResults);
    });

    it('should return all points when keyword is empty', async () => {
      const mockPoints = [{ id: 1 }, { id: 2 }];
      knowledgeService.getKnowledgePoints = jest.fn().mockResolvedValue(mockPoints);

      const result = await knowledgeService.searchKnowledgePoints('', 'en');

      expect(knowledgeService.getKnowledgePoints).toHaveBeenCalledWith({ language: 'en' });
      expect(result).toEqual(mockPoints);
    });

    it('should return all points when keyword is only whitespace', async () => {
      const mockPoints = [{ id: 1 }, { id: 2 }];
      knowledgeService.getKnowledgePoints = jest.fn().mockResolvedValue(mockPoints);

      const result = await knowledgeService.searchKnowledgePoints('   ', 'en');

      expect(knowledgeService.getKnowledgePoints).toHaveBeenCalledWith({ language: 'en' });
      expect(result).toEqual(mockPoints);
    });

    it('should filter by language when provided', async () => {
      const mockResults = [{ id: 1 }, { id: 2 }];
      KnowledgeRepository.searchKnowledgePoints = jest.fn()
        .mockResolvedValue(mockResults);
      knowledgeService.filterKnowledgePointsByLanguage = jest.fn()
        .mockReturnValue(mockResults);

      const result = await knowledgeService.searchKnowledgePoints('test', 'en');

      expect(knowledgeService.filterKnowledgePointsByLanguage)
        .toHaveBeenCalledWith(mockResults, 'en');
    });

    it('should handle errors', async () => {
      KnowledgeRepository.searchKnowledgePoints = jest.fn()
        .mockRejectedValue(new Error('Search error'));

      await expect(knowledgeService.searchKnowledgePoints('test'))
        .rejects.toThrow('Search error');
    });
  });

  describe('getRecommendedKnowledgePoints', () => {
    it('should get recommendations based on related points', async () => {
      const currentPoint = {
        id: 1,
        category_key: 'math',
        related_knowledge_points: '[2, 3, 4]'
      };
      const relatedPoints = [
        { id: 2, title: 'Related 1' },
        { id: 3, title: 'Related 2' },
        { id: 4, title: 'Related 3' }
      ];

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValueOnce(currentPoint)
        .mockResolvedValueOnce(relatedPoints[0])
        .mockResolvedValueOnce(relatedPoints[1])
        .mockResolvedValueOnce(relatedPoints[2]);

      const result = await knowledgeService.getRecommendedKnowledgePoints(1, 2);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe(2);
      expect(result[1].id).toBe(3);
    });

    it('should handle invalid related_knowledge_points JSON', async () => {
      const currentPoint = {
        id: 1,
        category_key: 'math',
        related_knowledge_points: 'invalid json'
      };

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue(currentPoint);
      KnowledgeRepository.getKnowledgePoints = jest.fn()
        .mockResolvedValue([
          { id: 2, category_key: 'math' },
          { id: 3, category_key: 'math' }
        ]);

      const result = await knowledgeService.getRecommendedKnowledgePoints(1, 2);

      expect(result).toHaveLength(2);
    });

    it('should supplement with category points when not enough related', async () => {
      const currentPoint = {
        id: 1,
        category_key: 'math',
        related_knowledge_points: '[2]'
      };

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValueOnce(currentPoint)
        .mockResolvedValueOnce({ id: 2, title: 'Related' });
      KnowledgeRepository.getKnowledgePoints = jest.fn()
        .mockResolvedValue([
          { id: 1, category_key: 'math' }, // current point
          { id: 2, category_key: 'math' }, // already in related
          { id: 3, category_key: 'math' },
          { id: 4, category_key: 'math' },
          { id: 5, category_key: 'math' }
        ]);

      Math.random = jest.fn().mockReturnValue(0.5);

      const result = await knowledgeService.getRecommendedKnowledgePoints(1, 3);

      expect(result).toHaveLength(3);
      expect(result[0].id).toBe(2); // Related point first
      // Other points from category
    });

    it('should handle null related points in results', async () => {
      const currentPoint = {
        id: 1,
        category_key: 'math',
        related_knowledge_points: '[2, 999]' // 999 doesn't exist
      };

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValueOnce(currentPoint)
        .mockResolvedValueOnce({ id: 2 })
        .mockResolvedValueOnce(null); // 999 not found

      KnowledgeRepository.getKnowledgePoints = jest.fn()
        .mockResolvedValue([]);

      const result = await knowledgeService.getRecommendedKnowledgePoints(1, 3);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(2);
    });

    it('should throw error when current point not found', async () => {
      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue(null);

      await expect(knowledgeService.getRecommendedKnowledgePoints(999))
        .rejects.toThrow('Knowledge point not found');
    });

    it('should handle points without related_knowledge_points field', async () => {
      const currentPoint = {
        id: 1,
        category_key: 'math'
        // No related_knowledge_points field
      };

      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockResolvedValue(currentPoint);
      KnowledgeRepository.getKnowledgePoints = jest.fn()
        .mockResolvedValue([
          { id: 2, category_key: 'math' },
          { id: 3, category_key: 'math' }
        ]);

      const result = await knowledgeService.getRecommendedKnowledgePoints(1, 2);

      expect(result).toHaveLength(2);
    });

    it('should handle getRecommendedKnowledgePoints errors', async () => {
      KnowledgeRepository.getKnowledgePointById = jest.fn()
        .mockRejectedValue(new Error('DB error'));

      await expect(knowledgeService.getRecommendedKnowledgePoints(1))
        .rejects.toThrow('DB error');
    });
  });

  // Add a test to cover the safeJsonParse function indirectly
  describe('JSON parsing edge cases', () => {
    it('should handle examples starting with "以下是" in getKnowledgePointById', async () => {
      const mockPoint = {
        id: 1,
        title: 'Test Point',
        examples: 'Here are some examples...'
      };
      KnowledgeRepository.getKnowledgePointById = jest.fn().mockResolvedValue(mockPoint);

      const result = await knowledgeService.getKnowledgePointById(1);

      expect(result._examplesNeedsParsing).toBe(true);
      expect(console.warn).not.toHaveBeenCalled(); // Since it's not being parsed
    });
  });
});