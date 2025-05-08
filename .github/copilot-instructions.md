# GitHub Copilot Instructions

0. 读/写数据库的时候，always请先查看我的数据库结构

## Project Architecture

1. Follow layered architecture pattern:
   - Controllers (`src/controllers/`) - Handle HTTP requests/responses
   - Services (`src/services/`) - Contain business logic
   - Repositories (`src/data/repositories/`) - Manage database operations
   - Models (`src/models/`) - Define data structures
   - Router (`src/router/`) - Define API routes and endpoint configurations
   - Middleware (`src/middleware/`) - Handle request processing, authentication, and security
   - Config (`src/config/`) - Store configuration constants and environment settings

2. Use centralized database connection from `src/data/db.js` with Knex.js and SQLite

3. All server errors must be handled through custom error classes in `src/middleware/errors/`

## Security Requirements

1. Anti-Crawler Implementation:
   - All non-public endpoints must implement user-agent validation (`src/middleware/userAgentValidator.js`)
   - Use pattern detection for suspicious access with `src/middleware/requestPatternAnalyzer.js`
   - Implement browser fingerprinting with Mozilla prefix and OS identifiers
   - Maintain allowlists for legitimate bots (Google, Bing, Baidu)
   - Apply token-based access for sensitive API endpoints
   - Set up honeypot routes to detect and block crawlers
   - Check for inconsistent headers (Accept, Accept-Language)
   - Use `src/middleware/antiCrawler.js` for comprehensive crawler detection

2. IP Management:
   - Skip security checks for local development (127.0.0.1, ::1, 192.168.x.x, 10.x.x.x)
   - Implement IP-based rate limiting with different tiers (`src/middleware/enhancedRateLimiter.js`):
     - Standard: 100 requests per 15 minutes
     - API: 50 requests per 5 minutes
     - Authentication: 10 attempts per hour
   - Maintain blacklist with `src/middleware/ipBlacklist.js`

3. Data Validation:
   - All user inputs must be validated with schema validation (`src/middleware/schemaValidation.js`)
   - Use monitored schema validation for critical endpoints (`src/middleware/monitoredSchemaValidation.js`)
   - Implement parameterized queries for database operations
   - Normalize and sanitize all user-submitted content

## API Design Patterns

1. Error Responses:
   - Use status code 403 for suspicious activity
   - Return consistent error format: `{ error: 'Error message' }`
   - Add artificial delays (1-2 seconds) when responding to suspicious requests
   - Use centralized error handling middleware (`src/middleware/errorHandler.js`)

2. Authentication Flow:
   - Public endpoints at `/api/public/`
   - Authentication endpoints at `/api/auth/` and `/api/login`
   - Competition endpoints at `/api/competitions/` have special access rules
   - All other endpoints require full authentication
   - Authentication implementation in `src/middleware/auth.js`
   - Support for multiple auth strategies (Local, Google, Apple, WeChat)

3. Performance Considerations:
   - Implement cleanup intervals for in-memory data structures
   - Use 24-hour expiration for security tokens
   - Periodically clean up tracking data to prevent memory leaks
   - Use `node-cron` for scheduled cleanup tasks

## Math Education Project Specifics

1. Problem resources must follow the established schema formats
   - Use JSON Schema validation for all problem resources
   - Schema synchronization process in `src/scripts/schema-sync/`
   - Generate schema documentation with `npm run docs:schema`

2. Knowledge points should be properly categorized and tagged
   - Follow the AMC knowledge point hierarchy
   - Ensure proper relationships between topics, subtopics, and points
   - Use consistent tagging for cross-referencing

3. Competition data should include difficulty levels and time constraints
   - Use the migration scripts for competition data (`npm run migrate:competition`)
   - Ensure all competitions have standard metadata fields
   - Follow the test suite in `__tests__/competitionRoutes.test.js`

4. Solution approaches should be stored with step-by-step explanations
   - Include detailed solution steps in a structured format
   - Link solutions to relevant knowledge points
   - Support image references for geometric problems

5. User progress tracking must be efficient and accurate
   - Implement optimized queries for progress reporting
   - Use atomic operations for updating user progress
   - Include validation for progress tracking data

6. Monitoring and Validation
   - Use validation analysis tools (`npm run validation:analyze`)
   - Set up monitoring with `npm run monitoring:install`
   - Review validation results regularly for data integrity

7. Database Management
   - Use migrations for schema changes
   - Back up database regularly with `npm run db:backup`
   - Keep seed data up-to-date with migration scripts