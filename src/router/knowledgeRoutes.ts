import express, { Request, Response } from 'express';
import knowledgeController from '../controllers/knowledgeController';
import { 
  ApiResponse, 
  KnowledgePoint, 
  Category,
  KnowledgeProgress,
  ApiErrorCode,
  PaginationQuery,
  FilterQuery 
} from '@iamtouchskyer/math-project-types';

const router = express.Router();

// Define interfaces for query parameters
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
}

// 1. Get category count
router.get('/knowledge/category/count', async (req: Request, res: Response) => {
  try {
    await knowledgeController.getCategoryCount(req, res);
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
});

// 2. Get category list
router.get('/knowledge/category/list', async (req: Request, res: Response) => {
  try {
    await knowledgeController.getCategoryList(req, res);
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
});

// 3. Get subcategory count for specific category
router.get('/knowledge/category/subcategory/count', async (req: Request<{}, {}, {}, CategoryQuery>, res: Response) => {
  try {
    await knowledgeController.getSubcategoryCount(req, res);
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
});

// 4. Get subcategory list for specific category
router.get('/knowledge/category/subcategory/list', async (req: Request<{}, {}, {}, CategoryQuery>, res: Response) => {
  try {
    await knowledgeController.getSubcategoryList(req, res);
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
});

// 5. Get knowledge points for specific category (with pagination)
router.get('/knowledge/points', async (req: Request<{}, {}, {}, KnowledgePointsQuery>, res: Response) => {
  try {
    await knowledgeController.getKnowledgePoints(req, res);
  } catch (error) {
    console.error('Error getting knowledge points:', error);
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
});

// 6. Get formula count for specific category
router.get('/knowledge/category/formula/count', async (req: Request<{}, {}, {}, CategoryQuery>, res: Response) => {
  try {
    await knowledgeController.getFormulaCount(req, res);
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
});

// 7. Get knowledge points count for specific category and subcategory
router.get('/knowledge/points/count', async (req: Request<{}, {}, {}, CategoryQuery>, res: Response) => {
  try {
    await knowledgeController.getKnowledgePointsCount(req, res);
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
});

// 8. Get formula list for specific category (with pagination) - using query parameters
router.get('/knowledge/category/formula/list', async (req: Request<{}, {}, {}, FormulaQuery>, res: Response) => {
  try {
    await knowledgeController.getFormulaList(req, res);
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
});

// 9. Get formula list for specific category (with pagination) - using path parameters, matches client calls
router.get('/knowledge/category/:category/formula/list', async (req: Request<{category: string}, {}, {}, FormulaQuery>, res: Response) => {
  try {
    await knowledgeController.getFormulaList(req, res);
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
});

// New aggregate endpoint - returns all category counts and lists in one call
router.get('/knowledge/aggregate', async (req: Request, res: Response) => {
  try {
    await knowledgeController.getAggregateData(req, res);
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
});

export default router;