# Database Migrations

## Current Status

All migrations in this directory have been executed on the production database.

## Migration History

### Executed Migrations (in order):
1. `add_is_admin_column.sql` - Added admin role support
2. `add_user_progress_tables.sql` - User progress tracking
3. `redesign_competition_rules_and_ai_exams.sql` - Competition rules refactor
4. `populate_competition_rules.sql` - Initial competition rules data
5. `add_welcome_page_tables.sql` - Summary page statistics tables
6. `optimize_problems_table.sql` - Problems table optimization
7. `add_category_progress_trigger.sql` - Auto-progress tracking
8. `init_user_category_progress.sql` - Initialize progress data
9. `add_user_formula_progress.sql` - Formula learning tracking
10. `add_exam_mock_table.sql` - Mock exam support
11. `add_formula_learning_history.sql` - Formula history tracking
12. `add_exam_details_table.sql` - Multilingual exam details
13. `fix_exam_details_table.sql` - Populate exam details data

## Future Migrations

To add a new migration:
1. Create a file with format: `YYYYMMDD_description.sql`
2. Add it to the executed list above after running
3. Consider implementing a proper migration tracking system

## Cleanup Status

These migrations are kept for reference but have all been applied to the database.