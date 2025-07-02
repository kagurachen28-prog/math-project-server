-- Migration: Create categories and subcategories tables
-- Purpose: Create the base category structure for organizing problems and knowledge points

-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
  key VARCHAR(50) PRIMARY KEY,
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for display order
CREATE INDEX IF NOT EXISTS idx_categories_display_order ON categories(display_order);

-- Create subcategories table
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

-- Create indexes for subcategories
CREATE INDEX IF NOT EXISTS idx_subcategories_category_key ON subcategories(category_key);
CREATE INDEX IF NOT EXISTS idx_subcategories_display_order ON subcategories(display_order);

-- Create categories internationalization table
CREATE TABLE IF NOT EXISTS categories_i18n (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_key VARCHAR(50) NOT NULL,
  lang_code VARCHAR(10) NOT NULL CHECK(lang_code IN ('en', 'zh')),
  name TEXT NOT NULL,
  description TEXT,
  FOREIGN KEY (category_key) REFERENCES categories(key) ON DELETE CASCADE,
  UNIQUE(category_key, lang_code)
);

-- Create subcategories internationalization table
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

-- Insert initial categories
INSERT OR IGNORE INTO categories (key, display_order) VALUES 
('algebra', 1),
('geometry', 2),
('calculus', 3),
('probability', 4),
('number_theory', 5),
('combinatorics', 6);

-- Insert category translations (English)
INSERT OR IGNORE INTO categories_i18n (category_key, lang_code, name, description) VALUES
('algebra', 'en', 'Algebra', 'Study of mathematical symbols and rules for manipulating them'),
('geometry', 'en', 'Geometry', 'Study of shapes, sizes, and properties of space'),
('calculus', 'en', 'Calculus', 'Study of continuous change and motion'),
('probability', 'en', 'Probability', 'Study of random events and likelihood'),
('number_theory', 'en', 'Number Theory', 'Study of properties of integers'),
('combinatorics', 'en', 'Combinatorics', 'Study of counting and arrangement');

-- Insert category translations (Chinese)
INSERT OR IGNORE INTO categories_i18n (category_key, lang_code, name, description) VALUES
('algebra', 'zh', '代数', '研究数学符号及其操作规则'),
('geometry', 'zh', '几何', '研究形状、大小和空间属性'),
('calculus', 'zh', '微积分', '研究连续变化和运动'),
('probability', 'zh', '概率', '研究随机事件和可能性'),
('number_theory', 'zh', '数论', '研究整数的性质'),
('combinatorics', 'zh', '组合数学', '研究计数和排列');

-- Insert initial subcategories for algebra
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('linear_equations', 'algebra', 1),
('quadratic_equations', 'algebra', 2),
('polynomials', 'algebra', 3),
('inequalities', 'algebra', 4);

-- Insert subcategory translations for algebra (English)
INSERT OR IGNORE INTO subcategories_i18n (subcategory_key, category_key, lang_code, name, description) VALUES
('linear_equations', 'algebra', 'en', 'Linear Equations', 'Equations of degree one'),
('quadratic_equations', 'algebra', 'en', 'Quadratic Equations', 'Equations of degree two'),
('polynomials', 'algebra', 'en', 'Polynomials', 'Expressions with multiple terms'),
('inequalities', 'algebra', 'en', 'Inequalities', 'Mathematical expressions with inequality relations');

-- Insert subcategory translations for algebra (Chinese)
INSERT OR IGNORE INTO subcategories_i18n (subcategory_key, category_key, lang_code, name, description) VALUES
('linear_equations', 'algebra', 'zh', '一次方程', '一次方程式'),
('quadratic_equations', 'algebra', 'zh', '二次方程', '二次方程式'),
('polynomials', 'algebra', 'zh', '多项式', '包含多个项的表达式'),
('inequalities', 'algebra', 'zh', '不等式', '包含不等关系的数学表达式');

-- Insert initial subcategories for geometry
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('triangles', 'geometry', 1),
('circles', 'geometry', 2),
('polygons', 'geometry', 3),
('coordinate_geometry', 'geometry', 4);

-- Insert subcategory translations for geometry (English)
INSERT OR IGNORE INTO subcategories_i18n (subcategory_key, category_key, lang_code, name, description) VALUES
('triangles', 'geometry', 'en', 'Triangles', 'Three-sided polygons and their properties'),
('circles', 'geometry', 'en', 'Circles', 'Round plane figures and their properties'),
('polygons', 'geometry', 'en', 'Polygons', 'Multi-sided closed figures'),
('coordinate_geometry', 'geometry', 'en', 'Coordinate Geometry', 'Geometry using coordinate systems');

-- Insert subcategory translations for geometry (Chinese)
INSERT OR IGNORE INTO subcategories_i18n (subcategory_key, category_key, lang_code, name, description) VALUES
('triangles', 'geometry', 'zh', '三角形', '三边形及其性质'),
('circles', 'geometry', 'zh', '圆', '圆形平面图形及其性质'),
('polygons', 'geometry', 'zh', '多边形', '多边闭合图形'),
('coordinate_geometry', 'geometry', 'zh', '坐标几何', '使用坐标系的几何学');