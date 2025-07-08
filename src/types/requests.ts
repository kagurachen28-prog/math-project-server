// User related requests
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  password?: string;
  api_version?: string;
}

// Knowledge point requests
export interface CreateKnowledgePointRequest {
  category: string;
  subcategory?: string;
  title: string;
  description: string;
  detailed_description?: string;
  examples?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  tags?: string[];
}

export interface UpdateKnowledgePointRequest {
  title?: string;
  description?: string;
  detailed_description?: string;
  examples?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  tags?: string[];
}

// Problem requests
export interface CreateProblemRequest {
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
}

// Exam requests
export interface CreateExamRequest {
  title: string;
  description?: string;
  type: 'mock' | 'official' | 'ai_generated';
  duration_minutes: number;
  problem_ids: number[];
  difficulty?: string;
  competition_id?: number;
  year?: number;
}

export interface SubmitExamRequest {
  exam_id: string;
  answers: {
    problem_id: number;
    answer: string;
    time_spent_seconds?: number;
  }[];
  time_spent_seconds: number;
}

// Read status requests
export interface UpdateReadStatusRequest {
  is_read: boolean;
}

export interface BatchUpdateReadStatusRequest {
  knowledge_point_ids: number[];
  is_read: boolean;
}