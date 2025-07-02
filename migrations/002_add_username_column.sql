-- Migration: Add username column to users table
-- This migration adds the username column required for username-based authentication

-- Add username column to users table
ALTER TABLE users ADD COLUMN username TEXT UNIQUE;

-- Create index for faster username lookups
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- Update existing users to have a username based on their email
-- This ensures backward compatibility
UPDATE users 
SET username = LOWER(SUBSTR(email, 1, INSTR(email, '@') - 1))
WHERE username IS NULL AND email IS NOT NULL;