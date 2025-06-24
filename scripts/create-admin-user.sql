-- Script to create an admin user for testing
-- Password is 'admin123' (you should change this in production)

-- First, create the user_roles table if it doesn't exist
CREATE TABLE IF NOT EXISTS user_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    role_name TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user_profile(id),
    UNIQUE(user_id, role_name)
);

-- Insert an admin user (if not exists)
-- Email: admin@example.com
-- Password: admin123 (bcrypt hash)
INSERT OR IGNORE INTO user_profile (username, email, password, created_at)
VALUES (
    'admin',
    'admin@example.com',
    '$2b$10$YourHashedPasswordHere', -- Replace with actual bcrypt hash
    datetime('now')
);

-- Get the user ID
-- Add admin role for the admin user
INSERT OR IGNORE INTO user_roles (user_id, role_name)
SELECT id, 'admin' 
FROM user_profile 
WHERE email = 'admin@example.com';

-- Also add teacher role for admin (optional)
INSERT OR IGNORE INTO user_roles (user_id, role_name)
SELECT id, 'teacher' 
FROM user_profile 
WHERE email = 'admin@example.com';

-- View the created user and roles
SELECT 
    u.id,
    u.username,
    u.email,
    GROUP_CONCAT(r.role_name) as roles
FROM user_profile u
LEFT JOIN user_roles r ON u.id = r.user_id
WHERE u.email = 'admin@example.com'
GROUP BY u.id;