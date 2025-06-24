-- Migration: Redesign competition_rules and exam_ai_generated tables
-- Date: 2025-06-24

-- Drop existing tables if they exist (be careful in production!)
DROP TABLE IF EXISTS exam_ai_generated;
DROP TABLE IF EXISTS competition_rules;

-- Create improved competition_rules table
CREATE TABLE competition_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  competition_id INTEGER NOT NULL,
  rule_name TEXT NOT NULL, -- e.g., "AMC 8 2024", "AMC 10A 2023"
  year INTEGER,
  
  -- Exam configuration
  total_questions INTEGER NOT NULL DEFAULT 25,
  duration_minutes INTEGER NOT NULL DEFAULT 75,
  points_per_question INTEGER DEFAULT 5, -- Default points if not specified in question_distribution
  passing_score INTEGER, -- Minimum score to pass
  
  -- Question distribution by category
  question_distribution JSON NOT NULL, -- e.g., {"algebra": 8, "geometry": 6, "number_theory": 5, "counting_probability": 6}
  
  -- Question distribution by difficulty
  difficulty_distribution JSON, -- e.g., {"easy": 8, "medium": 10, "hard": 7}
  
  -- Scoring rules
  scoring_rules JSON, -- e.g., {"correct": 5, "wrong": 0, "blank": 0, "penalty": false}
  
  -- Problem selection criteria
  problem_criteria JSON, -- e.g., {"min_difficulty": 1, "max_difficulty": 5, "exclude_tags": ["calculus"]}
  
  -- Display and formatting rules
  display_rules JSON, -- e.g., {"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false}
  
  -- Metadata
  description TEXT,
  is_active BOOLEAN DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (competition_id) REFERENCES competitions(id),
  UNIQUE(competition_id, rule_name)
);

-- Create improved exam_ai_generated table
CREATE TABLE exam_ai_generated (
  id TEXT PRIMARY KEY, -- UUID
  
  -- Link to competition rules
  competition_rule_id INTEGER NOT NULL,
  
  -- Exam metadata
  title TEXT NOT NULL,
  description TEXT,
  
  -- Generation parameters
  generation_seed INTEGER, -- For reproducibility
  generation_params JSON, -- Parameters used for generation
  
  -- Difficulty target and actual
  target_difficulty REAL, -- 1-5 scale
  actual_difficulty REAL, -- Calculated after generation
  
  -- Creator and visibility
  creator_id INTEGER NOT NULL,
  is_public BOOLEAN DEFAULT 0,
  is_template BOOLEAN DEFAULT 0,
  
  -- Generation results
  problems_selected JSON NOT NULL, -- Array of problem IDs with their order and metadata
  total_points INTEGER,
  estimated_duration_minutes INTEGER,
  
  -- Usage tracking
  generation_cost_credits INTEGER DEFAULT 0,
  times_taken INTEGER DEFAULT 0,
  average_score REAL,
  
  -- Timestamps
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP, -- Optional expiration for temporary exams
  
  FOREIGN KEY (competition_rule_id) REFERENCES competition_rules(id),
  FOREIGN KEY (creator_id) REFERENCES users(id)
);

-- Create indexes for better performance
CREATE INDEX idx_competition_rules_competition ON competition_rules(competition_id);
CREATE INDEX idx_competition_rules_year ON competition_rules(year);
CREATE INDEX idx_competition_rules_active ON competition_rules(is_active);

CREATE INDEX idx_ai_exams_rule ON exam_ai_generated(competition_rule_id);
CREATE INDEX idx_ai_exams_creator ON exam_ai_generated(creator_id);
CREATE INDEX idx_ai_exams_public ON exam_ai_generated(is_public);
CREATE INDEX idx_ai_exams_generated ON exam_ai_generated(generated_at);

-- Insert sample competition rules
INSERT INTO competition_rules (
  competition_id, 
  rule_name, 
  year, 
  total_questions, 
  duration_minutes,
  points_per_question,
  passing_score,
  question_distribution,
  difficulty_distribution,
  scoring_rules,
  problem_criteria,
  display_rules,
  description
) VALUES 
-- AMC 8 Rules
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC8'),
  'AMC 8 Standard',
  2024,
  25,
  40,
  1,
  15,
  '{"algebra": 8, "geometry": 6, "number_theory": 5, "counting_probability": 6}',
  '{"easy": 10, "medium": 10, "hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0, "penalty": false}',
  '{"min_difficulty": 1, "max_difficulty": 3.5, "exclude_tags": ["calculus", "complex_numbers"]}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Standard AMC 8 competition rules - 25 questions, 40 minutes, no calculator'
),
-- AMC 10 Rules
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC10'),
  'AMC 10A Standard',
  2024,
  25,
  75,
  6,
  90,
  '{"algebra": 10, "geometry": 7, "number_theory": 4, "counting_probability": 4}',
  '{"easy": 5, "medium": 12, "hard": 8}',
  '{"correct": 6, "wrong": 0, "blank": 1.5, "penalty": false}',
  '{"min_difficulty": 2, "max_difficulty": 4.5, "exclude_tags": ["calculus"]}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Standard AMC 10A competition rules - 25 questions, 75 minutes, 6 points per correct, 1.5 for blank'
),
-- AMC 12 Rules
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC12'),
  'AMC 12A Standard',
  2024,
  25,
  75,
  6,
  100,
  '{"algebra": 9, "geometry": 6, "number_theory": 4, "counting_probability": 4, "advanced_topics": 2}',
  '{"easy": 5, "medium": 10, "hard": 10}',
  '{"correct": 6, "wrong": 0, "blank": 1.5, "penalty": false}',
  '{"min_difficulty": 2.5, "max_difficulty": 5, "include_tags": ["trigonometry", "logarithms"]}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Standard AMC 12A competition rules - 25 questions, 75 minutes, includes advanced topics'
),
-- AIME Rules
(
  (SELECT id FROM competitions WHERE abbreviation = 'AIME'),
  'AIME Standard',
  2024,
  15,
  180,
  1,
  5,
  '{"algebra": 5, "geometry": 4, "number_theory": 3, "counting_probability": 3}',
  '{"medium": 3, "hard": 7, "very_hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0, "penalty": false}',
  '{"min_difficulty": 3.5, "max_difficulty": 5, "require_integer_answers": true}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true, "answer_format": "integer_000_999"}',
  'AIME competition rules - 15 questions, 3 hours, integer answers from 000 to 999'
);

-- Add view for easier exam generation
CREATE VIEW competition_rules_active AS
SELECT 
  cr.*,
  c.abbreviation as competition_abbreviation,
  c.country as competition_country
FROM competition_rules cr
JOIN competitions c ON cr.competition_id = c.id
WHERE cr.is_active = 1;