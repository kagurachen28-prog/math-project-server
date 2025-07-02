# Database Migrations

## Overview

This directory contains database migrations needed for new installations. All one-time migrations have been removed after being applied to production.

## Current Migrations (Required for New Installations)

1. **`000_consolidated_schema.sql`** 
   - Complete database schema reference
   - Use this to understand the current database structure

2. **`001_add_missing_tables.sql`**
   - Creates: exam_result_answers, user_roles, problem_id_mappings, exams (view)
   - Required for application functionality

3. **`002_fix_user_roles_and_add_categories.sql`**
   - Adds role column to users table
   - Creates categories and subcategories tables
   - Essential for user management and problem categorization

4. **`003_populate_user_roles.sql`**
   - Populates initial user roles
   - Adds sample categories data
   - Required for proper system initialization

5. **`004_add_audit_tables.sql`**
   - Creates comprehensive audit logging system
   - Important for security and compliance
   - Status: Not yet applied to production

## Running Migrations

### For New Installations
```bash
# Run all migrations in order
node run-migrations.js
```

### For Existing Installations
Check which migrations have been applied:
```sql
SELECT * FROM migrations ORDER BY executed_at;
```

## Migration Guidelines

1. **Naming Convention**: `XXX_description.sql` where XXX is a sequential number
2. **Content**: Each migration should be idempotent (safe to run multiple times)
3. **Testing**: Test migrations on a development database before production
4. **Tracking**: The `run-migrations.js` script automatically tracks executed migrations

## Cleanup History

- **2025-07-02**: Removed all one-time migrations and archived migrations
- One-time migrations removed:
  - add_username_column.sql
  - add_exam_results_table.sql
  - create_categories_subcategories.sql
  - add_missing_subcategories.sql
- All archived migrations in `/archive/` directory removed

## Data Migrations

JavaScript-based data migrations are located in `/data/scripts/migrations/` and include:
- i18n table creation and data migration
- Knowledge point data transformation

These are kept for reference but have already been executed.