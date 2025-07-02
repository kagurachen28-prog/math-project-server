/**
 * 增强版问题模型
 * 
 * 此模型使用直接导入的schema对象进行验证，
 * 并实现标准的CRUD操作。
 */

const BaseModel = require('../BaseModel');
const { problemSchema } = require('../../data/schema').base;

class EnhancedProblemModel extends BaseModel {
  /**
   * 创建问题模型实例
   */
  constructor() {
    // 传递表名和schema对象直接给BaseModel
    super('problems', problemSchema);
  }

  /**
   * 查找特定难度级别的问题
   * 
   * @param {number} difficultyLevel - 难度级别（1-5）
   * @param {Object} options - 查询选项
   * @param {number} [options.limit=10] - 返回的最大问题数量
   * @returns {Promise<Array>} 问题列表
   */
  async findByDifficulty(difficultyLevel, options = { limit: 10 }) {
    // Updated to use new difficulty_level column name
    return this.findAll('difficulty_level = ? LIMIT ?', [difficultyLevel, options.limit]);
  }

  /**
   * 查找特定主题的问题
   * 
   * @param {string} topic - 问题主题
   * @param {Object} options - 查询选项
   * @param {number} [options.limit=20] - 返回的最大问题数量
   * @returns {Promise<Array>} 问题列表
   */
  async findByTopic(topic, options = { limit: 20 }) {
    // Updated to use new category column name instead of topic
    return this.findAll('category = ? LIMIT ?', [topic, options.limit]);
  }

  /**
   * 根据知识点查找相关问题
   * 
   * @param {number} knowledgePointId - 知识点ID
   * @returns {Promise<Array>} 相关问题列表
   */
  async findByKnowledgePoint(knowledgePointId) {
    // 使用子查询找到所有与指定知识点相关的问题
    return new Promise((resolve, reject) => {
      const db = require('../../data/db');
      const sql = `
        SELECT p.* FROM problems p
        JOIN problem_knowledge_points pkp ON p.id = pkp.problem_id
        WHERE pkp.knowledge_point_id = ?
      `;
      
      db.all(sql, [knowledgePointId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * 创建问题并关联知识点
   * 
   * @param {Object} problemData - 问题数据
   * @param {Array<number>} knowledgePointIds - 关联的知识点ID数组
   * @returns {Promise<Object>} 创建的问题
   */
  async createWithKnowledgePoints(problemData, knowledgePointIds = []) {
    const db = require('../../data/db');
    
    // 使用事务确保数据一致性
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // 先创建问题
        this.create(problemData)
          .then(problem => {
            // 如果没有知识点需要关联，提交事务并返回
            if (!knowledgePointIds.length) {
              db.run('COMMIT', err => {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                resolve(problem);
              });
              return;
            }
            
            // 批量插入知识点关联
            const stmt = db.prepare(`
              INSERT INTO problem_knowledge_points (problem_id, knowledge_point_id, relevance)
              VALUES (?, ?, ?)
            `);
            
            let insertError = null;
            
            // 为每个知识点创建关联
            knowledgePointIds.forEach(knowledgePointId => {
              stmt.run(problem.id, knowledgePointId, 1.0, err => {
                if (err && !insertError) {
                  insertError = err;
                }
              });
            });
            
            stmt.finalize(err => {
              if (err || insertError) {
                db.run('ROLLBACK');
                return reject(err || insertError);
              }
              
              // 提交事务
              db.run('COMMIT', err => {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                resolve(problem);
              });
            });
          })
          .catch(err => {
            db.run('ROLLBACK');
            reject(err);
          });
      });
    });
  }

  /**
   * 更新问题并处理知识点关联
   * 
   * @param {number} id - 问题ID
   * @param {Object} problemData - 要更新的问题数据
   * @param {Array<number>} [knowledgePointIds] - 新的知识点ID数组（如果提供）
   * @returns {Promise<Object>} 更新后的问题
   */
  async updateWithKnowledgePoints(id, problemData, knowledgePointIds) {
    const db = require('../../data/db');
    
    // 如果没有提供知识点IDs，只更新问题本身
    if (!knowledgePointIds) {
      return this.update(id, problemData);
    }
    
    // 使用事务处理更新和知识点关联
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        // 先更新问题
        this.update(id, problemData)
          .then(problem => {
            // 删除现有知识点关联
            db.run(
              'DELETE FROM problem_knowledge_points WHERE problem_id = ?',
              [id],
              err => {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(err);
                }
                
                // 如果没有新的知识点需要关联，提交事务并返回
                if (!knowledgePointIds.length) {
                  db.run('COMMIT', err => {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    resolve(problem);
                  });
                  return;
                }
                
                // 批量插入新的知识点关联
                const stmt = db.prepare(`
                  INSERT INTO problem_knowledge_points (problem_id, knowledge_point_id, relevance)
                  VALUES (?, ?, ?)
                `);
                
                let insertError = null;
                
                // 为每个知识点创建关联
                knowledgePointIds.forEach(knowledgePointId => {
                  stmt.run(id, knowledgePointId, 1.0, err => {
                    if (err && !insertError) {
                      insertError = err;
                    }
                  });
                });
                
                stmt.finalize(err => {
                  if (err || insertError) {
                    db.run('ROLLBACK');
                    return reject(err || insertError);
                  }
                  
                  // 提交事务
                  db.run('COMMIT', err => {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(err);
                    }
                    resolve(problem);
                  });
                });
              }
            );
          })
          .catch(err => {
            db.run('ROLLBACK');
            reject(err);
          });
      });
    });
  }

  /**
   * 获取问题的所有相关知识点
   * 
   * @param {number} problemId - 问题ID
   * @returns {Promise<Array>} 相关知识点列表
   */
  async getKnowledgePoints(problemId) {
    return new Promise((resolve, reject) => {
      const db = require('../../data/db');
      const sql = `
        SELECT kp.* FROM knowledge_points kp
        JOIN problem_knowledge_points pkp ON kp.id = pkp.knowledge_point_id
        WHERE pkp.problem_id = ?
      `;
      
      db.all(sql, [problemId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }
}

// 导出单例实例
module.exports = new EnhancedProblemModel();