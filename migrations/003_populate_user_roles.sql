-- Migration: Populate user roles from existing data
-- Date: 2025-07-02
-- Description: 
--   This migration populates the new role column based on existing user data
--   and any implicit role information in the system

-- Step 1: Set default role for all existing users to 'student'
-- This is safe as the column was added with DEFAULT 'student'
UPDATE users 
SET role = 'student' 
WHERE role IS NULL;

-- Step 2: Update role for users who might be teachers based on certain criteria
-- This is a placeholder - you should adjust based on your actual business logic
-- For example, if you have a separate table tracking teachers or specific email patterns

-- Example 1: Update based on email domain (if teachers have specific email domains)
-- UPDATE users 
-- SET role = 'teacher' 
-- WHERE email LIKE '%@teacher.%' OR email LIKE '%@faculty.%';

-- Example 2: Update based on existing relationships (if you track who created exams)
UPDATE users 
SET role = 'teacher' 
WHERE id IN (
    SELECT DISTINCT creator_id 
    FROM exam_mock 
    WHERE creator_id IS NOT NULL
    UNION
    SELECT DISTINCT creator_id 
    FROM exam_ai_generated 
    WHERE creator_id IS NOT NULL
) AND is_admin = FALSE;

-- Step 3: Ensure admins have consistent data
-- Admins can have any role value, but let's set them to 'teacher' for consistency
UPDATE users 
SET role = 'teacher' 
WHERE is_admin = TRUE AND role IS NULL;

-- Step 4: Log the migration results for verification
SELECT 
    'Migration Summary:' as info,
    COUNT(*) as total_users,
    SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students,
    SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) as teachers,
    SUM(CASE WHEN is_admin = TRUE THEN 1 ELSE 0 END) as admins
FROM users;

-- Step 5: Add some sample categories and subcategories if they don't exist
-- (This helps ensure the foreign key constraints work properly)

-- Insert sample categories
INSERT OR IGNORE INTO categories (key, display_order, is_active) VALUES
    ('algebra', 1, TRUE),
    ('geometry', 2, TRUE),
    ('calculus', 3, TRUE),
    ('statistics', 4, TRUE),
    ('number_theory', 5, TRUE);

-- Insert sample category translations
INSERT OR IGNORE INTO categories_i18n (category_key, lang_code, name, description) VALUES
    ('algebra', 'en', 'Algebra', 'Study of mathematical symbols and rules for manipulating these symbols'),
    ('algebra', 'zh', '代数', '研究数学符号及其运算规则的学科'),
    ('geometry', 'en', 'Geometry', 'Study of shapes, sizes, and properties of space'),
    ('geometry', 'zh', '几何', '研究形状、大小和空间性质的学科'),
    ('calculus', 'en', 'Calculus', 'Study of continuous change and rates of change'),
    ('calculus', 'zh', '微积分', '研究连续变化和变化率的学科'),
    ('statistics', 'en', 'Statistics', 'Study of data collection, analysis, and interpretation'),
    ('statistics', 'zh', '统计学', '研究数据收集、分析和解释的学科'),
    ('number_theory', 'en', 'Number Theory', 'Study of integers and their properties'),
    ('number_theory', 'zh', '数论', '研究整数及其性质的学科');

-- Insert sample subcategories
INSERT OR IGNORE INTO subcategories (key, category_key, display_order, is_active) VALUES
    ('linear_equations', 'algebra', 1, TRUE),
    ('quadratic_equations', 'algebra', 2, TRUE),
    ('triangles', 'geometry', 1, TRUE),
    ('circles', 'geometry', 2, TRUE),
    ('derivatives', 'calculus', 1, TRUE),
    ('integrals', 'calculus', 2, TRUE);

-- Insert sample subcategory translations
INSERT OR IGNORE INTO subcategories_i18n (subcategory_key, category_key, lang_code, name, description) VALUES
    ('linear_equations', 'algebra', 'en', 'Linear Equations', 'Equations of the first degree'),
    ('linear_equations', 'algebra', 'zh', '线性方程', '一次方程'),
    ('quadratic_equations', 'algebra', 'en', 'Quadratic Equations', 'Equations of the second degree'),
    ('quadratic_equations', 'algebra', 'zh', '二次方程', '二次方程'),
    ('triangles', 'geometry', 'en', 'Triangles', 'Three-sided polygons'),
    ('triangles', 'geometry', 'zh', '三角形', '三边多边形'),
    ('circles', 'geometry', 'en', 'Circles', 'Round plane figures'),
    ('circles', 'geometry', 'zh', '圆', '圆形平面图形'),
    ('derivatives', 'calculus', 'en', 'Derivatives', 'Rate of change of functions'),
    ('derivatives', 'calculus', 'zh', '导数', '函数的变化率'),
    ('integrals', 'calculus', 'en', 'Integrals', 'Area under curves'),
    ('integrals', 'calculus', 'zh', '积分', '曲线下的面积');