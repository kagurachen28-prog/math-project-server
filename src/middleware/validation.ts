import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { Request, Response, NextFunction } from 'express';
import { ApiError } from '@iamtouchskyer/math-project-types';

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

export const validateRequest = (schema: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validate = ajv.compile(schema);
    const valid = validate(req.body);
    
    if (!valid) {
      const error: ApiError = {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: validate.errors,
        timestamp: new Date().toISOString()
      };
      return res.status(400).json(error);
    }
    
    next();
  };
};

export const validateQuery = (schema: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validate = ajv.compile(schema);
    const valid = validate(req.query);
    
    if (!valid) {
      const error: ApiError = {
        code: 'VALIDATION_ERROR',
        message: 'Query validation failed',
        details: validate.errors,
        timestamp: new Date().toISOString()
      };
      return res.status(400).json(error);
    }
    
    next();
  };
};

export const validateParams = (schema: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validate = ajv.compile(schema);
    const valid = validate(req.params);
    
    if (!valid) {
      const error: ApiError = {
        code: 'VALIDATION_ERROR',
        message: 'Path parameters validation failed',
        details: validate.errors,
        timestamp: new Date().toISOString()
      };
      return res.status(400).json(error);
    }
    
    next();
  };
};