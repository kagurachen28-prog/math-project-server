-- Migration: Fix user roles and add missing category tables
-- Date: 2025-07-02
-- Description: 
--   1. Add role column to users table to differentiate student/teacher
--   2. Keep is_admin for admin-only identification
--   3. Create categories and subcategories tables with proper foreign keys

-- Step 1: Add role column to users table
ALTER TABLE users ADD COLUMN role TEXT CHECK(role IN ('student', 'teacher')) DEFAULT 'student';

-- Step 2: Create categories table
CREATE TABLE IF NOT EXISTS categories (
    key VARCHAR(50) PRIMARY KEY,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Step 3: Create categories_i18n table for internationalization
CREATE TABLE IF NOT EXISTS categories_i18n (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_key VARCHAR(50) NOT NULL,
    lang_code VARCHAR(10) NOT NULL CHECK(lang_code IN ('en', 'zh')),
    name TEXT NOT NULL,
    description TEXT,
    FOREIGN KEY (category_key) REFERENCES categories(key) ON DELETE CASCADE,
    UNIQUE(category_key, lang_code)
);

-- Step 4: Create subcategories table
CREATE TABLE IF NOT EXISTS subcategories (
    key VARCHAR(50) NOT NULL,
    category_key VARCHAR(50) NOT NULL,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (category_key, key),
    FOREIGN KEY (category_key) REFERENCES categories(key) ON DELETE CASCADE
);

-- Step 5: Create subcategories_i18n table
CREATE TABLE IF NOT EXISTS subcategories_i18n (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subcategory_key VARCHAR(50) NOT NULL,
    category_key VARCHAR(50) NOT NULL,
    lang_code VARCHAR(10) NOT NULL CHECK(lang_code IN ('en', 'zh')),
    name TEXT NOT NULL,
    description TEXT,
    FOREIGN KEY (category_key, subcategory_key) REFERENCES subcategories(category_key, key) ON DELETE CASCADE,
    UNIQUE(category_key, subcategory_key, lang_code)
);

-- Step 6: Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active);
CREATE INDEX IF NOT EXISTS idx_categories_order ON categories(display_order);
CREATE INDEX IF NOT EXISTS idx_subcategories_category ON subcategories(category_key);
CREATE INDEX IF NOT EXISTS idx_subcategories_active ON subcategories(is_active);
CREATE INDEX IF NOT EXISTS idx_subcategories_order ON subcategories(category_key, display_order);

-- Step 7: Update existing foreign key constraint on category_formulas
-- First, we need to drop the existing table and recreate it with proper foreign key
DROP TABLE IF EXISTS category_formulas_temp;

CREATE TABLE category_formulas_temp (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_key VARCHAR(50) NOT NULL,
    formula_name TEXT NOT NULL,
    formula_content TEXT NOT NULL,
    difficulty_level INTEGER DEFAULT 1 CHECK(difficulty_level BETWEEN 1 AND 5),
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_key) REFERENCES categories(key) ON DELETE CASCADE
);

-- Copy data from old table to new (if exists)
INSERT INTO category_formulas_temp SELECT * FROM category_formulas WHERE EXISTS (SELECT 1 FROM category_formulas LIMIT 1);

-- Drop old table and rename new one
DROP TABLE IF EXISTS category_formulas;
ALTER TABLE category_formulas_temp RENAME TO category_formulas;

-- Recreate index
CREATE INDEX idx_category_formulas_category ON category_formulas(category_key);
CREATE INDEX idx_category_formulas_difficulty ON category_formulas(difficulty_level);

-- Step 8: Add comment explaining the user authentication design
-- is_admin: Boolean flag specifically for admin users (can be TRUE only for admins)
-- role: Enum to differentiate between regular users (student/teacher)
-- This allows for:
--   - Regular users: is_admin=FALSE, role='student' or 'teacher'
--   - Admin users: is_admin=TRUE, role can be NULL or any value (ignored when is_admin=TRUE)