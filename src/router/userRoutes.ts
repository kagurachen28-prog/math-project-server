import { Router } from 'express';
import { Request, Response } from 'express';
import { LoginRequest, UpdateUserRequest } from '@iamtouchskyer/math-project-types';
import userService from '../services/userService';

const router = Router();

/**
 * POST /api/users/login
 * User login endpoint
 */
router.post('/login', async (req: Request<{}, {}, LoginRequest>, res: Response) => {
  const result = await userService.login(req.body);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(401).json(result);
  }
});

/**
 * GET /api/users/:id
 * Get user by ID
 */
router.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
  const userId = parseInt(req.params.id);
  
  if (isNaN(userId)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_ID',
      message: 'User ID must be a number'
    });
  }
  
  const result = await userService.getUserById(userId);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(404).json(result);
  }
});

/**
 * PUT /api/users/:id
 * Update user information
 */
router.put('/:id', async (req: Request<{ id: string }, {}, UpdateUserRequest>, res: Response) => {
  const userId = parseInt(req.params.id);
  
  if (isNaN(userId)) {
    return res.status(400).json({
      success: false,
      error: 'INVALID_ID',
      message: 'User ID must be a number'
    });
  }
  
  // In real app, verify user can only update their own profile or admin can update any
  const result = await userService.updateUser(userId, req.body);
  
  if (result.success) {
    res.json(result);
  } else {
    res.status(404).json(result);
  }
});

export default router;