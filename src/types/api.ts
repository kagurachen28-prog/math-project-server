// Generic API response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp?: string;
}

// Paginated response
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

// API error response
export interface ApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  path?: string;
  method?: string;
}

// Auth types
export interface LoginResponse {
  success: boolean;
  token?: string;
  user?: {
    id: number;
    email: string;
    name: string;
    is_admin: boolean;
  };
  message?: string;
}

export interface TokenPayload {
  id: number;
  email: string;
  is_admin: boolean;
  iat?: number;
  exp?: number;
}

// Request types
export interface PaginationQuery {
  offset?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface FilterQuery extends PaginationQuery {
  category?: string;
  difficulty?: string;
  tags?: string[];
  search?: string;
}