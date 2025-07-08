export const schemas = {
  createUser: {
    type: 'object',
    required: ['email', 'password', 'name'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 8 },
      name: { type: 'string', minLength: 2, maxLength: 100 }
    },
    additionalProperties: false
  },
  
  loginUser: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string' }
    },
    additionalProperties: false
  },
  
  paginationQuery: {
    type: 'object',
    properties: {
      offset: { type: 'string', pattern: '^[0-9]+$' },
      limit: { type: 'string', pattern: '^[0-9]+$' }
    }
  },
  
  idParam: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', pattern: '^[0-9]+$' }
    }
  },
  
  createKnowledgePoint: {
    type: 'object',
    required: ['category', 'title', 'description'],
    properties: {
      category: { type: 'string', minLength: 1 },
      subcategory: { type: 'string' },
      title: { type: 'string', minLength: 1 },
      description: { type: 'string', minLength: 1 },
      detailed_description: { type: 'string' },
      examples: { type: 'string' },
      difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] }
    },
    additionalProperties: false
  },
  
  updateKnowledgePoint: {
    type: 'object',
    properties: {
      category: { type: 'string', minLength: 1 },
      subcategory: { type: 'string' },
      title: { type: 'string', minLength: 1 },
      description: { type: 'string', minLength: 1 },
      detailed_description: { type: 'string' },
      examples: { type: 'string' },
      difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] }
    },
    additionalProperties: false
  }
};