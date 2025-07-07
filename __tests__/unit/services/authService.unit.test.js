jest.mock('../../../src/models/UserModel');
jest.mock('jsonwebtoken');
jest.mock('bcrypt');

const authService = require('../../../src/services/authService');
const UserModel = require('../../../src/models/UserModel');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

describe('AuthService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test_secret';
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'admin_password';
  });

  describe('validateCredentials', () => {
    it('should successfully validate user credentials', async () => {
      const mockUser = {
        id: 1,
        email: 'test@example.com',
        username: 'testuser',
        password: 'hashed_password',
        is_admin: false
      };

      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(mockUser);
      UserModel.needsPasswordSetup = jest.fn().mockReturnValue(false);
      UserModel.verifyPassword = jest.fn().mockResolvedValue(true);
      jwt.sign = jest.fn().mockReturnValue('test_token');

      const result = await authService.validateCredentials('test@example.com', 'password123');

      expect(result).toEqual({
        token: 'test_token',
        user: {
          id: 1,
          email: 'test@example.com',
          username: 'testuser',
          name: 'testuser',
          roles: ['student']
        }
      });
    });

    it('should return admin roles for admin user', async () => {
      const mockUser = {
        id: 1,
        email: 'admin@example.com',
        username: 'admin',
        password: 'hashed_password',
        is_admin: true
      };

      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(mockUser);
      UserModel.needsPasswordSetup = jest.fn().mockReturnValue(false);
      UserModel.verifyPassword = jest.fn().mockResolvedValue(true);
      jwt.sign = jest.fn().mockReturnValue('admin_token');

      const result = await authService.validateCredentials('admin@example.com', 'password123');

      expect(result.user.roles).toEqual(['admin']);
    });

    it('should throw error when user not found', async () => {
      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(null);

      await expect(authService.validateCredentials('notfound@example.com', 'password'))
        .rejects.toThrow('Invalid credentials');
    });

    it('should throw error when user needs password setup', async () => {
      const mockUser = {
        id: 1,
        email: 'test@example.com',
        username: 'testuser',
        password: null
      };

      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(mockUser);
      UserModel.needsPasswordSetup = jest.fn().mockReturnValue(true);

      try {
        await authService.validateCredentials('test@example.com', 'password');
      } catch (error) {
        expect(error.message).toBe('Account requires password setup');
        expect(error.requirePasswordSetup).toBe(true);
        expect(error.userId).toBe(1);
      }
    });

    it('should throw error when password is invalid', async () => {
      const mockUser = {
        id: 1,
        email: 'test@example.com',
        username: 'testuser',
        password: 'hashed_password',
        is_admin: false
      };

      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(mockUser);
      UserModel.needsPasswordSetup = jest.fn().mockReturnValue(false);
      UserModel.verifyPassword = jest.fn().mockResolvedValue(false);

      await expect(authService.validateCredentials('test@example.com', 'wrong_password'))
        .rejects.toThrow('Invalid credentials');
    });

    it('should use admin fallback when bcrypt fails for admin user', async () => {
      const mockUser = {
        id: 1,
        email: 'admin@example.com',
        username: 'admin',
        password: 'hashed_password',
        is_admin: true
      };

      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(mockUser);
      UserModel.needsPasswordSetup = jest.fn().mockReturnValue(false);
      UserModel.verifyPassword = jest.fn().mockRejectedValue(new Error('bcrypt error'));
      jwt.sign = jest.fn().mockReturnValue('admin_token');

      const result = await authService.validateCredentials('admin', 'admin_password');

      expect(result.token).toBe('admin_token');
    });

    it('should throw bcrypt error for non-admin user', async () => {
      const mockUser = {
        id: 1,
        email: 'test@example.com',
        username: 'testuser',
        password: 'hashed_password',
        is_admin: false
      };

      UserModel.getUserByUsernameOrEmail = jest.fn().mockResolvedValue(mockUser);
      UserModel.needsPasswordSetup = jest.fn().mockReturnValue(false);
      UserModel.verifyPassword = jest.fn().mockRejectedValue(new Error('bcrypt error'));

      await expect(authService.validateCredentials('test@example.com', 'password'))
        .rejects.toThrow('bcrypt error');
    });
  });

  describe('generateToken', () => {
    it('should generate token with correct payload', () => {
      const mockToken = 'generated_token';
      jwt.sign = jest.fn().mockReturnValue(mockToken);

      const token = authService.generateToken(1, 'test@example.com', false);

      expect(jwt.sign).toHaveBeenCalledWith(
        {
          id: 1,
          email: 'test@example.com',
          is_admin: false,
          roles: ['student']
        },
        'test_secret',
        { expiresIn: '7d' }
      );
      expect(token).toBe(mockToken);
    });

    it('should generate admin token with admin roles', () => {
      const mockToken = 'admin_token';
      jwt.sign = jest.fn().mockReturnValue(mockToken);

      const token = authService.generateToken(1, 'admin@example.com', true);

      expect(jwt.sign).toHaveBeenCalledWith(
        {
          id: 1,
          email: 'admin@example.com',
          is_admin: true,
          roles: ['admin']
        },
        'test_secret',
        { expiresIn: '7d' }
      );
    });

    it('should use custom expiration time', () => {
      jwt.sign = jest.fn().mockReturnValue('token');

      authService.generateToken(1, 'test@example.com', false, '30d');

      expect(jwt.sign).toHaveBeenCalledWith(
        expect.any(Object),
        'test_secret',
        { expiresIn: '30d' }
      );
    });
  });

  describe('verifyToken', () => {
    it('should successfully verify valid token', () => {
      const mockPayload = {
        id: 1,
        email: 'test@example.com',
        is_admin: false,
        roles: ['student']
      };
      jwt.verify = jest.fn().mockReturnValue(mockPayload);

      const result = authService.verifyToken('valid_token');

      expect(jwt.verify).toHaveBeenCalledWith('valid_token', 'test_secret');
      expect(result).toEqual(mockPayload);
    });

    it('should throw error for invalid token', () => {
      jwt.verify = jest.fn().mockImplementation(() => {
        throw new Error('jwt malformed');
      });

      expect(() => authService.verifyToken('invalid_token'))
        .toThrow('Invalid or expired token');
    });

    it('should throw error for expired token', () => {
      jwt.verify = jest.fn().mockImplementation(() => {
        throw new Error('jwt expired');
      });

      expect(() => authService.verifyToken('expired_token'))
        .toThrow('Invalid or expired token');
    });
  });

  describe('registerUser', () => {
    it('should successfully register new user', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      UserModel.getUserByUsername = jest.fn().mockResolvedValue(null);
      bcrypt.hash = jest.fn().mockResolvedValue('hashed_password');
      UserModel.createUser = jest.fn().mockResolvedValue({ lastID: 1 });
      jwt.sign = jest.fn().mockReturnValue('new_user_token');

      const result = await authService.registerUser(
        'newuser@example.com',
        'password123',
        'newuser',
        'New User'
      );

      expect(result).toEqual({
        token: 'new_user_token',
        user: {
          id: 1,
          email: 'newuser@example.com',
          username: 'newuser',
          name: 'New User',
          roles: ['student']
        }
      });

      expect(UserModel.createUser).toHaveBeenCalledWith({
        name: 'New User',
        username: 'newuser',
        email: 'newuser@example.com',
        password: 'hashed_password',
        provider: 'local',
        provider_id: 'newuser@example.com'
      });
    });

    it('should use email prefix as username when username not provided', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      bcrypt.hash = jest.fn().mockResolvedValue('hashed_password');
      UserModel.createUser = jest.fn().mockResolvedValue({ lastID: 1 });
      jwt.sign = jest.fn().mockReturnValue('new_user_token');

      const result = await authService.registerUser(
        'testuser@example.com',
        'password123'
      );

      expect(result.user.username).toBe('testuser');
      expect(UserModel.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'testuser',
          name: 'testuser@example.com'
        })
      );
    });

    it('should throw error when email already exists', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue({ id: 1 });

      await expect(authService.registerUser('existing@example.com', 'password'))
        .rejects.toThrow('Email already registered');
    });

    it('should throw error when username already exists', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      UserModel.getUserByUsername = jest.fn().mockResolvedValue({ id: 1 });

      await expect(authService.registerUser('new@example.com', 'password', 'existinguser'))
        .rejects.toThrow('Username already taken');
    });

    it('should handle bcrypt hash error', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      UserModel.getUserByUsername = jest.fn().mockResolvedValue(null);
      bcrypt.hash = jest.fn().mockRejectedValue(new Error('Hash failed'));

      await expect(authService.registerUser('new@example.com', 'password'))
        .rejects.toThrow('Hash failed');
    });

    it('should handle database creation error', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      UserModel.getUserByUsername = jest.fn().mockResolvedValue(null);
      bcrypt.hash = jest.fn().mockResolvedValue('hashed_password');
      UserModel.createUser = jest.fn().mockRejectedValue(new Error('Database error'));

      await expect(authService.registerUser('new@example.com', 'password'))
        .rejects.toThrow('Database error');
    });

    it('should use name parameter when provided', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      UserModel.getUserByUsername = jest.fn().mockResolvedValue(null);
      bcrypt.hash = jest.fn().mockResolvedValue('hashed_password');
      UserModel.createUser = jest.fn().mockResolvedValue({ lastID: 1 });
      jwt.sign = jest.fn().mockReturnValue('token');

      await authService.registerUser(
        'user@example.com',
        'password',
        'username',
        'Full Name'
      );

      expect(UserModel.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Full Name'
        })
      );
    });

    it('should use username as name when name not provided', async () => {
      UserModel.getUserByEmail = jest.fn().mockResolvedValue(null);
      UserModel.getUserByUsername = jest.fn().mockResolvedValue(null);
      bcrypt.hash = jest.fn().mockResolvedValue('hashed_password');
      UserModel.createUser = jest.fn().mockResolvedValue({ lastID: 1 });
      jwt.sign = jest.fn().mockReturnValue('token');

      await authService.registerUser(
        'user@example.com',
        'password',
        'myusername'
      );

      expect(UserModel.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'myusername'
        })
      );
    });
  });
});