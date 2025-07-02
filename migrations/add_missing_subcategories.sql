-- Migration: Add all missing subcategories referenced by knowledge_points table
-- This will resolve foreign key constraint violations

-- First, ensure we have all the required categories
INSERT OR IGNORE INTO categories (key, display_order) VALUES 
('counting_and_probability', 7),
('numbers', 8),
('problem_solving', 9);

-- Add category translations for new categories (English)
INSERT OR IGNORE INTO categories_i18n (category_key, lang_code, name, description) VALUES
('counting_and_probability', 'en', 'Counting and Probability', 'Study of counting methods and probability theory'),
('numbers', 'en', 'Numbers', 'Study of number properties and operations'),
('problem_solving', 'en', 'Problem Solving', 'General problem solving strategies and techniques');

-- Add category translations for new categories (Chinese)
INSERT OR IGNORE INTO categories_i18n (category_key, lang_code, name, description) VALUES
('counting_and_probability', 'zh', '计数与概率', '计数方法和概率论的研究'),
('numbers', 'zh', '数论', '数字性质和运算的研究'),
('problem_solving', 'zh', '问题解决', '通用问题解决策略和技巧');

-- Add all missing subcategories for algebra
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('additional', 'algebra', 5),
('algebraic_manipulations', 'algebra', 6),
('arithmetic_sequences', 'algebra', 7),
('basic', 'algebra', 8),
('bijection', 'algebra', 9),
('binomial_theorem', 'algebra', 10),
('chicken_mcnugget', 'algebra', 11),
('complex_numbers', 'algebra', 12),
('complex_plane', 'algebra', 13),
('definition', 'algebra', 14),
('double_angle', 'algebra', 15),
('error_prevention', 'algebra', 16),
('floor_and_ceiling_functions', 'algebra', 17),
('gcd_and_lcm', 'algebra', 18),
('geometric_sequences', 'algebra', 19),
('half_angle', 'algebra', 20),
('mean_median_mode', 'algebra', 21),
('meta_solving', 'algebra', 22),
('modular_arithmetic', 'algebra', 23),
('p_adic_valuation', 'algebra', 24),
('periodicity', 'algebra', 25),
('product_to_sum', 'algebra', 26),
('properties', 'algebra', 27),
('pythagorean_identities', 'algebra', 28),
('reciprocal_identities', 'algebra', 29),
('remarks', 'algebra', 30),
('special_series', 'algebra', 31),
('speed_distance_and_time', 'algebra', 32),
('sum_to_product', 'algebra', 33),
('system_of_equations', 'algebra', 34),
('telescoping', 'algebra', 35),
('work_rate_and_time', 'algebra', 36);

-- Handle the special cases with spaces in the original data
UPDATE knowledge_points SET subcategory_key = 'algebraic_manipulations' WHERE subcategory_key = 'algebraic manipulations';
UPDATE knowledge_points SET subcategory_key = 'arithmetic_sequences' WHERE subcategory_key = 'arithmetic sequences';
UPDATE knowledge_points SET subcategory_key = 'binomial_theorem' WHERE subcategory_key = 'binomial theorem';
UPDATE knowledge_points SET subcategory_key = 'chicken_mcnugget' WHERE subcategory_key = 'chicken mcnugget';
UPDATE knowledge_points SET subcategory_key = 'complex_numbers' WHERE subcategory_key = 'complex numbers';
UPDATE knowledge_points SET subcategory_key = 'complex_plane' WHERE subcategory_key = 'complex plane';
UPDATE knowledge_points SET subcategory_key = 'double_angle' WHERE subcategory_key = 'double angle';
UPDATE knowledge_points SET subcategory_key = 'error_prevention' WHERE subcategory_key = 'error prevention';
UPDATE knowledge_points SET subcategory_key = 'floor_and_ceiling_functions' WHERE subcategory_key = 'floor and ceiling functions';
UPDATE knowledge_points SET subcategory_key = 'gcd_and_lcm' WHERE subcategory_key = 'gcd and lcm';
UPDATE knowledge_points SET subcategory_key = 'geometric_sequences' WHERE subcategory_key = 'geometric sequences';
UPDATE knowledge_points SET subcategory_key = 'half_angle' WHERE subcategory_key = 'half angle';
UPDATE knowledge_points SET subcategory_key = 'mean_median_mode' WHERE subcategory_key = 'mean, median, mode';
UPDATE knowledge_points SET subcategory_key = 'meta_solving' WHERE subcategory_key = 'meta-solving';
UPDATE knowledge_points SET subcategory_key = 'modular_arithmetic' WHERE subcategory_key = 'modular arithmetic';
UPDATE knowledge_points SET subcategory_key = 'p_adic_valuation' WHERE subcategory_key = 'p-adic valuation';
UPDATE knowledge_points SET subcategory_key = 'product_to_sum' WHERE subcategory_key = 'product to sum';
UPDATE knowledge_points SET subcategory_key = 'pythagorean_identities' WHERE subcategory_key = 'pythagorean identities';
UPDATE knowledge_points SET subcategory_key = 'reciprocal_identities' WHERE subcategory_key = 'reciprocal identities';
UPDATE knowledge_points SET subcategory_key = 'special_series' WHERE subcategory_key = 'special series';
UPDATE knowledge_points SET subcategory_key = 'speed_distance_and_time' WHERE subcategory_key = 'speed, distance, and time';
UPDATE knowledge_points SET subcategory_key = 'sum_to_product' WHERE subcategory_key = 'sum to product';
UPDATE knowledge_points SET subcategory_key = 'system_of_equations' WHERE subcategory_key = 'system of equations';
UPDATE knowledge_points SET subcategory_key = 'work_rate_and_time' WHERE subcategory_key = 'work, rate, and time';

-- Add subcategories for counting_and_probability
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('binomial_identities', 'counting_and_probability', 1),
('combinations', 'counting_and_probability', 2),
('counting_techniques', 'counting_and_probability', 3),
('error_prevention', 'counting_and_probability', 4),
('expectation', 'counting_and_probability', 5),
('factorials', 'counting_and_probability', 6),
('grid_counting', 'counting_and_probability', 7),
('inclusion_exclusion', 'counting_and_probability', 8),
('meta_solving', 'counting_and_probability', 9),
('permutations', 'counting_and_probability', 10),
('pigeonhole_principle', 'counting_and_probability', 11),
('probability', 'counting_and_probability', 12),
('recursion', 'counting_and_probability', 13),
('stars_and_bars', 'counting_and_probability', 14),
('states', 'counting_and_probability', 15),
('subsets', 'counting_and_probability', 16),
('test_strategies', 'counting_and_probability', 17),
('word_rearrangements', 'counting_and_probability', 18);

-- Update knowledge_points to use underscores
UPDATE knowledge_points SET subcategory_key = 'binomial_identities' WHERE subcategory_key = 'binomial identities';
UPDATE knowledge_points SET subcategory_key = 'counting_techniques' WHERE subcategory_key = 'counting techniques';
UPDATE knowledge_points SET subcategory_key = 'grid_counting' WHERE subcategory_key = 'grid counting';
UPDATE knowledge_points SET subcategory_key = 'inclusion_exclusion' WHERE subcategory_key = 'inclusion-exclusion';
UPDATE knowledge_points SET subcategory_key = 'pigeonhole_principle' WHERE subcategory_key = 'pigeonhole principle';
UPDATE knowledge_points SET subcategory_key = 'stars_and_bars' WHERE subcategory_key = 'stars and bars';
UPDATE knowledge_points SET subcategory_key = 'test_strategies' WHERE subcategory_key = 'test strategies';
UPDATE knowledge_points SET subcategory_key = 'word_rearrangements' WHERE subcategory_key = 'word rearrangements';

-- Add subcategories for geometry
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('angle_sum', 'geometry', 5),
('area', 'geometry', 6),
('basic_identities', 'geometry', 7),
('complex_plane', 'geometry', 8),
('conic_sections', 'geometry', 9),
('distance', 'geometry', 10),
('evaluation', 'geometry', 11),
('geometric_probability', 'geometry', 12),
('graphs', 'geometry', 13),
('laws', 'geometry', 14),
('lines', 'geometry', 15),
('meta_solving', 'geometry', 16),
('mnemonics', 'geometry', 17),
('polyhedra', 'geometry', 18),
('quadrilaterals', 'geometry', 19),
('solids', 'geometry', 20),
('unit_circle', 'geometry', 21);

-- Update geometry subcategories
UPDATE knowledge_points SET subcategory_key = 'angle_sum' WHERE subcategory_key = 'angle sum';
UPDATE knowledge_points SET subcategory_key = 'basic_identities' WHERE subcategory_key = 'basic identities';
UPDATE knowledge_points SET subcategory_key = 'complex_plane' WHERE subcategory_key = 'complex plane' AND category_key = 'geometry';
UPDATE knowledge_points SET subcategory_key = 'conic_sections' WHERE subcategory_key = 'conic sections';
UPDATE knowledge_points SET subcategory_key = 'geometric_probability' WHERE subcategory_key = 'geometric probability';
UPDATE knowledge_points SET subcategory_key = 'meta_solving' WHERE subcategory_key = 'meta-solving' AND category_key = 'geometry';
UPDATE knowledge_points SET subcategory_key = 'unit_circle' WHERE subcategory_key = 'unit circle';

-- Add subcategories for numbers
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('divisibility', 'numbers', 1),
('error_prevention', 'numbers', 2),
('gcd_and_lcm', 'numbers', 3),
('modular_arithmetic', 'numbers', 4),
('number_bases', 'numbers', 5),
('p_adic_valuation', 'numbers', 6),
('primes', 'numbers', 7),
('test_strategies', 'numbers', 8);

-- Update numbers subcategories
UPDATE knowledge_points SET subcategory_key = 'error_prevention' WHERE subcategory_key = 'error prevention' AND category_key = 'numbers';
UPDATE knowledge_points SET subcategory_key = 'gcd_and_lcm' WHERE subcategory_key = 'gcd and lcm' AND category_key = 'numbers';
UPDATE knowledge_points SET subcategory_key = 'modular_arithmetic' WHERE subcategory_key = 'modular arithmetic' AND category_key = 'numbers';
UPDATE knowledge_points SET subcategory_key = 'number_bases' WHERE subcategory_key = 'number bases';
UPDATE knowledge_points SET subcategory_key = 'p_adic_valuation' WHERE subcategory_key = 'p-adic valuation' AND category_key = 'numbers';
UPDATE knowledge_points SET subcategory_key = 'test_strategies' WHERE subcategory_key = 'test strategies' AND category_key = 'numbers';

-- Add subcategories for problem_solving
INSERT OR IGNORE INTO subcategories (key, category_key, display_order) VALUES
('error_prevention', 'problem_solving', 1),
('meta_solving', 'problem_solving', 2),
('test_strategies', 'problem_solving', 3);

-- Update problem_solving subcategories
UPDATE knowledge_points SET category_key = 'problem_solving' WHERE category_key = 'problem solving';
UPDATE knowledge_points SET subcategory_key = 'error_prevention' WHERE subcategory_key = 'error prevention' AND category_key = 'problem_solving';
UPDATE knowledge_points SET subcategory_key = 'meta_solving' WHERE subcategory_key = 'meta-solving' AND category_key = 'problem_solving';
UPDATE knowledge_points SET subcategory_key = 'test_strategies' WHERE subcategory_key = 'test strategies' AND category_key = 'problem_solving';

-- Add basic English translations for all new subcategories
INSERT OR IGNORE INTO subcategories_i18n (subcategory_key, category_key, lang_code, name, description) VALUES
-- Algebra subcategories
('additional', 'algebra', 'en', 'Additional Topics', 'Additional algebraic concepts'),
('algebraic_manipulations', 'algebra', 'en', 'Algebraic Manipulations', 'Techniques for manipulating algebraic expressions'),
('arithmetic_sequences', 'algebra', 'en', 'Arithmetic Sequences', 'Sequences with constant differences'),
('basic', 'algebra', 'en', 'Basic Algebra', 'Fundamental algebraic concepts'),
('bijection', 'algebra', 'en', 'Bijection', 'One-to-one correspondence'),
('binomial_theorem', 'algebra', 'en', 'Binomial Theorem', 'Expansion of binomial powers'),
('chicken_mcnugget', 'algebra', 'en', 'Chicken McNugget Theorem', 'Frobenius coin problem'),
('complex_numbers', 'algebra', 'en', 'Complex Numbers', 'Numbers with real and imaginary parts'),
('complex_plane', 'algebra', 'en', 'Complex Plane', 'Geometric representation of complex numbers'),
('definition', 'algebra', 'en', 'Definitions', 'Key algebraic definitions'),
('double_angle', 'algebra', 'en', 'Double Angle', 'Double angle formulas'),
('error_prevention', 'algebra', 'en', 'Error Prevention', 'Common mistakes to avoid'),
('floor_and_ceiling_functions', 'algebra', 'en', 'Floor and Ceiling Functions', 'Rounding functions'),
('gcd_and_lcm', 'algebra', 'en', 'GCD and LCM', 'Greatest common divisor and least common multiple'),
('geometric_sequences', 'algebra', 'en', 'Geometric Sequences', 'Sequences with constant ratios'),
('half_angle', 'algebra', 'en', 'Half Angle', 'Half angle formulas'),
('mean_median_mode', 'algebra', 'en', 'Mean, Median, Mode', 'Measures of central tendency'),
('meta_solving', 'algebra', 'en', 'Meta-Solving', 'Problem solving strategies'),
('modular_arithmetic', 'algebra', 'en', 'Modular Arithmetic', 'Arithmetic with remainders'),
('p_adic_valuation', 'algebra', 'en', 'p-adic Valuation', 'Prime power factorization'),
('periodicity', 'algebra', 'en', 'Periodicity', 'Periodic patterns and functions'),
('product_to_sum', 'algebra', 'en', 'Product to Sum', 'Converting products to sums'),
('properties', 'algebra', 'en', 'Properties', 'Algebraic properties'),
('pythagorean_identities', 'algebra', 'en', 'Pythagorean Identities', 'Trigonometric identities'),
('reciprocal_identities', 'algebra', 'en', 'Reciprocal Identities', 'Reciprocal trigonometric functions'),
('remarks', 'algebra', 'en', 'Remarks', 'Important notes and observations'),
('special_series', 'algebra', 'en', 'Special Series', 'Notable mathematical series'),
('speed_distance_and_time', 'algebra', 'en', 'Speed, Distance, and Time', 'Motion problems'),
('sum_to_product', 'algebra', 'en', 'Sum to Product', 'Converting sums to products'),
('system_of_equations', 'algebra', 'en', 'System of Equations', 'Multiple equations with multiple unknowns'),
('telescoping', 'algebra', 'en', 'Telescoping', 'Telescoping series and sums'),
('work_rate_and_time', 'algebra', 'en', 'Work, Rate, and Time', 'Work problems'),
-- Counting and Probability subcategories
('binomial_identities', 'counting_and_probability', 'en', 'Binomial Identities', 'Identities involving binomial coefficients'),
('combinations', 'counting_and_probability', 'en', 'Combinations', 'Selecting without regard to order'),
('counting_techniques', 'counting_and_probability', 'en', 'Counting Techniques', 'Methods for counting'),
('error_prevention', 'counting_and_probability', 'en', 'Error Prevention', 'Common counting mistakes'),
('expectation', 'counting_and_probability', 'en', 'Expectation', 'Expected values'),
('factorials', 'counting_and_probability', 'en', 'Factorials', 'Product of consecutive integers'),
('grid_counting', 'counting_and_probability', 'en', 'Grid Counting', 'Counting paths and arrangements on grids'),
('inclusion_exclusion', 'counting_and_probability', 'en', 'Inclusion-Exclusion', 'Principle of inclusion-exclusion'),
('meta_solving', 'counting_and_probability', 'en', 'Meta-Solving', 'Problem solving strategies'),
('permutations', 'counting_and_probability', 'en', 'Permutations', 'Ordered arrangements'),
('pigeonhole_principle', 'counting_and_probability', 'en', 'Pigeonhole Principle', 'Existence proofs'),
('probability', 'counting_and_probability', 'en', 'Probability', 'Likelihood of events'),
('recursion', 'counting_and_probability', 'en', 'Recursion', 'Recursive counting methods'),
('stars_and_bars', 'counting_and_probability', 'en', 'Stars and Bars', 'Distribution counting technique'),
('states', 'counting_and_probability', 'en', 'States', 'State-based counting'),
('subsets', 'counting_and_probability', 'en', 'Subsets', 'Counting subsets'),
('test_strategies', 'counting_and_probability', 'en', 'Test Strategies', 'Exam techniques'),
('word_rearrangements', 'counting_and_probability', 'en', 'Word Rearrangements', 'Anagram counting'),
-- Geometry subcategories
('angle_sum', 'geometry', 'en', 'Angle Sum', 'Sum of angles in figures'),
('area', 'geometry', 'en', 'Area', 'Measuring surface area'),
('basic_identities', 'geometry', 'en', 'Basic Identities', 'Fundamental geometric identities'),
('complex_plane', 'geometry', 'en', 'Complex Plane', 'Geometry in complex plane'),
('conic_sections', 'geometry', 'en', 'Conic Sections', 'Circles, ellipses, parabolas, hyperbolas'),
('distance', 'geometry', 'en', 'Distance', 'Measuring lengths and distances'),
('evaluation', 'geometry', 'en', 'Evaluation', 'Evaluating geometric expressions'),
('geometric_probability', 'geometry', 'en', 'Geometric Probability', 'Probability in geometric contexts'),
('graphs', 'geometry', 'en', 'Graphs', 'Geometric graphs and diagrams'),
('laws', 'geometry', 'en', 'Laws', 'Geometric laws and theorems'),
('lines', 'geometry', 'en', 'Lines', 'Properties of lines'),
('meta_solving', 'geometry', 'en', 'Meta-Solving', 'Problem solving strategies'),
('mnemonics', 'geometry', 'en', 'Mnemonics', 'Memory aids for geometry'),
('polyhedra', 'geometry', 'en', 'Polyhedra', '3D shapes with flat faces'),
('quadrilaterals', 'geometry', 'en', 'Quadrilaterals', 'Four-sided polygons'),
('solids', 'geometry', 'en', 'Solids', '3D geometric shapes'),
('unit_circle', 'geometry', 'en', 'Unit Circle', 'Circle with radius 1'),
-- Numbers subcategories
('divisibility', 'numbers', 'en', 'Divisibility', 'Divisibility rules and properties'),
('error_prevention', 'numbers', 'en', 'Error Prevention', 'Common number theory mistakes'),
('gcd_and_lcm', 'numbers', 'en', 'GCD and LCM', 'Greatest common divisor and least common multiple'),
('modular_arithmetic', 'numbers', 'en', 'Modular Arithmetic', 'Arithmetic with remainders'),
('number_bases', 'numbers', 'en', 'Number Bases', 'Different base number systems'),
('p_adic_valuation', 'numbers', 'en', 'p-adic Valuation', 'Prime power in factorization'),
('primes', 'numbers', 'en', 'Primes', 'Prime numbers and their properties'),
('test_strategies', 'numbers', 'en', 'Test Strategies', 'Exam techniques'),
-- Problem Solving subcategories
('error_prevention', 'problem_solving', 'en', 'Error Prevention', 'Avoiding common mistakes'),
('meta_solving', 'problem_solving', 'en', 'Meta-Solving', 'General problem solving strategies'),
('test_strategies', 'problem_solving', 'en', 'Test Strategies', 'Exam and competition strategies');