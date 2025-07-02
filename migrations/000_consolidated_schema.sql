-- Consolidated Database Schema
-- This file contains the complete database schema as it exists in production
-- Last updated: 2025-06-29

-- Core User Tables
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    email TEXT NOT NULL,
    username TEXT UNIQUE,
    name TEXT,
    password TEXT,
    role TEXT CHECK(role IN ('student', 'teacher')) DEFAULT 'student',
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_id)
);

CREATE INDEX idx_users_is_admin ON users(is_admin);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_username ON users(username);

-- Competition Tables
CREATE TABLE competitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    abbreviation TEXT UNIQUE NOT NULL,
    country TEXT CHECK(length(country) = 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE competitions_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    competition_id INTEGER NOT NULL,
    lang_code TEXT NOT NULL CHECK(lang_code IN ('en', 'zh')),
    title TEXT NOT NULL,
    description TEXT,
    FOREIGN KEY (competition_id) REFERENCES competitions(id),
    UNIQUE(competition_id, lang_code)
);

CREATE TABLE competition_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    competition_id INTEGER NOT NULL,
    year INTEGER NOT NULL,
    rule_name TEXT NOT NULL,
    description TEXT,
    time_limit_minutes INTEGER DEFAULT 75,
    total_questions INTEGER DEFAULT 25,
    difficulty_levels TEXT,
    scoring_rules TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (competition_id) REFERENCES competitions(id),
    UNIQUE(competition_id, year, rule_name)
);

CREATE INDEX idx_competition_rules_competition ON competition_rules(competition_id);
CREATE INDEX idx_competition_rules_year ON competition_rules(year);
CREATE INDEX idx_competition_rules_active ON competition_rules(is_active);

-- Problem Tables
CREATE TABLE problems (
    id TEXT PRIMARY KEY,  -- UUID format
    content JSON NOT NULL,
    metadata JSON NOT NULL,
    knowledge_tags TEXT,
    difficulty_level INTEGER DEFAULT 3 CHECK (difficulty_level BETWEEN 1 AND 5),
    category VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_problems_created_at ON problems(created_at);
CREATE INDEX idx_problems_knowledge_tags ON problems(knowledge_tags);
CREATE INDEX idx_problems_difficulty ON problems(difficulty_level);
CREATE INDEX idx_problems_category ON problems(category);

-- Exam Tables
CREATE TABLE exam_official (
    id TEXT PRIMARY KEY,  -- UUID format
    competition_id INTEGER NOT NULL,
    year INTEGER NOT NULL CHECK(year BETWEEN 2000 AND 2100),
    paper_type TEXT NOT NULL CHECK(paper_type IN ('A', 'B', 'Final')),
    duration_minutes INTEGER CHECK(duration_minutes > 0),
    is_archived BOOLEAN DEFAULT FALSE,
    metadata JSON,
    FOREIGN KEY (competition_id) REFERENCES competitions(id),
    UNIQUE(competition_id, year, paper_type)
);

CREATE INDEX idx_exam_official_competition_year ON exam_official(competition_id, year);

CREATE TABLE exam_mock (
    id TEXT PRIMARY KEY,  -- UUID format
    creator_id TEXT NOT NULL,
    title TEXT NOT NULL CHECK(length(title) <= 100),
    description TEXT,
    is_public BOOLEAN DEFAULT FALSE,
    is_template BOOLEAN DEFAULT FALSE,
    tags TEXT,  -- JSON array
    duration_minutes INTEGER CHECK(duration_minutes > 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON
);

CREATE TABLE exam_ai_generated (
    id TEXT PRIMARY KEY,  -- UUID format
    creator_id TEXT NOT NULL,
    competition_id INTEGER NOT NULL,
    competition_rule_id INTEGER,
    year INTEGER NOT NULL,
    title TEXT NOT NULL,
    target_difficulty INTEGER DEFAULT 3 CHECK(target_difficulty BETWEEN 1 AND 5),
    is_public BOOLEAN DEFAULT FALSE,
    duration_minutes INTEGER DEFAULT 75,
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (competition_id) REFERENCES competitions(id),
    FOREIGN KEY (competition_rule_id) REFERENCES competition_rules(id)
);

CREATE INDEX idx_ai_exams_rule ON exam_ai_generated(competition_rule_id);
CREATE INDEX idx_ai_exams_creator ON exam_ai_generated(creator_id);
CREATE INDEX idx_ai_exams_public ON exam_ai_generated(is_public);
CREATE INDEX idx_ai_exams_generated ON exam_ai_generated(generated_at);

CREATE TABLE exam_problems (
    exam_id TEXT NOT NULL,
    exam_type TEXT NOT NULL CHECK(exam_type IN ('official', 'mock', 'ai')),
    problem_id TEXT NOT NULL,
    question_order INTEGER NOT NULL CHECK(question_order > 0),
    section TEXT,
    custom_score_rule JSON,
    PRIMARY KEY (exam_id, exam_type, problem_id),
    FOREIGN KEY (problem_id) REFERENCES problems(id)
);

CREATE INDEX idx_exam_problems_order ON exam_problems(exam_id, exam_type, question_order);

CREATE TABLE exam_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_id TEXT NOT NULL,
    exam_type TEXT NOT NULL,
    language TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(exam_id, exam_type, language)
);

CREATE INDEX idx_exam_details_exam_id ON exam_details(exam_id);
CREATE INDEX idx_exam_details_exam_type ON exam_details(exam_type);
CREATE INDEX idx_exam_details_language ON exam_details(language);

-- User Progress Tables
CREATE TABLE user_problem_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    problem_id TEXT NOT NULL,
    attempt_number INTEGER NOT NULL DEFAULT 1,
    answer TEXT,
    is_correct BOOLEAN NOT NULL DEFAULT 0,
    time_spent_seconds INTEGER,
    attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (problem_id) REFERENCES problems(id),
    UNIQUE(user_id, problem_id, attempt_number)
);

CREATE INDEX idx_problem_attempts_user ON user_problem_attempts(user_id);
CREATE INDEX idx_problem_attempts_problem ON user_problem_attempts(problem_id);
CREATE INDEX idx_problem_attempts_date ON user_problem_attempts(attempted_at);

CREATE TABLE user_knowledge_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    knowledge_point_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK(status IN ('not_started', 'in_progress', 'completed')),
    progress_percentage REAL DEFAULT 0.0 CHECK(progress_percentage >= 0 AND progress_percentage <= 100),
    last_accessed TIMESTAMP,
    completed_at TIMESTAMP,
    time_spent_minutes INTEGER DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (knowledge_point_id) REFERENCES knowledge_points(id),
    UNIQUE(user_id, knowledge_point_id)
);

CREATE INDEX idx_knowledge_progress_user ON user_knowledge_progress(user_id);
CREATE INDEX idx_knowledge_progress_status ON user_knowledge_progress(status);
CREATE INDEX idx_knowledge_progress_date ON user_knowledge_progress(last_accessed);

CREATE TABLE user_category_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category_key VARCHAR(50) NOT NULL,
    total_knowledge_points INTEGER DEFAULT 0,
    completed_knowledge_points INTEGER DEFAULT 0,
    in_progress_knowledge_points INTEGER DEFAULT 0,
    progress_percentage REAL DEFAULT 0.0,
    last_accessed TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, category_key)
);

CREATE INDEX idx_user_category_progress_user ON user_category_progress(user_id);

CREATE TABLE user_exam_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exam_id TEXT NOT NULL,
    exam_type TEXT NOT NULL CHECK(exam_type IN ('official', 'mock', 'ai')),
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    completed BOOLEAN DEFAULT 0,
    score REAL,
    total_score REAL,
    time_spent_minutes INTEGER,
    answers JSON,
    metadata JSON,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_exam_attempts_user ON user_exam_attempts(user_id);
CREATE INDEX idx_exam_attempts_exam ON user_exam_attempts(exam_id, exam_type);
CREATE INDEX idx_exam_attempts_date ON user_exam_attempts(started_at);

CREATE TABLE exam_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    exam_id TEXT NOT NULL,
    exam_type TEXT DEFAULT 'mock',
    score REAL NOT NULL,
    total_questions INTEGER NOT NULL,
    correct_answers INTEGER NOT NULL,
    time_spent_minutes INTEGER,
    status TEXT DEFAULT 'completed',
    is_passed BOOLEAN DEFAULT 0,
    submit_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Category Tables
CREATE TABLE categories (
    key VARCHAR(50) PRIMARY KEY,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_categories_active ON categories(is_active);
CREATE INDEX idx_categories_order ON categories(display_order);

CREATE TABLE categories_i18n (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_key VARCHAR(50) NOT NULL,
    lang_code VARCHAR(10) NOT NULL CHECK(lang_code IN ('en', 'zh')),
    name TEXT NOT NULL,
    description TEXT,
    FOREIGN KEY (category_key) REFERENCES categories(key) ON DELETE CASCADE,
    UNIQUE(category_key, lang_code)
);

CREATE TABLE subcategories (
    key VARCHAR(50) NOT NULL,
    category_key VARCHAR(50) NOT NULL,
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (category_key, key),
    FOREIGN KEY (category_key) REFERENCES categories(key) ON DELETE CASCADE
);

CREATE INDEX idx_subcategories_category ON subcategories(category_key);
CREATE INDEX idx_subcategories_active ON subcategories(is_active);
CREATE INDEX idx_subcategories_order ON subcategories(category_key, display_order);

CREATE TABLE subcategories_i18n (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subcategory_key VARCHAR(50) NOT NULL,
    category_key VARCHAR(50) NOT NULL,
    lang_code VARCHAR(10) NOT NULL CHECK(lang_code IN ('en', 'zh')),
    name TEXT NOT NULL,
    description TEXT,
    FOREIGN KEY (category_key, subcategory_key) REFERENCES subcategories(category_key, key) ON DELETE CASCADE,
    UNIQUE(category_key, subcategory_key, lang_code)
);

-- Knowledge Management Tables
CREATE TABLE knowledge_points (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_key VARCHAR(50) NOT NULL,
    subcategory_key VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(category_key, subcategory_key) REFERENCES subcategories(category_key, key) ON DELETE CASCADE
);

CREATE INDEX idx_knowledge_points_category ON knowledge_points(category_key);
CREATE INDEX idx_knowledge_points_subcategory ON knowledge_points(subcategory_key);

CREATE TABLE knowledge_points_i18n (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    knowledge_point_id INTEGER NOT NULL,
    lang_code VARCHAR(10) NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    detailed_description TEXT,
    examples TEXT,  -- JSON format
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(knowledge_point_id) REFERENCES knowledge_points(id) ON DELETE CASCADE,
    UNIQUE(knowledge_point_id, lang_code)
);

CREATE INDEX idx_knowledge_points_i18n_knowledge_point_id ON knowledge_points_i18n(knowledge_point_id);
CREATE INDEX idx_knowledge_points_i18n_lang_code ON knowledge_points_i18n(lang_code);

-- Formula Tables
CREATE TABLE category_formulas (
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

CREATE INDEX idx_category_formulas_category ON category_formulas(category_key);
CREATE INDEX idx_category_formulas_difficulty ON category_formulas(difficulty_level);

CREATE TABLE user_formula_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    formula_id INTEGER NOT NULL,
    is_learned BOOLEAN DEFAULT 0,
    times_reviewed INTEGER DEFAULT 0,
    last_reviewed TIMESTAMP,
    confidence_level INTEGER DEFAULT 0 CHECK(confidence_level BETWEEN 0 AND 100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (formula_id) REFERENCES category_formulas(id),
    UNIQUE(user_id, formula_id)
);

CREATE INDEX idx_user_formula_progress_user ON user_formula_progress(user_id);
CREATE INDEX idx_user_formula_progress_formula ON user_formula_progress(formula_id);
CREATE INDEX idx_user_formula_progress_learned ON user_formula_progress(is_learned);

-- Statistics Tables
CREATE TABLE user_daily_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date DATE NOT NULL,
    problems_attempted INTEGER DEFAULT 0,
    problems_solved INTEGER DEFAULT 0,
    knowledge_points_studied INTEGER DEFAULT 0,
    formulas_learned INTEGER DEFAULT 0,
    exams_taken INTEGER DEFAULT 0,
    study_time_minutes INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, date)
);

CREATE INDEX idx_user_daily_stats_user_date ON user_daily_stats(user_id, date);

-- Validation Performance Tables (for monitoring)
CREATE TABLE validation_performance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    schema_type VARCHAR(100) NOT NULL,
    operation VARCHAR(50) NOT NULL,
    duration_ms INTEGER NOT NULL,
    data_size INTEGER,
    is_successful BOOLEAN DEFAULT 1,
    error_message TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON
);

CREATE INDEX idx_validation_perf_schema_op ON validation_performance(schema_type, operation);

CREATE TABLE validation_errors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    schema_type VARCHAR(100) NOT NULL,
    error_type VARCHAR(100) NOT NULL,
    error_message TEXT NOT NULL,
    field_path TEXT,
    invalid_value TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON
);

CREATE INDEX idx_validation_errors_schema_type ON validation_errors(schema_type);

-- Backup Tables
CREATE TABLE knowledge_points_backup(
    id INT,
    category TEXT,
    subcategory TEXT,
    title TEXT,
    description TEXT,
    detailedDescription TEXT,
    examples TEXT
);

-- Audit Tables
CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('INSERT', 'UPDATE', 'DELETE')),
    user_id INTEGER NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address TEXT,
    user_agent TEXT,
    old_values JSON,
    new_values JSON,
    change_reason TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_audit_log_table_record ON audit_log(table_name, record_id);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_timestamp ON audit_log(timestamp);

CREATE TABLE audit_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    changed_by INTEGER NOT NULL,
    change_type TEXT NOT NULL CHECK(change_type IN (
        'role_change', 'admin_grant', 'admin_revoke', 'account_status_change',
        'password_reset', 'email_change', 'profile_update'
    )),
    old_value TEXT,
    new_value TEXT,
    change_reason TEXT,
    ip_address TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE INDEX idx_audit_users_user ON audit_users(user_id);
CREATE INDEX idx_audit_users_timestamp ON audit_users(timestamp);

CREATE TABLE audit_exam_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_result_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    changed_by INTEGER NOT NULL,
    change_type TEXT NOT NULL CHECK(change_type IN (
        'score_update', 'status_change', 'manual_grading',
        'score_adjustment', 'result_invalidation', 'result_restoration'
    )),
    old_score REAL,
    new_score REAL,
    old_status TEXT,
    new_status TEXT,
    change_reason TEXT NOT NULL,
    supporting_evidence TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (exam_result_id) REFERENCES exam_results(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE INDEX idx_audit_exam_results_exam ON audit_exam_results(exam_result_id);
CREATE INDEX idx_audit_exam_results_timestamp ON audit_exam_results(timestamp);

CREATE TABLE audit_user_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    assigned_by INTEGER NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('GRANT', 'REVOKE')),
    role_name TEXT NOT NULL,
    effective_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    effective_until TIMESTAMP,
    reason TEXT,
    approval_reference TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (assigned_by) REFERENCES users(id)
);

CREATE INDEX idx_audit_user_roles_user ON audit_user_roles(user_id);
CREATE INDEX idx_audit_user_roles_timestamp ON audit_user_roles(timestamp);

CREATE TABLE audit_admin_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id INTEGER NOT NULL,
    action_type TEXT NOT NULL,
    target_table TEXT,
    target_id TEXT,
    action_description TEXT NOT NULL,
    risk_level TEXT CHECK(risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    ip_address TEXT,
    session_id TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (admin_id) REFERENCES users(id)
);

CREATE INDEX idx_audit_admin_actions_admin ON audit_admin_actions(admin_id);
CREATE INDEX idx_audit_admin_actions_timestamp ON audit_admin_actions(timestamp);

-- Missing tables that need to be added (see 001_add_missing_tables.sql)
-- - exam_result_answers
-- - user_roles  
-- - problem_id_mappings
-- - exams (view)