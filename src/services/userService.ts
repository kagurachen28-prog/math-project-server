import { User, ApiResponse, LoginRequest, UpdateUserRequest } from '@iamtouchskyer/math-project-types';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// Mock database (replace with actual database queries)
const users: Map<number, User> = new Map();

export class UserService {
  /**
   * Authenticate user with email and password
   */
  async login(credentials: LoginRequest): Promise<ApiResponse<{ user: User; token: string }>> {
    try {
      // Find user by email (mock implementation)
      const user = Array.from(users.values()).find(u => u.email === credentials.email);
      
      if (!user) {
        return {
          success: false,
          error: 'Invalid credentials',
          message: 'User not found'
        };
      }
      
      // In real implementation, compare hashed passwords
      // const isValid = await bcrypt.compare(credentials.password, user.password);
      
      // Generate JWT token
      const token = jwt.sign(
        { id: user.id, email: user.email, is_admin: user.is_admin },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '24h' }
      );
      
      return {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            is_admin: user.is_admin,
            created_at: user.created_at
          },
          token
        }
      };
    } catch (error) {
      return {
        success: false,
        error: 'LOGIN_ERROR',
        message: error instanceof Error ? error.message : 'Login failed'
      };
    }
  }
  
  /**
   * Get user by ID
   */
  async getUserById(id: number): Promise<ApiResponse<User>> {
    const user = users.get(id);
    
    if (!user) {
      return {
        success: false,
        error: 'USER_NOT_FOUND',
        message: `User with ID ${id} not found`
      };
    }
    
    return {
      success: true,
      data: user
    };
  }
  
  /**
   * Update user information
   */
  async updateUser(id: number, updates: UpdateUserRequest): Promise<ApiResponse<User>> {
    const user = users.get(id);
    
    if (!user) {
      return {
        success: false,
        error: 'USER_NOT_FOUND',
        message: `User with ID ${id} not found`
      };
    }
    
    // Update user fields
    const updatedUser: User = {
      ...user,
      ...updates,
      updated_at: new Date().toISOString()
    };
    
    users.set(id, updatedUser);
    
    return {
      success: true,
      data: updatedUser,
      message: 'User updated successfully'
    };
  }
  
  /**
   * Create a new user (for demo purposes)
   */
  async createUser(userData: Omit<User, 'id' | 'created_at'>): Promise<ApiResponse<User>> {
    const id = users.size + 1;
    const newUser: User = {
      ...userData,
      id,
      created_at: new Date().toISOString()
    };
    
    users.set(id, newUser);
    
    return {
      success: true,
      data: newUser,
      message: 'User created successfully'
    };
  }
}

export default new UserService();