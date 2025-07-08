/**
 * Knowledge Point Controller - Handles knowledge point related HTTP requests
 */
import { Request, Response } from 'express';
import knowledgeService from '../services/knowledgeService';
import { 
  ApiResponse, 
  KnowledgePoint, 
  Category,
  KnowledgeProgress,
  ApiErrorCode,
  PaginationQuery,
  FilterQuery 
} from '@iamtouchskyer/math-project-types';

// Query interfaces
interface KnowledgePointsQuery extends PaginationQuery, FilterQuery {
  category?: string;
  subcategory?: string;
  language?: string;
}

interface CategoryQuery {
  category?: string;
  subcategory?: string;
}

interface FormulaQuery extends PaginationQuery {
  category?: string;
  subcategory?: string;
  lang?: string;
  locale?: string;
}

// Response interfaces for knowledge endpoints
interface CategoryCountResponse {
  count: number;
}

interface CategoryListResponse {
  categories: string[];
}

interface FormulaListResponse {
  data: KnowledgePoint[];
  total: number;
}

interface AggregateDataResponse {
  categories: {
    list: string[];
    count: number;
    details: Record<string, number>;
  };
  subcategories: {
    details: Record<string, Record<string, number>>;
  };
  totalKnowledgePoints: number;
}

/**
 * Safely parse JSON string - consistent with knowledgeService implementation
 */
function safeJsonParse(jsonString: string, defaultValue: any = [], id: number = 0): any {
  if (!jsonString) return defaultValue;
  if (typeof jsonString !== 'string') return jsonString;

  // If it starts with "以下是", this is not valid JSON
  if (jsonString.startsWith('以下是')) {
    console.warn(`ID: ${id} examples is not valid JSON format, but plain text`);
    return defaultValue;
  }

  try {
    // Fix common LaTeX escape issues
    let fixedJsonStr = jsonString;
    
    // 1. Fix \sqrt{\1 format errors
    fixedJsonStr = fixedJsonStr.replace(/\\sqrt{\\(\d)/g, '\\\\sqrt{$1');
    
    // 2. Fix incorrect escapes in \left(\frac
    fixedJsonStr = fixedJsonStr.replace(/\\left\(/g, '\\\\left(');
    
    // 3. Fix incorrect escapes in \right)
    fixedJsonStr = fixedJsonStr.replace(/\\right\)/g, '\\\\right)');
    
    // 4. Fix \} incorrect brace escapes
    fixedJsonStr = fixedJsonStr.replace(/\\}/g, '}');
    
    // 5. Fix \{ incorrect brace escapes
    fixedJsonStr = fixedJsonStr.replace(/\\{/g, '{');
    
    // 6. Fix \1, \2 etc incorrect number escapes
    fixedJsonStr = fixedJsonStr.replace(/\\(\d)/g, '$1');
    
    // 7. Fix \\ followed by illegal escape characters
    fixedJsonStr = fixedJsonStr.replace(/\\\\([^\\nrt"'/bfv])/g, '\\\\\\\\$1');

    return JSON.parse(fixedJsonStr);
  } catch (e) {
    console.warn(`Parsing examples failed, ID: ${id}`, e);
    return defaultValue;
  }
}

/**
 * Knowledge Point Controller - Handles all knowledge point related API endpoints
 */
const knowledgeController = {
  /**
   * Get knowledge points list
   */
  async getKnowledgePoints(req: Request<{}, {}, {}, KnowledgePointsQuery>, res: Response) {
    try {
      // Get filter parameters
      const filters = {
        category: req.query.category,
        subcategory: req.query.subcategory,
        language: req.query.language
      };
      
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      
      const response: ApiResponse<KnowledgePoint[]> = {
        success: true,
        data: knowledgePoints,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting knowledge points list:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },
  
  /**
   * Get knowledge points count
   */
  async getKnowledgePointsCount(req: Request<{}, {}, {}, CategoryQuery>, res: Response) {
    try {
      // Get filter parameters
      const filters = {
        category: req.query.category,
        subcategory: req.query.subcategory
      };
      
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      
      const response: ApiResponse<CategoryCountResponse> = {
        success: true,
        data: { count: knowledgePoints.length },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting knowledge points count:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },

  /**
   * Get category count
   */
  async getCategoryCount(req: Request, res: Response) {
    try {
      const categoriesAndSubcategories = await knowledgeService.getCategoriesAndSubcategories();
      
      const response: ApiResponse<CategoryCountResponse> = {
        success: true,
        data: { count: Object.keys(categoriesAndSubcategories).length },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting category count:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },

  /**
   * Get category list
   */
  async getCategoryList(req: Request, res: Response) {
    try {
      const categoriesAndSubcategories = await knowledgeService.getCategoriesAndSubcategories();
      
      const response: ApiResponse<CategoryListResponse> = {
        success: true,
        data: { categories: Object.keys(categoriesAndSubcategories) },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting category list:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },

  /**
   * Get subcategory count for specific category
   */
  async getSubcategoryCount(req: Request<{}, {}, {}, CategoryQuery>, res: Response) {
    try {
      const { category } = req.query;
      
      if (!category) {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.BAD_REQUEST,
            message: 'Category parameter is required',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(400).json(response);
      }

      const categoriesAndSubcategories = await knowledgeService.getCategoriesAndSubcategories();
      const subcategories = categoriesAndSubcategories[category] || [];
      
      const response: ApiResponse<CategoryCountResponse> = {
        success: true,
        data: { count: subcategories.length },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting subcategory count:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },

  /**
   * Get subcategory list for specific category
   */
  async getSubcategoryList(req: Request<{}, {}, {}, CategoryQuery>, res: Response) {
    try {
      const { category } = req.query;
      
      if (!category) {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.BAD_REQUEST,
            message: 'Category parameter is required',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(400).json(response);
      }

      const categoriesAndSubcategories = await knowledgeService.getCategoriesAndSubcategories();
      const subcategories = categoriesAndSubcategories[category] || [];
      
      const response: ApiResponse<{ subcategories: string[] }> = {
        success: true,
        data: { subcategories },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting subcategory list:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },

  /**
   * Get formula count for specific category
   */
  async getFormulaCount(req: Request<{}, {}, {}, CategoryQuery>, res: Response) {
    try {
      // Get filter parameters
      const filters = {
        category: req.query.category,
        subcategory: req.query.subcategory
      };
      
      // Here we assume formulas are knowledge points with specific markers
      // Actual implementation may need adjustment based on your data structure
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      const formulas = knowledgePoints.filter(point => 
        point.title && point.title.includes('公式'));
      
      const response: ApiResponse<CategoryCountResponse> = {
        success: true,
        data: { count: formulas.length },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting formula count:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },
  
  /**
   * Get formula list
   */
  async getFormulaList(req: Request<{category?: string}, {}, {}, FormulaQuery>, res: Response) {
    // Get category from path parameters or query parameters
    const category = req.params.category || req.query.category;
    const subcategory = req.query.subcategory;
    const limit = req.query.limit ? parseInt(req.query.limit.toString(), 10) : 10;
    const offset = req.query.offset ? parseInt(req.query.offset.toString(), 10) : 0;
    // Language parameter may come from req.query.lang or req.query.locale
    const lang = req.query.lang || req.query.locale || 'en';
    
    try {
      // Get filters
      const filters = {
        category,
        subcategory,
        language: lang // Add language filter
      };
      
      // Get all matching knowledge points
      const knowledgePoints = await knowledgeService.getKnowledgePoints(filters);
      
      // Fix data mapping, ensure each field has a value
      const formulas = knowledgePoints.map(point => {
        // Check if there's a content field, prioritize description or content
        let description = '';
        if (point.description) {
          description = point.description;
        } else if ((point as any).content) {
          description = (point as any).content;
        }
        
        // Return simplified data structure, only including fields needed for list page
        return {
          id: point.id,
          title: point.title || '',
          description: description,
          // Remove detailed_description and examples fields, not needed for list page
          category_key: (point as any).category_key,
          subcategory_key: (point as any).subcategory_key
        };
      });
      
      // Calculate total
      const total = formulas.length;
      
      // Apply pagination
      const paginatedFormulas = formulas.slice(offset, offset + limit);
      
      // Return response format expected by client
      const response: ApiResponse<FormulaListResponse> = {
        success: true,
        data: {
          data: paginatedFormulas as KnowledgePoint[],
          total: total
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting formula list:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  },
  
  /**
   * Get aggregate data
   */
  async getAggregateData(req: Request, res: Response) {
    try {
      // Get all categories and subcategories
      const categoriesAndSubcategories = await knowledgeService.getCategoriesAndSubcategories();
      
      // Get all knowledge points
      const allKnowledgePoints = await knowledgeService.getKnowledgePoints({});
      
      // Calculate knowledge point count for each category
      const categoryCounts: Record<string, number> = {};
      const subcategoryCounts: Record<string, Record<string, number>> = {};
      
      Object.keys(categoriesAndSubcategories).forEach(category => {
        // Calculate knowledge point count for each category
        categoryCounts[category] = allKnowledgePoints.filter(
          point => point.category === category
        ).length;
        
        // Initialize subcategory count
        subcategoryCounts[category] = {};
        
        // Calculate knowledge point count for each subcategory
        categoriesAndSubcategories[category].forEach(subcategory => {
          subcategoryCounts[category][subcategory] = allKnowledgePoints.filter(
            point => point.category === category && point.subcategory === subcategory
          ).length;
        });
      });
      
      // Assemble aggregate data
      const aggregateData: AggregateDataResponse = {
        categories: {
          list: Object.keys(categoriesAndSubcategories),
          count: Object.keys(categoriesAndSubcategories).length,
          details: categoryCounts
        },
        subcategories: {
          details: subcategoryCounts
        },
        totalKnowledgePoints: allKnowledgePoints.length
      };
      
      const response: ApiResponse<AggregateDataResponse> = {
        success: true,
        data: aggregateData,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Error getting aggregate data:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      res.status(500).json(response);
    }
  }
};

export default knowledgeController;