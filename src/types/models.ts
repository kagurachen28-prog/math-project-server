// User related types
export interface User {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
  created_at: string;
  updated_at?: string;
  api_version?: string;
  last_login_at?: string;
}

// Knowledge point related types
export interface KnowledgePoint {
  id: number;
  category: string;
  subcategory?: string;
  title: string;
  description: string;
  detailed_description?: string;
  examples?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  tags?: string[];
  created_at?: string;
  updated_at?: string;
}

// Category types
export interface Category {
  id: number;
  name: string;
  description?: string;
  icon?: string;
  parent_id?: number;
  order_index?: number;
  created_at?: string;
  updated_at?: string;
}

// Exam related types
export interface Exam {
  id: string;
  title: string;
  description?: string;
  type: 'mock' | 'official' | 'ai_generated';
  duration_minutes: number;
  total_problems: number;
  difficulty?: string;
  created_at: string;
  created_by?: number;
  competition_id?: number;
  year?: number;
  paper_type?: string;
}

// Problem related types
export interface Problem {
  id: number;
  question: string;
  solution: string;
  answer: string;
  difficulty: number;
  category_id: number;
  subcategory_id?: number;
  source?: string;
  year?: number;
  problem_number?: number;
  options?: string[];
  tags?: string[];
  created_at?: string;
  updated_at?: string;
}

// Exam result types
export interface ExamResult {
  id: number;
  user_id: number;
  exam_id: string;
  exam_type: 'mock' | 'official' | 'ai_generated';
  score: number;
  total_score: number;
  percentage: number;
  time_spent_seconds: number;
  completed_at: string;
  started_at: string;
  answers?: ExamAnswer[];
}

export interface ExamAnswer {
  id: number;
  exam_result_id: number;
  problem_id: number;
  user_answer: string;
  is_correct: boolean;
  points_earned: number;
  time_spent_seconds?: number;
}

// Competition types
export interface Competition {
  id: number;
  abbreviation: string;
  country?: string;
  created_at?: string;
}

// Read status types
export interface KnowledgeReadStatus {
  user_id: number;
  knowledge_point_id: number;
  is_read: boolean;
  read_at?: string;
  updated_at?: string;
}