/**
 * UserModel.js - User domain model that encapsulates user-related business logic
 * and provides an interface to the user repository.
 */

const UserRepository = require('../data/repositories/UserRepository');
const bcrypt = require('bcrypt');

/**
 * User Model class - handles all user-related operations and business logic
 */
class UserModel {
  /**
   * Get a user by their email address
   * @param {string} email - The email address of the user
   * @returns {Promise<Object|null>} The user object if found, null otherwise
   */
  static async getUserByEmail(email) {
    return UserRepository.getUserByEmail(email);
  }

  /**
   * Get a user by their username
   * @param {string} username - The username of the user
   * @returns {Promise<Object|null>} The user object if found, null otherwise
   */
  static async getUserByUsername(username) {
    return UserRepository.getUserByUsername(username);
  }

  /**
   * Get a user by username or email
   * @param {string} identifier - The username or email address
   * @returns {Promise<Object|null>} The user object if found, null otherwise
   */
  static async getUserByUsernameOrEmail(identifier) {
    // Check if it's an email (contains @)
    if (identifier.includes('@')) {
      return UserRepository.getUserByEmail(identifier);
    }
    // Otherwise, try username first, then email as fallback
    const userByUsername = await UserRepository.getUserByUsername(identifier);
    if (userByUsername) {
      return userByUsername;
    }
    // Fallback to email search in case user entered email without @
    return UserRepository.getUserByEmail(identifier);
  }

  /**
   * Get a user by their ID
   * @param {number} id - The user ID
   * @returns {Promise<Object|null>} The user object if found, null otherwise
   */
  static async getUserById(id) {
    return UserRepository.getUserById(id);
  }

  /**
   * Create a new user
   * @param {Object} userData - User data including email, password, etc.
   * @returns {Promise<Object>} The created user object
   */
  static async createUser(userData) {
    // Hash password if provided as plain text
    if (userData.plainPassword) {
      userData.password = await bcrypt.hash(userData.plainPassword, 10);
      delete userData.plainPassword; // Don't store plain password
    }
    
    return UserRepository.createUser(userData);
  }

  /**
   * Update a user
   * @param {number} id - The user ID
   * @param {Object} userData - Updated user data
   * @returns {Promise<Object>} The updated user object
   */
  static async updateUser(id, userData) {
    // Hash password if provided as plain text
    if (userData.plainPassword) {
      userData.password = await bcrypt.hash(userData.plainPassword, 10);
      delete userData.plainPassword; // Don't store plain password
    }
    
    return UserRepository.updateUser(id, userData);
  }

  /**
   * Verify a password against a hash
   * @param {string} password - Plain text password
   * @param {string} hash - Password hash to compare against
   * @returns {Promise<boolean>} True if password matches, false otherwise
   */
  static async verifyPassword(password, hash) {
    return bcrypt.compare(password, hash);
  }

  /**
   * Check if user table exists, create it if it doesn't
   * @returns {Promise<void>}
   */
  static async initializeUserTable() {
    return UserRepository.initializeUserTable();
  }

  /**
   * Get all users
   * @returns {Promise<Array>} Array of user objects
   */
  static async getAllUsers() {
    return UserRepository.getAllUsers();
  }

  /**
   * Delete a user
   * @param {number} id - The user ID to delete
   * @returns {Promise<boolean>} Success status
   */
  static async deleteUser(id) {
    return UserRepository.deleteUser(id);
  }

  /**
   * Get the total count of users in the database
   * @returns {Promise<number>} The total number of users
   */
  static async getTotalUserCount() {
    return UserRepository.getTotalUserCount();
  }

  /**
   * Check if a user needs to set up their password
   * @param {Object} user - User object retrieved from database
   * @returns {boolean} True if password setup is required
   */
  static needsPasswordSetup(user) {
    // Return true if user exists but has no password or password is empty
    // Note: Using 'password' field to match the database schema instead of 'password_hash'
    return user && (!user.password || user.password.trim() === '');
  }

  /**
   * Set initial password for a user who doesn't have one
   * @param {number} userId - The user ID
   * @param {string} password - New password to set
   * @returns {Promise<Object>} The updated user object
   */
  static async setInitialPassword(userId, password) {
    // Use bcrypt to hash the password
    const hashedPassword = await bcrypt.hash(password, 10);
    // Update using 'password' field to match the database schema
    return UserRepository.updateUser(userId, { password: hashedPassword });
  }

  /**
   * Update user profile
   * @param {number} userId - The user ID
   * @param {Object} profileData - Profile data to update
   * @returns {Promise<Object>} The updated user object
   */
  static async updateProfile(userId, profileData) {
    // Hash password if provided as plain text
    if (profileData.plainPassword) {
      profileData.password = await bcrypt.hash(profileData.plainPassword, 10);
      delete profileData.plainPassword; // Don't store plain password
    }
    
    return UserRepository.updateUser(userId, profileData);
  }

  /**
   * Validate user credentials
   * @param {string} identifier - Username or email
   * @param {string} password - Password to validate
   * @returns {Promise<Object|null>} User object if valid, null otherwise
   */
  static async validateCredentials(identifier, password) {
    const user = await this.getUserByUsernameOrEmail(identifier);
    if (!user || !user.password) {
      return null;
    }
    
    const isValid = await this.verifyPassword(password, user.password);
    return isValid ? user : null;
  }

  /**
   * Get user roles
   * @param {number} userId - The user ID
   * @returns {Promise<Array>} Array of role names
   */
  static async getUserRoles(userId) {
    try {
      const user = await UserRepository.getUserById(userId);
      return user && user.role ? [user.role] : ['student'];
    } catch (error) {
      console.error('Error fetching user roles:', error);
      return ['student']; // Default role
    }
  }
}

module.exports = UserModel;