import express, { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import AppleStrategy from 'passport-apple';
import { Strategy as WeChatStrategy } from 'passport-wechat';
import bcrypt from 'bcrypt';
import { validateSchema } from '../middleware/schemaValidation';
import authController from '../controllers/authController';
import UserModel from '../models/UserModel';
import { 
  ApiResponse, 
  LoginRequest, 
  RegisterRequest, 
  ChangePasswordRequest,
  ApiErrorCode,
  LoginResponse,
  RegisterResponse,
  ChangePasswordResponse
} from '@iamtouchskyer/math-project-types';

const router = express.Router();

// !IMPORTANT: DO NOT REMOVE - CORS Configuration
// This is required to allow cross-origin requests from the frontend
router.use((req: Request, res: Response, next: NextFunction) => {
  // Allow all routes under /api/ to bypass pre-flight
  if (req.path.startsWith('/api/')) {
    res.header('Access-Control-Allow-Origin', process.env.FRONTEND_URL || 'http://localhost:3000');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Credentials', 'true');
    
    if (req.method === 'OPTIONS') {
      // Log preflight requests for debugging
      console.log(`CORS Preflight request for: ${req.path}`);
      return res.sendStatus(200);
    }
  }
  next();
});

// Enhanced CORS error handling
router.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err.message.includes('CORS')) {
    console.error('CORS Error:', {
      path: req.path,
      origin: req.headers.origin,
      method: req.method,
      error: err.message
    });
    
    const response: ApiResponse<never> = {
      success: false,
      error: {
        code: ApiErrorCode.FORBIDDEN,
        message: 'Cross-Origin Request blocked. Please check CORS configuration.',
        timestamp: new Date().toISOString(),
        path: req.path
      }
    };
    return res.status(403).json(response);
  }
  next(err);
});

// Passport serialization/deserialization
passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: number, done) => {
  try {
    const user = await UserModel.getUserById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// Local strategy configuration
passport.use(new LocalStrategy(
  {
    usernameField: 'email',
    passwordField: 'password'
  },
  async (email, password, done) => {
    try {
      const user = await UserModel.getUserByEmail(email);
      if (!user) return done(null, false, { message: 'Incorrect email.' });
      
      const isMatch = await UserModel.verifyPassword(password, user.password_hash);
      if (!isMatch) return done(null, false, { message: 'Incorrect password.' });
      
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }
));

// Initialize users table with admin if it doesn't exist already
const initializeUserTable = async () => {
  try {
    // Check if users table exists, throw exception if not to let BaseRepository create it
    const userCount = await UserModel.getTotalUserCount();
    
    if (userCount === 0) {
      console.log('No users found in database. Use the admin-tools.js script to create an administrator.');
      console.log('Example: node admin-tools.js create-admin <email> <password>');
    }
  } catch (err) {
    console.error('Error initializing users table:', err);
  }
};

// Call initialization function
initializeUserTable();

// Basic Auth login endpoint
router.post('/login', authController.login);

// Password setup endpoint for accounts without passwords
router.post('/setup-password', authController.setupPassword);

// Add token refresh endpoint
router.post('/refresh-token', authController.authenticate, authController.refreshToken);

// Register endpoint - No authentication required
router.post('/register', validateSchema('user'), authController.register);

// Logout endpoint
router.post('/logout', (req: Request, res: Response) => {
  const response: ApiResponse<void> = {
    success: true,
    metadata: {
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    }
  };
  res.json(response);
});

// Change password endpoint with typed request/response
interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    [key: string]: any;
  };
}

router.post('/change-password', authController.authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { currentPassword, newPassword }: ChangePasswordRequest = req.body;
    const userId = req.user?.id;
    
    if (!userId) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.UNAUTHORIZED,
          message: 'User not authenticated',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(401).json(response);
    }
    
    if (!currentPassword || !newPassword) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.VALIDATION_ERROR,
          message: 'Current password and new password are required',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(400).json(response);
    }
    
    // Get user from database
    const user = await UserModel.getUserById(userId);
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
    
    // Verify current password
    const isValidPassword = await UserModel.verifyPassword(currentPassword, user.password);
    if (!isValidPassword) {
      const response: ApiResponse<never> = {
        success: false,
        error: {
          code: ApiErrorCode.VALIDATION_ERROR,
          message: 'Current password is incorrect',
          timestamp: new Date().toISOString()
        }
      };
      return res.status(400).json(response);
    }
    
    // Update password
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await UserModel.updateUser(userId, { password: hashedNewPassword });
    
    const response: ApiResponse<ChangePasswordResponse> = {
      success: true,
      data: {
        message: 'Password changed successfully'
      },
      metadata: {
        timestamp: new Date().toISOString(),
        version: '1.0.0'
      }
    };
    res.json(response);
  } catch (error) {
    console.error('Password change error:', error);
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

// Export authentication middleware for other routes to use
export const authenticate = authController.authenticate;

// Export the router
export default router;