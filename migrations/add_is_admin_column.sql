-- Migration: Add is_admin column to users table
-- This migration adds a boolean is_admin field to identify admin users

-- Add is_admin column to users table
ALTER TABLE users ADD COLUMN is_admin BOOLEAN DEFAULT FALSE;

-- Update existing admin users (if any exist with role = 'admin')
UPDATE users SET is_admin = TRUE WHERE role = 'admin';

-- Create index for faster admin user queries
CREATE INDEX idx_users_is_admin ON users(is_admin);

-- View the updated table structure
-- SELECT sql FROM sqlite_master WHERE name = 'users';

-- Sample queries to verify the migration:
-- Check admin users: SELECT id, email, name, is_admin FROM users WHERE is_admin = TRUE;
-- Count admin users: SELECT COUNT(*) as admin_count FROM users WHERE is_admin = TRUE;