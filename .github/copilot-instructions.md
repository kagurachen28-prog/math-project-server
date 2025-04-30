# GitHub Copilot Instructions

## Project Architecture

1. Follow layered architecture pattern:
   - Controllers (`src/controllers/`) - Handle HTTP requests/responses
   - Services (`src/services/`) - Contain business logic
   - Repositories (`src/data/repositories/`) - Manage database operations
   - Models (`src/models/`) - Define data structures

2. Use centralized database connection from `src/data/db.js`

3. All server errors must be handled through custom error classes in `src/utils/errors/`

## Security Requirements

1. Anti-Crawler Implementation:
   - All non-public endpoints must implement user-agent validation
   - Use pattern detection for suspicious access (check timing, number of requests)
   - Implement browser fingerprinting with Mozilla prefix and OS identifiers
   - Maintain allowlists for legitimate bots (Google, Bing, Baidu)
   - Apply token-based access for sensitive API endpoints
   - Set up honeypot routes to detect and block crawlers
   - Check for inconsistent headers (Accept, Accept-Language)

2. IP Management:
   - Skip security checks for local development (127.0.0.1, ::1, 192.168.x.x, 10.x.x.x)
   - Implement IP-based rate limiting with different tiers:
     - Standard: 100 requests per 15 minutes
     - API: 50 requests per 5 minutes
     - Authentication: 10 attempts per hour

3. Data Validation:
   - All user inputs must be validated with schema validation
   - Implement parameterized queries for database operations
   - Normalize and sanitize all user-submitted content

## API Design Patterns

1. Error Responses:
   - Use status code 403 for suspicious activity
   - Return consistent error format: `{ error: 'Error message' }`
   - Add artificial delays (1-2 seconds) when responding to suspicious requests

2. Authentication Flow:
   - Public endpoints at `/api/public/`
   - Authentication endpoints at `/api/auth/` and `/api/login`
   - Competition endpoints at `/api/competitions/` have special access rules
   - All other endpoints require full authentication

3. Performance Considerations:
   - Implement cleanup intervals for in-memory data structures
   - Use 24-hour expiration for security tokens
   - Periodically clean up tracking data to prevent memory leaks

## Math Education Project Specifics

1. Problem resources must follow the established schema formats
2. Knowledge points should be properly categorized and tagged
3. Competition data should include difficulty levels and time constraints
4. Solution approaches should be stored with step-by-step explanations
5. User progress tracking must be efficient and accurate