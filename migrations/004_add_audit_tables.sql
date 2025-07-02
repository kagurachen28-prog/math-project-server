-- Migration: Add Audit Tables for Critical Data Tracking
-- Date: 2025-07-02
-- Description: 
--   Creates comprehensive audit tables to track changes to critical data:
--   1. User roles and permissions
--   2. Exam scores and results
--   3. User profile changes
--   4. Admin actions

-- =====================================================
-- PART 1: Create General Audit Log Table
-- =====================================================

-- General audit log for all critical operations
CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('INSERT', 'UPDATE', 'DELETE')),
    user_id INTEGER NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address TEXT,
    user_agent TEXT,
    old_values JSON,
    new_values JSON,
    change_reason TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_audit_log_table_record ON audit_log(table_name, record_id);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_timestamp ON audit_log(timestamp);
CREATE INDEX idx_audit_log_action ON audit_log(action);

-- =====================================================
-- PART 2: Specific Audit Tables for Critical Data
-- =====================================================

-- Audit table for user changes (roles, admin status, etc.)
CREATE TABLE IF NOT EXISTS audit_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    changed_by INTEGER NOT NULL,
    change_type TEXT NOT NULL CHECK(change_type IN (
        'role_change',
        'admin_grant',
        'admin_revoke',
        'account_status_change',
        'password_reset',
        'email_change',
        'profile_update'
    )),
    old_value TEXT,
    new_value TEXT,
    change_reason TEXT,
    ip_address TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE INDEX idx_audit_users_user ON audit_users(user_id);
CREATE INDEX idx_audit_users_changed_by ON audit_users(changed_by);
CREATE INDEX idx_audit_users_timestamp ON audit_users(timestamp);
CREATE INDEX idx_audit_users_change_type ON audit_users(change_type);

-- Audit table for exam results changes
CREATE TABLE IF NOT EXISTS audit_exam_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_result_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    changed_by INTEGER NOT NULL,
    change_type TEXT NOT NULL CHECK(change_type IN (
        'score_update',
        'status_change',
        'manual_grading',
        'score_adjustment',
        'result_invalidation',
        'result_restoration'
    )),
    old_score REAL,
    new_score REAL,
    old_status TEXT,
    new_status TEXT,
    change_reason TEXT NOT NULL,
    supporting_evidence TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (exam_result_id) REFERENCES exam_results(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE INDEX idx_audit_exam_results_exam ON audit_exam_results(exam_result_id);
CREATE INDEX idx_audit_exam_results_user ON audit_exam_results(user_id);
CREATE INDEX idx_audit_exam_results_changed_by ON audit_exam_results(changed_by);
CREATE INDEX idx_audit_exam_results_timestamp ON audit_exam_results(timestamp);

-- Audit table for user role assignments
CREATE TABLE IF NOT EXISTS audit_user_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    assigned_by INTEGER NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('GRANT', 'REVOKE')),
    role_name TEXT NOT NULL,
    effective_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    effective_until TIMESTAMP,
    reason TEXT,
    approval_reference TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (assigned_by) REFERENCES users(id)
);

CREATE INDEX idx_audit_user_roles_user ON audit_user_roles(user_id);
CREATE INDEX idx_audit_user_roles_assigned_by ON audit_user_roles(assigned_by);
CREATE INDEX idx_audit_user_roles_timestamp ON audit_user_roles(timestamp);
CREATE INDEX idx_audit_user_roles_role ON audit_user_roles(role_name);

-- Audit table for sensitive admin actions
CREATE TABLE IF NOT EXISTS audit_admin_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id INTEGER NOT NULL,
    action_type TEXT NOT NULL,
    target_table TEXT,
    target_id TEXT,
    action_description TEXT NOT NULL,
    risk_level TEXT CHECK(risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    ip_address TEXT,
    session_id TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSON,
    FOREIGN KEY (admin_id) REFERENCES users(id)
);

CREATE INDEX idx_audit_admin_actions_admin ON audit_admin_actions(admin_id);
CREATE INDEX idx_audit_admin_actions_timestamp ON audit_admin_actions(timestamp);
CREATE INDEX idx_audit_admin_actions_risk ON audit_admin_actions(risk_level);

-- =====================================================
-- PART 3: Create Triggers for Automatic Audit Logging
-- =====================================================

-- Trigger for tracking user role changes
CREATE TRIGGER IF NOT EXISTS audit_user_role_change
AFTER UPDATE OF role ON users
FOR EACH ROW
WHEN OLD.role != NEW.role
BEGIN
    INSERT INTO audit_users (
        user_id,
        changed_by,
        change_type,
        old_value,
        new_value,
        change_reason,
        timestamp
    ) VALUES (
        NEW.id,
        NEW.id, -- This should be set by the application with actual user
        'role_change',
        OLD.role,
        NEW.role,
        'Role updated via system',
        CURRENT_TIMESTAMP
    );
END;

-- Trigger for tracking admin status changes
CREATE TRIGGER IF NOT EXISTS audit_user_admin_change
AFTER UPDATE OF is_admin ON users
FOR EACH ROW
WHEN OLD.is_admin != NEW.is_admin
BEGIN
    INSERT INTO audit_users (
        user_id,
        changed_by,
        change_type,
        old_value,
        new_value,
        change_reason,
        timestamp
    ) VALUES (
        NEW.id,
        NEW.id, -- This should be set by the application with actual user
        CASE 
            WHEN NEW.is_admin = 1 THEN 'admin_grant'
            ELSE 'admin_revoke'
        END,
        CAST(OLD.is_admin AS TEXT),
        CAST(NEW.is_admin AS TEXT),
        'Admin status changed via system',
        CURRENT_TIMESTAMP
    );
END;

-- Trigger for tracking exam score changes
CREATE TRIGGER IF NOT EXISTS audit_exam_score_change
AFTER UPDATE OF score ON exam_results
FOR EACH ROW
WHEN OLD.score != NEW.score
BEGIN
    INSERT INTO audit_exam_results (
        exam_result_id,
        user_id,
        changed_by,
        change_type,
        old_score,
        new_score,
        change_reason,
        timestamp
    ) VALUES (
        NEW.id,
        NEW.user_id,
        NEW.user_id, -- This should be set by the application with actual user
        'score_update',
        OLD.score,
        NEW.score,
        'Score updated via system',
        CURRENT_TIMESTAMP
    );
END;

-- Trigger for tracking exam status changes
CREATE TRIGGER IF NOT EXISTS audit_exam_status_change
AFTER UPDATE OF status ON exam_results
FOR EACH ROW
WHEN OLD.status != NEW.status
BEGIN
    INSERT INTO audit_exam_results (
        exam_result_id,
        user_id,
        changed_by,
        change_type,
        old_status,
        new_status,
        change_reason,
        timestamp
    ) VALUES (
        NEW.id,
        NEW.user_id,
        NEW.user_id, -- This should be set by the application with actual user
        'status_change',
        OLD.status,
        NEW.status,
        'Status updated via system',
        CURRENT_TIMESTAMP
    );
END;

-- =====================================================
-- PART 4: Create Views for Audit Reporting
-- =====================================================

-- View for user change history
CREATE VIEW IF NOT EXISTS v_user_audit_history AS
SELECT 
    au.id,
    au.user_id,
    u.name as user_name,
    u.email as user_email,
    au.change_type,
    au.old_value,
    au.new_value,
    au.change_reason,
    cb.name as changed_by_name,
    cb.email as changed_by_email,
    au.timestamp
FROM audit_users au
JOIN users u ON au.user_id = u.id
JOIN users cb ON au.changed_by = cb.id
ORDER BY au.timestamp DESC;

-- View for exam result audit history
CREATE VIEW IF NOT EXISTS v_exam_audit_history AS
SELECT 
    aer.id,
    aer.exam_result_id,
    er.exam_id,
    er.exam_type,
    u.name as student_name,
    u.email as student_email,
    aer.change_type,
    aer.old_score,
    aer.new_score,
    aer.old_status,
    aer.new_status,
    aer.change_reason,
    cb.name as changed_by_name,
    cb.email as changed_by_email,
    aer.timestamp
FROM audit_exam_results aer
JOIN exam_results er ON aer.exam_result_id = er.id
JOIN users u ON aer.user_id = u.id
JOIN users cb ON aer.changed_by = cb.id
ORDER BY aer.timestamp DESC;

-- =====================================================
-- PART 5: Security and Compliance Features
-- =====================================================

-- Table for audit log retention policies
CREATE TABLE IF NOT EXISTS audit_retention_policies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL UNIQUE,
    retention_days INTEGER NOT NULL,
    archive_enabled BOOLEAN DEFAULT FALSE,
    last_cleanup TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default retention policies
INSERT OR IGNORE INTO audit_retention_policies (table_name, retention_days, archive_enabled) VALUES
    ('audit_log', 365, TRUE),
    ('audit_users', 730, TRUE),
    ('audit_exam_results', 1095, TRUE), -- 3 years
    ('audit_user_roles', 1095, TRUE),
    ('audit_admin_actions', 1825, TRUE); -- 5 years

-- Table for audit access logs (who viewed audit logs)
CREATE TABLE IF NOT EXISTS audit_access_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    audit_table_accessed TEXT NOT NULL,
    records_viewed INTEGER,
    filters_applied JSON,
    ip_address TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_audit_access_user ON audit_access_log(user_id);
CREATE INDEX idx_audit_access_timestamp ON audit_access_log(timestamp);

-- =====================================================
-- PART 6: Helper Functions via Views
-- =====================================================

-- View to show recent critical changes
CREATE VIEW IF NOT EXISTS v_recent_critical_changes AS
SELECT 
    'user_admin' as change_category,
    au.timestamp,
    u.name as affected_user,
    au.change_type,
    au.old_value,
    au.new_value,
    cb.name as changed_by
FROM audit_users au
JOIN users u ON au.user_id = u.id
JOIN users cb ON au.changed_by = cb.id
WHERE au.change_type IN ('admin_grant', 'admin_revoke', 'role_change')
    AND au.timestamp > datetime('now', '-7 days')

UNION ALL

SELECT 
    'exam_score' as change_category,
    aer.timestamp,
    u.name as affected_user,
    aer.change_type,
    CAST(aer.old_score AS TEXT) as old_value,
    CAST(aer.new_score AS TEXT) as new_value,
    cb.name as changed_by
FROM audit_exam_results aer
JOIN users u ON aer.user_id = u.id
JOIN users cb ON aer.changed_by = cb.id
WHERE aer.change_type IN ('score_update', 'manual_grading', 'score_adjustment')
    AND aer.timestamp > datetime('now', '-7 days')

ORDER BY timestamp DESC;

-- Add comments for documentation
-- Note: SQLite doesn't support COMMENT ON, but we include them as SQL comments
-- COMMENT ON TABLE audit_log IS 'General audit log for all database changes';
-- COMMENT ON TABLE audit_users IS 'Tracks all changes to user accounts including roles and permissions';
-- COMMENT ON TABLE audit_exam_results IS 'Tracks all changes to exam scores and results';
-- COMMENT ON TABLE audit_user_roles IS 'Tracks role assignments and revocations';
-- COMMENT ON TABLE audit_admin_actions IS 'Tracks all administrative actions for compliance';