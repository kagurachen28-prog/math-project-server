import { Router, Request, Response } from 'express';
import { ApiResponse } from '../types';

const router = Router();

interface HealthStatus {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  environment: string;
}

// Health check endpoint
router.get('/health', (_req: Request, res: Response) => {
  const response: ApiResponse<HealthStatus> = {
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development'
    }
  };
  res.json(response);
});

// Ready check endpoint - can be extended to check database, cache, etc.
router.get('/ready', async (_req: Request, res: Response) => {
  const response: ApiResponse<{ ready: boolean; services: Record<string, boolean> }> = {
    success: true,
    data: { 
      ready: true,
      services: {
        database: true,  // TODO: Add actual database check
        cache: true,     // TODO: Add cache check if applicable
      }
    }
  };
  res.json(response);
});

export default router;