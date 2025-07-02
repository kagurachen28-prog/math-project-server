# Database Structure Documentation

## Active Databases

### 1. Primary Database: `knowledge.db` (13.7MB)
**Location**: `/math-project-server/knowledge.db`
**Purpose**: Main application database containing all core data
**Configuration**: `src/config/database.js` 

**Tables**:
- `categories` - Knowledge point categories
- `categories_i18n` - Internationalization for categories
- `category_formulas` - Formula associations with categories
- `category_stats` - Statistics for categories
- `competition_rules` - Competition rules and metadata
- `competition_rules_active` - Active competition rules
- `competitions` - Competition data
- `competitions_details` - Detailed competition information
- `exam_ai_generated` - AI-generated exam content
- `exam_details` - Exam metadata and details
- `exam_mock` - Mock exam data
- `exam_official` - Official exam data
- `exam_problems` - Problems associated with exams
- `exam_result_answers` - User answers for exam results
- `exam_results` - Exam results and scores
- `exams` - Exam definitions and configurations
- `knowledge_points` - Core knowledge points
- `knowledge_points_backup` - Backup of knowledge points
- `knowledge_points_i18n` - Internationalized knowledge points
- `problem_id_mappings` - Problem ID mapping table
- `problems` - Problem definitions and content
- `subcategories` - Subcategories for knowledge organization
- `subcategories_i18n` - Internationalized subcategories
- `user_*` - Various user-related tables (progress, stats, attempts)
- `users` - User account information
- `user_roles` - User role assignments
- `validation_errors` - Schema validation error logs
- `validation_performance` - Validation performance metrics

### 2. Secondary Databases (Currently Empty)

#### `data/math_contest.db` (0 bytes)
- **Status**: Empty file, not actively used
- **Purpose**: Originally intended for contest-specific data
- **Recommendation**: Can be removed if not needed

#### `data/math_problems.db` (0 bytes)  
- **Status**: Empty file, referenced in `src/router/examGeneratorRoutes.js`
- **Purpose**: Originally intended for problem storage
- **Recommendation**: Remove reference or populate with data

## Backup Strategy

### Current Backups
- **Location**: `data/backup/`
- **Active Backups**: Recent backups from June-July 2025
- **Archived Backups**: `data/backup/archive/` (April 2025 backups)
- **Latest Backup**: `knowledge_cleanup_backup_2025-07-02T14-49-13.db`

### Backup Retention Policy
- Keep recent backups (< 30 days) in `data/backup/`
- Archive older backups (> 30 days) in `data/backup/archive/`
- Manual cleanup performed during database maintenance

## Database Configuration

### Connection Details
- **Driver**: SQLite3
- **Path**: Absolute path using `path.join(__dirname, '..', '..', 'knowledge.db')`
- **Error Handling**: Automatic exit on connection failure
- **Graceful Shutdown**: Proper database closure on SIGINT

### Environment Considerations
- Database path is relative to server root directory
- No environment-specific configuration currently implemented
- Consider adding `NODE_ENV` based configuration for production/development

## Maintenance Notes

### Recent Cleanup (July 2, 2025)
- ✅ Removed outdated root-level `knowledge.db` 
- ✅ Removed empty `data/database.sqlite`
- ✅ Updated database configuration with absolute paths
- ✅ Archived old backup files (April 2025)
- ✅ Added proper error handling and graceful shutdown

### Recommendations
1. **Remove unused databases**: `math_contest.db` and `math_problems.db` if not needed
2. **Environment configuration**: Add environment-based database paths
3. **Connection pooling**: Consider implementing for production
4. **Migration system**: Utilize existing migrations in `/migrations/` directory
5. **Monitoring**: Implement database health checks and performance monitoring

## File Locations Summary
```
math-project-server/
├── knowledge.db                    # Main database (13.7MB)
├── data/
│   ├── backup/                     # Active backups
│   │   ├── archive/               # Archived backups (>30 days)
│   │   └── knowledge_*.db         # Recent backup files
│   ├── math_contest.db            # Empty - consider removal
│   └── math_problems.db           # Empty - referenced in code
├── src/config/database.js         # Database configuration
└── migrations/                    # Database migration scripts
```