/**
 * Authentication Controller - Handles user authentication related requests
 */
import { Request, Response, NextFunction } from 'express';
import authService from '../services/authService';
import UserModel from '../models/UserModel';
import { 
  ApiResponse, 
  LoginRequest, 
  RegisterRequest,
  SetupPasswordRequest,
  LoginResponse,
  RegisterResponse,
  RefreshTokenResponse,
  SetupPasswordResponse,
  ApiErrorCode,
  User
} from '@iamtouchskyer/math-project-types';

// Extend Express Request to include user
interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    userId?: number;
    email: string;
    [key: string]: any;
  };
}

/**
 * Authentication Controller - Handles user login, registration, and token refresh
 */
const authController = {
  /**
   * User login
   */
  async login(req: Request<{}, {}, LoginRequest>, res: Response) {
    const { email, password } = req.body;
    
    if (!email || !password) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.VALIDATION_ERROR,
          message: 'Email and password are required',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(400).json(response);
    }
    
    try {
      const result = await authService.validateCredentials(email, password);
      console.log('Login successful for:', email);
      console.log('User data being sent:', result.user);
      console.log('User roles:', result.user.roles);
      
      const response: ApiResponse<LoginResponse> = {
        success: true,
        data: {
          token: result.token,
          user: result.user as User,
          expiresIn: 7 * 24 * 60 * 60 // 7 days in seconds
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error: any) {
      console.error('Login error:', error);
      console.error('Error stack:', error.stack);
      
      // Return appropriate status code and message based on error type
      if (error.message === 'Invalid credentials') {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.UNAUTHORIZED,
            message: 'Invalid email or password',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(401).json(response);
      } else if (error.message === 'Account requires password setup') {
        const response: ApiResponse<any> = {
          success: false,
          error: {
            code: 'PASSWORD_SETUP_REQUIRED',
            message: 'This account requires password setup',
            timestamp: new Date().toISOString(),
            details: {
              requirePasswordSetup: true,
              userId: error.userId || null
            }
          }
        };
        return res.status(401).json(response);
      } else {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.INTERNAL_ERROR,
            message: 'Internal server error',
            timestamp: new Date().toISOString(),
            details: error.message
          }
        };
        return res.status(500).json(response);
      }
    }
  },

  /**
   * User registration
   */
  async register(req: Request<{}, {}, RegisterRequest>, res: Response) {
    const { email, password, name } = req.body;
    
    if (!email || !password) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.VALIDATION_ERROR,
          message: 'Email and password are required',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(400).json(response);
    }
    
    try {
      const result = await authService.registerUser(email, password, name, name);
      const response: ApiResponse<RegisterResponse> = {
        success: true,
        data: {
          token: result.token,
          user: result.user as User,
          expiresIn: 7 * 24 * 60 * 60 // 7 days in seconds
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.status(201).json(response);
    } catch (error: any) {
      console.error('Registration error:', error);
      
      if (error.message === 'Email already registered') {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.CONFLICT,
            message: 'Email already registered',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(409).json(response);
      } else if (error.message === 'Username already taken') {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.CONFLICT,
            message: 'Username already taken',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(409).json(response);
      } else {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.INTERNAL_ERROR,
            message: 'Internal server error',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(500).json(response);
      }
    }
  },

  /**
   * Authentication middleware - Verifies user token and adds user info to request
   */
  authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.UNAUTHORIZED,
          message: 'No token provided',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(401).json(response);
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
      const decoded = authService.verifyToken(token);
      
      // Add user info to request object
      req.user = decoded;
      
      // Continue to next middleware or route handler
      next();
    } catch (error: any) {
      console.error('Authentication error:', error);
      
      const errorCode = error.name === 'TokenExpiredError' ? ApiErrorCode.TOKEN_EXPIRED : ApiErrorCode.TOKEN_INVALID;
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: errorCode,
          message: 'Invalid or expired token',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(401).json(response);
    }
  },

  /**
   * Refresh authentication token
   */
  async refreshToken(req: AuthenticatedRequest, res: Response) {
    const userId = req.user?.userId || req.user?.id;
    const email = req.user?.email;
    
    if (!userId || !email) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.BAD_REQUEST,
          message: 'Invalid user information',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(400).json(response);
    }
    
    try {
      // Generate new token
      const token = authService.generateToken(userId, email);
      
      const response: ApiResponse<RefreshTokenResponse> = {
        success: true,
        data: {
          token,
          expiresIn: 7 * 24 * 60 * 60 // 7 days in seconds
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Token refresh error:', error);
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
   * Verify token
   */
  async verifyToken(req: Request, res: Response) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.UNAUTHORIZED,
          message: 'No token provided',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(401).json(response);
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
      const decoded = authService.verifyToken(token);
      const response: ApiResponse<{ valid: boolean; user: any }> = {
        success: true,
        data: {
          valid: true,
          user: decoded
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      res.json(response);
    } catch (error) {
      console.error('Token verification error:', error);
      const response: ApiResponse<{ valid: boolean }> = {
        success: false,
        data: {
          valid: false
        },
        error: {
          code: ApiErrorCode.TOKEN_INVALID,
          message: 'Invalid or expired token',
          timestamp: new Date().toISOString()
        }
      };
      res.status(401).json(response);
    }
  },

  /**
   * Setup initial password for passwordless accounts
   */
  async setupPassword(req: Request<{}, {}, SetupPasswordRequest>, res: Response) {
    const { email, password } = req.body;
    
    // Note: The original used userId, but SetupPasswordRequest uses email
    // We'll need to adapt this
    if (!email || !password) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.VALIDATION_ERROR,
          message: 'Email and password are required',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(400).json(response);
    }
    
    try {
      // Get user by email
      const user = await UserModel.getUserByEmail(email);
      
      if (!user) {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.NOT_FOUND,
            message: 'User not found',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(404).json(response);
      }
      
      // Verify user needs password setup
      if (!UserModel.needsPasswordSetup(user)) {
        const response: ApiResponse<never> = {
          success: false,
          error: {
            code: ApiErrorCode.BAD_REQUEST,
            message: 'User already has a password',
            timestamp: new Date().toISOString()
          }
        };
        return res.status(400).json(response);
      }
      
      // Set password
      await UserModel.setInitialPassword(user.id, password);
      
      // Generate token
      const token = authService.generateToken(user.id, user.email);
      
      // Return success response
      const response: ApiResponse<SetupPasswordResponse> = {
        success: true,
        data: {
          message: 'Password set successfully',
          token,
          user: {
            id: user.id,
            email: user.email,
            username: user.username,
            provider: user.provider,
            provider_id: user.provider_id,
            created_at: user.created_at,
            roles: user.roles || []
          } as User
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      return res.json(response);
    } catch (error) {
      console.error('Password setup error:', error);
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(500).json(response);
    }
  },
};

export default authController;