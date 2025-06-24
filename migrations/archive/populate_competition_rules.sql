-- Migration: Populate competition_rules for all existing competitions
-- Date: 2025-06-24

-- First, let's check if the tables exist and create them if not
CREATE TABLE IF NOT EXISTS competition_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  competition_id INTEGER NOT NULL,
  rule_name TEXT NOT NULL,
  year INTEGER,
  total_questions INTEGER NOT NULL DEFAULT 25,
  duration_minutes INTEGER NOT NULL DEFAULT 75,
  points_per_question INTEGER DEFAULT 5,
  passing_score INTEGER,
  question_distribution JSON NOT NULL,
  difficulty_distribution JSON,
  scoring_rules JSON,
  problem_criteria JSON,
  display_rules JSON,
  description TEXT,
  is_active BOOLEAN DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (competition_id) REFERENCES competitions(id),
  UNIQUE(competition_id, rule_name)
);

-- Clear existing rules to avoid duplicates
DELETE FROM competition_rules;

-- AMC 8 Rules (US)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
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
);

-- AMC 10 Rules (US)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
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
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC10'),
  'AMC 10B Standard',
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
  'Standard AMC 10B competition rules - 25 questions, 75 minutes, 6 points per correct, 1.5 for blank'
);

-- AMC 12 Rules (US)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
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
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC12'),
  'AMC 12B Standard',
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
  'Standard AMC 12B competition rules - 25 questions, 75 minutes, includes advanced topics'
);

-- AIME Rules (US)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'AIME'),
  'AIME I Standard',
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
  'AIME I competition rules - 15 questions, 3 hours, integer answers from 000 to 999'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'AIME'),
  'AIME II Standard',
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
  'AIME II competition rules - 15 questions, 3 hours, integer answers from 000 to 999'
);

-- USAMO/USAJMO Rules (US)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'USAMO'),
  'USAMO Standard',
  2024,
  6,
  540, -- 9 hours over 2 days
  7,
  21,
  '{"algebra": 2, "geometry": 2, "number_theory": 1, "combinatorics": 1}',
  '{"hard": 2, "very_hard": 2, "olympiad": 2}',
  '{"correct": 7, "partial": "variable", "wrong": 0}',
  '{"min_difficulty": 4, "max_difficulty": 5, "require_proofs": true}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true, "format": "proof"}',
  'USAMO competition rules - 6 problems over 2 days, proof-based'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'USAJMO'),
  'USAJMO Standard',
  2024,
  6,
  540, -- 9 hours over 2 days
  7,
  21,
  '{"algebra": 2, "geometry": 2, "number_theory": 1, "combinatorics": 1}',
  '{"hard": 2, "very_hard": 2, "olympiad": 2}',
  '{"correct": 7, "partial": "variable", "wrong": 0}',
  '{"min_difficulty": 3.5, "max_difficulty": 5, "require_proofs": true}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true, "format": "proof"}',
  'USAJMO competition rules - 6 problems over 2 days, proof-based'
);

-- MathCounts Rules (US)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'MathCounts-School'),
  'MathCounts School Sprint',
  2024,
  30,
  40,
  1,
  15,
  '{"algebra": 10, "geometry": 8, "number_theory": 6, "counting_probability": 6}',
  '{"easy": 10, "medium": 15, "hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 3.5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'MathCounts School Sprint Round - 30 questions, 40 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'MathCounts-Chapter'),
  'MathCounts Chapter Sprint',
  2024,
  30,
  40,
  1,
  15,
  '{"algebra": 10, "geometry": 8, "number_theory": 6, "counting_probability": 6}',
  '{"easy": 8, "medium": 16, "hard": 6}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1.5, "max_difficulty": 4}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'MathCounts Chapter Sprint Round - 30 questions, 40 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'MathCounts-State'),
  'MathCounts State Sprint',
  2024,
  30,
  40,
  1,
  20,
  '{"algebra": 10, "geometry": 8, "number_theory": 6, "counting_probability": 6}',
  '{"easy": 5, "medium": 17, "hard": 8}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2, "max_difficulty": 4.5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'MathCounts State Sprint Round - 30 questions, 40 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'MathCounts-National'),
  'MathCounts National Sprint',
  2024,
  30,
  40,
  1,
  22,
  '{"algebra": 10, "geometry": 8, "number_theory": 6, "counting_probability": 6}',
  '{"easy": 3, "medium": 17, "hard": 10}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2.5, "max_difficulty": 5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'MathCounts National Sprint Round - 30 questions, 40 minutes'
);

-- Canadian Competitions
-- Pascal/Cayley/Fermat (Grade 9/10/11)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'Pascal'),
  'Pascal Standard',
  2024,
  25,
  60,
  1,
  15,
  '{"algebra": 10, "geometry": 8, "number_theory": 4, "logic": 3}',
  '{"easy": 10, "medium": 10, "hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 3.5, "grade_level": 9}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Pascal (Grade 9) competition - 25 questions, 60 minutes, calculator allowed'
);

-- Gauss (Grade 7/8)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'Gauss'),
  'Gauss Grade 7',
  2024,
  25,
  60,
  1,
  15,
  '{"arithmetic": 8, "algebra": 7, "geometry": 6, "logic": 4}',
  '{"easy": 12, "medium": 10, "hard": 3}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 3, "grade_level": 7}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Gauss Grade 7 competition - 25 questions, 60 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'Gauss'),
  'Gauss Grade 8',
  2024,
  25,
  60,
  1,
  15,
  '{"algebra": 9, "geometry": 7, "number_theory": 5, "logic": 4}',
  '{"easy": 10, "medium": 11, "hard": 4}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 3.5, "grade_level": 8}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Gauss Grade 8 competition - 25 questions, 60 minutes'
);

-- Fryer (Grade 9)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'Fryer'),
  'Fryer Standard',
  2024,
  4,
  75,
  10,
  20,
  '{"algebra": 2, "geometry": 1, "problem_solving": 1}',
  '{"medium": 2, "hard": 2}',
  '{"correct": 10, "partial": "variable", "wrong": 0}',
  '{"min_difficulty": 2, "max_difficulty": 4, "require_written_solutions": true}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Fryer competition - 4 problems, 75 minutes, written solutions required'
);

-- Australian Competitions (AMC-A through AMC-E)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC-A'),
  'AMC-A Middle Primary',
  2024,
  30,
  60,
  1,
  15,
  '{"arithmetic": 12, "geometry": 8, "logic": 6, "patterns": 4}',
  '{"easy": 15, "medium": 12, "hard": 3}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 2.5, "grade_level": "3-4"}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'AMC-A Middle Primary (Years 3-4) - 30 questions, 60 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC-B'),
  'AMC-B Upper Primary',
  2024,
  30,
  60,
  1,
  15,
  '{"arithmetic": 10, "algebra": 5, "geometry": 8, "logic": 7}',
  '{"easy": 12, "medium": 14, "hard": 4}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 3, "grade_level": "5-6"}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'AMC-B Upper Primary (Years 5-6) - 30 questions, 60 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC-C'),
  'AMC-C Junior',
  2024,
  30,
  75,
  1,
  18,
  '{"algebra": 10, "geometry": 8, "number_theory": 6, "logic": 6}',
  '{"easy": 10, "medium": 15, "hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1.5, "max_difficulty": 3.5, "grade_level": "7-8"}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'AMC-C Junior (Years 7-8) - 30 questions, 75 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC-D'),
  'AMC-D Intermediate',
  2024,
  30,
  75,
  1,
  20,
  '{"algebra": 12, "geometry": 8, "number_theory": 5, "trigonometry": 5}',
  '{"easy": 8, "medium": 16, "hard": 6}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2, "max_difficulty": 4, "grade_level": "9-10"}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'AMC-D Intermediate (Years 9-10) - 30 questions, 75 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'AMC-E'),
  'AMC-E Senior',
  2024,
  30,
  75,
  1,
  22,
  '{"algebra": 10, "geometry": 7, "calculus": 5, "trigonometry": 4, "complex_numbers": 4}',
  '{"easy": 5, "medium": 17, "hard": 8}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2.5, "max_difficulty": 4.5, "grade_level": "11-12"}',
  '{"show_calculator": true, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'AMC-E Senior (Years 11-12) - 30 questions, 75 minutes'
);

-- UK Competitions
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'JMC'),
  'JMC Standard',
  2024,
  25,
  60,
  1,
  15,
  '{"algebra": 8, "geometry": 7, "number_theory": 5, "logic": 5}',
  '{"easy": 10, "medium": 10, "hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1, "max_difficulty": 3.5, "grade_level": "7-8"}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Junior Mathematical Challenge (Year 8 and below) - 25 questions, 60 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'IMC'),
  'IMC Standard',
  2024,
  25,
  60,
  1,
  17,
  '{"algebra": 9, "geometry": 7, "number_theory": 5, "trigonometry": 4}',
  '{"easy": 8, "medium": 12, "hard": 5}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1.5, "max_difficulty": 4, "grade_level": "9-11"}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Intermediate Mathematical Challenge (Year 11 and below) - 25 questions, 60 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'SMC'),
  'SMC Standard',
  2024,
  25,
  90,
  1,
  18,
  '{"algebra": 8, "geometry": 6, "calculus": 4, "trigonometry": 4, "complex_numbers": 3}',
  '{"easy": 5, "medium": 13, "hard": 7}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2, "max_difficulty": 4.5, "grade_level": "12-13"}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Senior Mathematical Challenge (Year 13 and below) - 25 questions, 90 minutes'
);

-- Harvard-MIT Math Tournament (HMMT)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'HMMT'),
  'HMMT Individual Round',
  2024,
  10,
  50,
  1,
  5,
  '{"varies_by_subject": true}',
  '{"medium": 3, "hard": 5, "very_hard": 2}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 3, "max_difficulty": 5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'HMMT Individual Round - 10 questions per subject, 50 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'HMMT'),
  'HMMT Team Round',
  2024,
  10,
  60,
  5,
  25,
  '{"algebra": 3, "geometry": 3, "combinatorics": 2, "number_theory": 2}',
  '{"hard": 6, "very_hard": 4}',
  '{"correct": 5, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 3.5, "max_difficulty": 5, "collaborative": true}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'HMMT Team Round - 10 questions, 60 minutes, collaborative'
);

-- Princeton Math Competition (PUMaC)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'PUMaC'),
  'PUMaC Power Round',
  2024,
  8,
  90,
  10,
  40,
  '{"proof_based": 8}',
  '{"hard": 4, "very_hard": 4}',
  '{"correct": 10, "partial": "variable", "wrong": 0}',
  '{"min_difficulty": 3.5, "max_difficulty": 5, "require_proofs": true}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'PUMaC Power Round - 8 proof problems, 90 minutes'
),
(
  (SELECT id FROM competitions WHERE abbreviation = 'PUMaC'),
  'PUMaC Individual Finals',
  2024,
  4,
  20,
  25,
  50,
  '{"varies_by_subject": true}',
  '{"hard": 2, "very_hard": 2}',
  '{"correct": 25, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 4, "max_difficulty": 5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'PUMaC Individual Finals - 4 questions, 20 minutes, high difficulty'
);

-- Berkeley Math Tournament (BMT)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'BMT'),
  'BMT Individual Round',
  2024,
  20,
  90,
  5,
  50,
  '{"varies_by_focus": true}',
  '{"medium": 5, "hard": 10, "very_hard": 5}',
  '{"correct": 5, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2.5, "max_difficulty": 5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'BMT Individual Round - 20 questions, 90 minutes'
);

-- Berkeley mini Math Tournament (BmMT)
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'BmMT'),
  'BmMT Individual Round',
  2024,
  20,
  60,
  1,
  10,
  '{"algebra": 7, "geometry": 6, "number_theory": 4, "counting": 3}',
  '{"easy": 7, "medium": 10, "hard": 3}',
  '{"correct": 1, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 1.5, "max_difficulty": 4}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'BmMT Individual Round - 20 questions, 60 minutes, for middle school students'
);

-- Duke Math Meet
INSERT INTO competition_rules (
  competition_id, rule_name, year, total_questions, duration_minutes,
  points_per_question, passing_score, question_distribution,
  difficulty_distribution, scoring_rules, problem_criteria,
  display_rules, description
) VALUES 
(
  (SELECT id FROM competitions WHERE abbreviation = 'Duke'),
  'Duke Individual Round',
  2024,
  10,
  45,
  10,
  50,
  '{"varies_by_subject": true}',
  '{"medium": 3, "hard": 5, "very_hard": 2}',
  '{"correct": 10, "wrong": 0, "blank": 0}',
  '{"min_difficulty": 2.5, "max_difficulty": 5}',
  '{"show_calculator": false, "allow_scratch_paper": true, "randomize_questions": false, "show_timer": true}',
  'Duke Individual Round - 10 questions per subject, 45 minutes'
);

-- Create index if not exists
CREATE INDEX IF NOT EXISTS idx_competition_rules_competition ON competition_rules(competition_id);
CREATE INDEX IF NOT EXISTS idx_competition_rules_year ON competition_rules(year);
CREATE INDEX IF NOT EXISTS idx_competition_rules_active ON competition_rules(is_active);

-- Update the view
DROP VIEW IF EXISTS competition_rules_active;
CREATE VIEW competition_rules_active AS
SELECT 
  cr.*,
  c.abbreviation as competition_abbreviation,
  c.country as competition_country
FROM competition_rules cr
JOIN competitions c ON cr.competition_id = c.id
WHERE cr.is_active = 1;

-- Verify the data was inserted
SELECT 
  c.abbreviation,
  COUNT(cr.id) as rule_count
FROM competitions c
LEFT JOIN competition_rules cr ON c.id = cr.competition_id
GROUP BY c.id, c.abbreviation
ORDER BY c.abbreviation;