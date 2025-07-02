-- Add username column to users table
ALTER TABLE users ADD COLUMN username TEXT;

-- Create unique index on username
CREATE UNIQUE INDEX idx_users_username ON users(username);

-- Update existing users with usernames based on their names
UPDATE users SET username = 'admin' WHERE email = 'admin' AND name = 'Administrator';
UPDATE users SET username = 'touchskyer' WHERE email = 'xingjingx@gmail.com';
UPDATE users SET username = 'suri' WHERE email = 'surixing@outlook.com';

-- For other users, use the part before @ in email as username
UPDATE users 
SET username = LOWER(SUBSTR(email, 1, INSTR(email, '@') - 1))
WHERE username IS NULL AND email LIKE '%@%';