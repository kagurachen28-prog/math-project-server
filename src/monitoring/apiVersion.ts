import { Request, Response, NextFunction } from 'express';
import { logger } from '../middleware/logging';

export const versionMonitoring = (req: Request, res: Response, next: NextFunction) => {
  const clientVersion = req.headers['x-api-version'] as string;
  const serverVersion = process.env.API_VERSION || 'v1';
  
  if (clientVersion && clientVersion !== serverVersion) {
    logger.warn({
      message: 'API version mismatch',
      clientVersion,
      serverVersion,
      url: req.url,
      user: req.user?.id
    });
    
    // 设置响应头提示客户端
    res.setHeader('X-API-Version', serverVersion);
    res.setHeader('X-API-Deprecated', clientVersion < serverVersion ? 'true' : 'false');
  }
  
  next();
};

export const deprecationWarning = (deprecatedIn: string, removeIn: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    logger.warn({
      message: 'Deprecated endpoint accessed',
      endpoint: req.path,
      method: req.method,
      deprecatedIn,
      removeIn,
      user: req.user?.id
    });
    
    res.setHeader('X-Deprecated', 'true');
    res.setHeader('X-Deprecated-Since', deprecatedIn);
    res.setHeader('X-Sunset', removeIn);
    
    next();
  };
};