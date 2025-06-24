-- Optional: Create an audit table to track all learning status changes
-- This captures the complete history of learned/unlearned actions

CREATE TABLE IF NOT EXISTS user_formula_learning_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    formula_id INTEGER NOT NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('learned', 'unlearned')),
    action_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    session_duration_seconds INTEGER,  -- How long they studied before marking
    notes TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (formula_id) REFERENCES category_formulas(id)
);

-- Index for querying user's learning history
CREATE INDEX IF NOT EXISTS idx_formula_learning_history_user ON user_formula_learning_history(user_id, formula_id);
CREATE INDEX IF NOT EXISTS idx_formula_learning_history_timestamp ON user_formula_learning_history(action_timestamp);

-- View to analyze learning patterns
CREATE VIEW IF NOT EXISTS user_formula_learning_patterns AS
SELECT 
    user_id,
    formula_id,
    COUNT(CASE WHEN action = 'learned' THEN 1 END) as times_marked_learned,
    COUNT(CASE WHEN action = 'unlearned' THEN 1 END) as times_marked_unlearned,
    MAX(CASE WHEN action = 'learned' THEN action_timestamp END) as last_learned_at,
    MAX(CASE WHEN action = 'unlearned' THEN action_timestamp END) as last_unlearned_at,
    COUNT(*) as total_interactions
FROM user_formula_learning_history
GROUP BY user_id, formula_id;