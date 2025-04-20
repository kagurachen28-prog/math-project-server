# Knowledge Points Internationalization Implementation Plan

## Overview

This document outlines the implementation plan for supporting multiple languages in the knowledge points system. The approach uses:

1. Server-side: Language-neutral tables with keys
2. Client-side: Translation handling with i18n

## MVPs (Minimum Viable Products)

### MVP 1: Database Preparation & Parallel Structure
- Create new language-neutral database tables
- Implement database migration scripts
- Set up the key-based structure for internationalization

### MVP 2: Server API Implementation
- Update API endpoints to work with the new schema
- Modify server models to handle internationalized content
- Implement language detection middleware

### MVP 3: Client-side i18n Implementation
- Expand and update the client's i18n configuration
- Create translation files structure for multiple languages
- Implement UI components with i18n support
- Add language switcher component
- Test internationalized components with multiple languages

## Database Schema Changes

### 1. Create New Tables

```sql
-- Main table - language neutral
CREATE TABLE knowledge_points (
  id SERIAL PRIMARY KEY,
  category_key VARCHAR(50) NOT NULL,      -- e.g. 'algebra'
  subcategory_key VARCHAR(50) NOT NULL,   -- e.g. 'linear_equations'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Categories table (language neutral with keys)
CREATE TABLE categories (
  key VARCHAR(50) PRIMARY KEY,            -- e.g. 'algebra'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Subcategories table (language neutral with keys)
CREATE TABLE subcategories (
  key VARCHAR(50) PRIMARY KEY,            -- e.g. 'linear_equations'
  category_key VARCHAR(50) REFERENCES categories(key) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(key, category_key)
);
```

### 2. Data Migration

Create a migration script to:
1. Extract existing categories and subcategories
2. Generate appropriate keys for each
3. Populate the new tables
4. Migrate content to the new structure

## Server-Side Implementation

### 1. Update API Endpoints

Modify existing API endpoints to work with the new schema:
- GET `/api/categories` - Return list of category keys
- GET `/api/subcategories/:categoryKey` - Return subcategories for a category
- GET `/api/knowledge-points/:categoryKey/:subcategoryKey` - Return knowledge points

### 2. Model Updates

Update server models to handle the new schema:
- Create `models/knowledge_points.js`
- Update existing model files to use the new tables

### 3. Server API Response Format

```json
{
  "categories": [
    {"key": "algebra"},
    {"key": "numbers"},
    {"key": "geometry"},
    {"key": "counting_and_probability"}
  ]
}
```

```json
{
  "knowledge_points": [
    {
      "id": 1,
      "category_key": "algebra",
      "subcategory_key": "linear_equations",
      "content_key": "algebra_linear_equations_1"
    }
  ]
}
```

## Client-Side Implementation

### 1. i18n Setup

Expand the existing i18n structure:

```
src/
  i18n/
    index.js         // Main configuration
    translations/
      en/
        categories.json
        subcategories.json
        knowledge_points.json
        ui.json
      cn/
        categories.json
        subcategories.json
        knowledge_points.json
        ui.json
```

### 2. Translation Files Structure

**categories.json**:
```json
{
  "algebra": {
    "name": "Algebra",
    "description": "The study of mathematical symbols and the rules for manipulating these symbols"
  },
  "numbers": {
    "name": "Numbers",
    "description": "Number theory and properties of numbers"
  }
}
```

**subcategories.json**:
```json
{
  "algebra": {
    "linear_equations": {
      "name": "Linear Equations",
      "description": "Equations with variables of the first degree"
    }
  }
}
```

**knowledge_points.json**:
```json
{
  "algebra_linear_equations_1": {
    "title": "Solving Linear Equations",
    "description": "Basic methods for solving linear equations",
    "detailedDescription": "...",
    "examples": [
      {"text": "Example 1: Solve 2x + 3 = 7", "solution": "..."}
    ]
  }
}
```

### 3. UI Components (Ant Design)

#### Category Selection Component
Create a component using Ant Design's `Select` component to display categories:

```jsx
import { Select } from 'antd';
import { useTranslation } from 'react-i18next';

const CategorySelector = ({ onChange, value }) => {
  const { t } = useTranslation();
  const { categories } = useCategories(); // Custom hook to fetch categories
  
  return (
    <Select 
      value={value}
      onChange={onChange}
      style={{ width: '100%' }}
    >
      {categories.map(category => (
        <Select.Option key={category.key} value={category.key}>
          {t(`categories.${category.key}.name`)}
        </Select.Option>
      ))}
    </Select>
  );
};
```

#### Knowledge Point Display
Use Ant Design's `Card`, `Tabs`, and `Typography` components to display knowledge points:

```jsx
import { Card, Tabs, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

const { Title, Paragraph } = Typography;
const { TabPane } = Tabs;

const KnowledgePointCard = ({ knowledgePoint }) => {
  const { t } = useTranslation();
  const contentKey = `${knowledgePoint.category_key}_${knowledgePoint.subcategory_key}_${knowledgePoint.id}`;
  
  return (
    <Card
      title={
        <Title level={4}>
          {t(`knowledge_points.${contentKey}.title`)}
        </Title>
      }
    >
      <Paragraph>
        {t(`knowledge_points.${contentKey}.description`)}
      </Paragraph>
      
      <Tabs defaultActiveKey="details">
        <TabPane tab={t('ui.tabs.details')} key="details">
          <Paragraph>
            {t(`knowledge_points.${contentKey}.detailedDescription`)}
          </Paragraph>
        </TabPane>
        <TabPane tab={t('ui.tabs.examples')} key="examples">
          {/* Examples rendering */}
        </TabPane>
      </Tabs>
    </Card>
  );
};
```

### 4. Language Switcher

```jsx
import { Select } from 'antd';
import { useTranslation } from 'react-i18next';

const LanguageSwitcher = () => {
  const { i18n } = useTranslation();
  
  return (
    <Select
      value={i18n.language}
      onChange={lng => i18n.changeLanguage(lng)}
      style={{ width: 120 }}
    >
      <Select.Option value="en">English</Select.Option>
      <Select.Option value="cn">中文</Select.Option>
    </Select>
  );
};
```

## Implementation Tasks

### MVP 1: Database Preparation & Parallel Structure

1. [x] Create new database tables without modifying existing ones
   - Create `categories`, `subcategories`, and `knowledge_points` tables
   - Add proper indexes and constraints
   - Write database migration scripts
   - Add rollback scripts for safety
2. [x] Create data migration script that:
   - Extracts data from existing tables to new tables
   - Generates appropriate keys
   - Can be run multiple times safely (idempotent)
   - Keeps both old and new systems working in parallel
3. [x] Add basic server-side model files without changing existing API:
   - Create `models/knowledge_points.js`
   - Create `models/categories.js`
   - Create `models/subcategories.js`
   - No changes to existing endpoints at this stage

### MVP 2: Server API Implementation

1. [x] Add new API endpoints alongside existing ones:
   - GET `/api/v2/categories` - Return list of category keys
   - GET `/api/v2/subcategories/:categoryKey` - Return subcategories
   - GET `/api/v2/knowledge-points/:categoryKey/:subcategoryKey`
   - Keep original API working for backward compatibility
2. [x] Create data transformation layer to:
   - Return language-neutral responses
   - Support feature-flag toggling between old/new system
   - Add comprehensive tests for new endpoints
3. [x] Update data synchronization mechanism to keep both systems in sync

### MVP 3: Basic Client i18n Infrastructure

1. [x] Set up client-side i18n infrastructure:
   - Configure i18next and react-i18next
   - Create language detection and switching mechanism
   - Add basic translation files structure
   - No UI changes yet, just infrastructure
2. [x] Create English translation files:
   - Add `categories.json`, `subcategories.json`, and `ui.json`
   - Include existing content translations
   - Add tests for i18n configuration
3. [x] Add feature flag system for toggling between old/new UI

### MVP 3: Client-Side i18n Implementation

1. [x] Update client i18n structure:
   - Expand existing i18n folder structure in client project
   - Create translation files for categories, subcategories, and knowledge points
   - Add language resource files for both English and Chinese
   - Implement proper organization of translation keys
2. [x] Implement UI components for i18n:
   - Update component rendering to use translation keys
   - Implement the language switcher component
   - Integrate with Ant Design components for proper localization
   - Ensure all text content uses i18n translation functions
3. [x] Test i18n implementation:
   - Create tests to verify translations are loaded correctly
   - Test language switching functionality
   - Ensure proper fallback to default language
   - Verify all UI components display correct translations
4. [x] Documentation and deployment:
   - Update documentation for client-side i18n usage
   - Create example components showing i18n best practices
   - Create deployment plan for i18n updates
   - Provide translation guide for future content additions

### MVP 4: Client-Side Components (Behind Feature Flag)

1. [x] Create standalone UI components (not integrated yet):
   - Language switcher component
   - Category selector component
   - Subcategory selector component
   - Write unit tests for these components
2. [x] Implement knowledge point display components:
   - Knowledge point list component
   - Knowledge point detail component with tabs
   - Write unit tests for these components
3. [x] Update API service layer to:
   - Support both old and new API endpoints
   - Toggle between them based on feature flag
   - Handle i18n-specific data transformations

### MVP 5: Chinese Language Support

1. [x] Add Chinese translation files:
   - Create `cn/categories.json`, `cn/subcategories.json`, and `cn/ui.json`
   - Translate all existing content
   - Add tests for Chinese language rendering
2. [x] Implement language-specific formatting:
   - Date/time formats
   - Number formats
   - Handle RTL/LTR considerations if needed

### MVP 6: Integration & UI Updates

1. [ ] Integrate new components into main application:
   - Update main layout to include language switcher
   - Replace existing category/subcategory selectors
   - Replace knowledge point display
   - Keep feature flag for easy rollback
2. [ ] Add comprehensive end-to-end tests
3. [ ] Add documentation for new i18n system

### MVP 7: Feature Flag Removal & Cleanup

1. [ ] After successful testing in production:
   - Remove feature flags
   - Clean up legacy code
   - Remove duplicate data structures
2. [ ] Final database cleanup:
   - Remove legacy tables if no longer needed
   - Optimize indexes and performance
3. [ ] Update all documentation and onboarding materials

## Testing Strategy for Each MVP

Each MVP should include:

1. [ ] Unit tests for new functionality
2. [ ] Integration tests with existing system
3. [ ] Rollback testing for database changes
4. [ ] Feature flag validation

## Deployment Plan

For each MVP:

1. [ ] Deploy database changes first
2. [ ] Deploy server-side changes
3. [ ] Deploy client-side changes with feature flags off
4. [ ] Enable feature flags for internal testing
5. [ ] Enable for all users after validation

## Timeline

- MVP 1 (Database Preparation): 2 days
- MVP 2 (Server API): 3 days
- MVP 3 (Basic Client i18n): 2 days
- MVP 4 (Client Components): 3 days
- MVP 5 (Chinese Support): 2 days
- MVP 6 (Integration): 2 days
- MVP 7 (Cleanup): 1 day

Total: Approximately 2 weeks