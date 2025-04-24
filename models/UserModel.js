/**
 * User Model
 * 
 * This model handles database operations for the users table
 * with schema validation for all operations.
 */

const BaseModel = require('./BaseModel');
const bcrypt = require('bcrypt');
const db = require('../data/db');

class UserModel extends BaseModel {
  /**
   * Create a new UserModel instance
   */
  constructor() {
    super('users', 'user'); // tableName = 'users', schemaName = 'user'
  }

  /**
   * Create a new user with password hashing
   * 
   * @param {Object} userData - User data to create
   * @param {string} userData.email - User email
   * @param {string} userData.password - User plain text password
   * @returns {Promise<Object>} Created user (without password)
   */
  async createUser(userData) {
    // Clone userData to avoid modifying the original
    const data = { ...userData };
    
    // Hash password if provided
    if (data.password) {
      data.password = await this.hashPassword(data.password);
    }
    
    // Ensure provider and provider_id are set for local accounts
    if (!data.provider) {
      data.provider = 'local';
    }
    
    if (!data.provider_id && data.provider === 'local') {
      data.provider_id = data.email;
    }
    
    // Default role if not provided
    if (!data.role) {
      data.role = 'student';
    }
    
    // Set created_at timestamp if not provided
    if (!data.created_at) {
      data.created_at = new Date().toISOString();
    }
    
    // Create the user
    const user = await this.create(data);
    
    // Don't return the password
    delete user.password;
    return user;
  }

  /**
   * Find a user by email
   * 
   * @param {string} email - User email
   * @returns {Promise<Object>} Found user or null
   */
  async findByEmail(email) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM ${this.tableName} WHERE email = ?`;
      db.get(sql, [email], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || null);
        }
      });
    });
  }

  /**
   * Find a user by provider and provider_id
   * 
   * @param {string} provider - Auth provider ('google', 'apple', etc.)
   * @param {string} providerId - Provider's user ID
   * @returns {Promise<Object>} Found user or null
   */
  async findByProvider(provider, providerId) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM ${this.tableName} WHERE provider = ? AND provider_id = ?`;
      db.get(sql, [provider, providerId], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || null);
        }
      });
    });
  }

  /**
   * Update a user's profile data
   * 
   * @param {number} id - User ID
   * @param {Object} profileData - Profile data to update
   * @returns {Promise<Object>} Updated user
   */
  async updateProfile(id, profileData) {
    // Don't allow updating sensitive fields via this method
    const allowedFields = [
      'name', 'avatar_url', 'metadata'
    ];
    
    const filteredData = Object.keys(profileData)
      .filter(key => allowedFields.includes(key))
      .reduce((obj, key) => {
        obj[key] = profileData[key];
        return obj;
      }, {});
    
    return await this.update(id, filteredData);
  }

  /**
   * Update a user's password
   * 
   * @param {number} id - User ID
   * @param {string} password - New plain text password
   * @returns {Promise<Object>} Success status
   */
  async updatePassword(id, password) {
    const hashedPassword = await this.hashPassword(password);
    return await this.update(id, { password: hashedPassword });
  }

  /**
   * Validate user credentials
   * 
   * @param {string} email - User email
   * @param {string} password - Plain text password to verify
   * @returns {Promise<Object>} User if valid, null if invalid
   */
  async validateCredentials(email, password) {
    const user = await this.findByEmail(email);
    
    if (!user || !user.password) {
      return null;
    }
    
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return null;
    }
    
    // Don't return the password
    delete user.password;
    return user;
  }

  /**
   * Update a user's status
   * 
   * @param {number} id - User ID
   * @param {string} status - New status ('active', 'inactive', 'suspended')
   * @returns {Promise<Object>} Updated user
   */
  async updateStatus(id, status) {
    const validStatuses = ['active', 'inactive', 'suspended'];
    
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status: ${status}. Must be one of: ${validStatuses.join(', ')}`);
    }
    
    return await this.update(id, { account_status: status });
  }

  /**
   * Hash a password
   * 
   * @private
   * @param {string} password - Plain text password
   * @returns {Promise<string>} Hashed password
   */
  async hashPassword(password) {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
  }
}

module.exports = new UserModel();