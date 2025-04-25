# Exam Module Documentation

This document describes the structure and usage of the exam module in the Math++ application.

## Overview

The exam module provides functionality for three types of exams:

1. **Official Exams**: Official competition papers (e.g., AMC 10A 2023)
2. **Mock Exams**: User-created practice exams 
3. **AI-Generated Exams**: Exams created with AI assistance

## Database Schema

Each exam type has its own table with specific fields:

- `exam_official`: Official exams with paper type (A/B) distinction
- `exam_mock`: Mock exams created by users
- `exam_ai_generated`: AI-generated exams with prompt and model information

All exams include a `metadata` JSON field that allows for extensibility without changing the schema.

See the full schema documentation in `data/schema/db_schema.md`.

## API Endpoints

### Official Exams

```
GET /api/exams/official           - List official exams
GET /api/exams/official/:id       - Get a specific official exam
POST /api/exams/official          - Create an official exam (admin only)
```

### Mock Exams

```
GET /api/exams/mock               - List mock exams
POST /api/exams/mock              - Create a mock exam
```

### AI-Generated Exams

```
GET /api/exams/ai-generated       - List AI-generated exams
POST /api/exams/ai-generated      - Create an AI-generated exam
```

### Linking Problems to Exams

```
POST /api/exams/:type/:id/problems - Add problems to an exam
```

## Request/Response Examples

### Creating an Official Exam

**Request:**
```json
POST /api/exams/official
{
  "competition_id": 1,
  "year": 2025,
  "paper_type": "A",
  "duration_minutes": 75,
  "question_count": 25,
  "title": "AMC 10A 2025",
  "description": "American Mathematics Competition 10A"
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "competition_id": 1,
  "year": 2025,
  "paper_type": "A",
  "duration_minutes": 75,
  "question_count": 25,
  "title": "AMC 10A 2025",
  "description": "American Mathematics Competition 10A"
}
```

### Creating a Mock Exam

**Request:**
```json
POST /api/exams/mock
{
  "competition_id": 1,
  "year": 2025,
  "title": "AMC 10 Practice Exam",
  "duration_minutes": 75,
  "question_count": 25,
  "description": "Practice exam for AMC 10",
  "is_public": true
}
```

### Creating an AI-Generated Exam

**Request:**
```json
POST /api/exams/ai-generated
{
  "competition_id": 1,
  "year": 2025,
  "title": "AI-Generated AMC 10 Practice",
  "duration_minutes": 75, 
  "question_count": 25,
  "prompt": "Create an AMC 10 style exam with geometry focus",
  "model_version": "GPT-4",
  "is_public": true
}
```

### Adding Problems to an Exam

**Request:**
```json
POST /api/exams/official/550e8400-e29b-41d4-a716-446655440000/problems
{
  "problems": [
    { "problem_id": 101, "problem_index": 1, "points": 1 },
    { "problem_id": 102, "problem_index": 2, "points": 1 },
    ...
  ]
}
```

## Client Integration

The `ExamsManager` component in the client provides a UI for managing exams, with tabs for each exam type and appropriate forms for creating and editing exams.

## Authentication and Permissions

- **Official Exams**: Only admins can create and edit
- **Mock Exams**: Any authenticated user can create; owner or admin can edit
- **AI-Generated Exams**: Any authenticated user can create; owner or admin can edit