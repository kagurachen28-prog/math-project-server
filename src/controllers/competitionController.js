/**
 * 竞赛控制器 - 处理与竞赛相关的所有业务逻辑
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

/**
 * 通用错误处理函数
 */
const handleError = (res, err, status = 500) => {
  console.error('数据库错误:', err);
  return res.status(status).json({ error: err.message });
};

const competitionController = {
  /**
   * 获取竞赛数量
   */
  getCompetitionsCount(req, res) {
    db.get('SELECT COUNT(*) as count FROM competitions', 
      (err, row) => {
        if (err) return handleError(res, err);
        res.json({ count: row.count });
    });
  },

  /**
   * 获取竞赛列表 (带描述信息)
   */
  getCompetitionsList(req, res) {
    // 基于语言查询参数，默认返回所有语言
    const langCode = req.query.lang || 'all';
    let query;
    let params = [];
    
    if (langCode === 'all') {
      // 返回所有语言的竞赛信息
      query = `
        SELECT c.id, c.abbreviation, c.country, 
          (SELECT title FROM competitions_details WHERE competition_id = c.id AND lang_code = 'en') as title_en,
          (SELECT title FROM competitions_details WHERE competition_id = c.id AND lang_code = 'zh') as title_zh,
          c.created_at
        FROM competitions c
        ORDER BY c.id
      `;
    } else {
      // 根据特定语言筛选
      query = `
        SELECT c.id, c.abbreviation, c.country, cd.title, c.created_at
        FROM competitions c
        JOIN competitions_details cd ON c.id = cd.competition_id
        WHERE cd.lang_code = ?
        ORDER BY c.id
      `;
      params.push(langCode);
    }
    
    db.all(query, params, (err, rows) => {
      if (err) return handleError(res, err);
      res.json(rows);
    });
  },

  /**
   * 根据abbreviation获取竞赛详情
   */
  getCompetitionDetail(req, res) {
    const { abbr } = req.query;
    if (!abbr) {
      return res.status(400).json({ error: '缺少abbr参数' });
    }

    db.get('SELECT id, abbreviation, country, created_at FROM competitions WHERE abbreviation = ?', 
      [abbr], 
      (err, competition) => {
        if (err) return handleError(res, err);
        if (!competition) {
          return res.status(404).json({ error: '竞赛未找到' });
        }
        
        // 获取该竞赛的所有语言描述
        db.all('SELECT lang_code, title, description FROM competitions_details WHERE competition_id = ?',
          [competition.id],
          (err, details) => {
            if (err) return handleError(res, err);
            
            // 将详情信息格式化为对象
            const formattedDetails = {};
            details.forEach(detail => {
              formattedDetails[detail.lang_code] = {
                title: detail.title,
                description: detail.description
              };
            });
            
            res.json({
              ...competition,
              details: formattedDetails
            });
          });
      });
  },

  /**
   * 创建新竞赛
   */
  createCompetition(req, res) {
    const { abbreviation, country, details } = req.body;
    
    if (!abbreviation || !country || !details) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    // 开始事务
    db.run('BEGIN TRANSACTION', (err) => {
      if (err) return handleError(res, err);
      
      // 创建竞赛记录
      db.run(
        'INSERT INTO competitions (abbreviation, country) VALUES (?, ?)',
        [abbreviation, country],
        function(err) {
          if (err) {
            db.run('ROLLBACK');
            // 唯一约束错误
            if (err.message.includes('UNIQUE constraint failed')) {
              return handleError(res, { message: '竞赛缩写已存在' }, 409);
            }
            return handleError(res, err);
          }
          
          const competitionId = this.lastID;
          const detailPromises = [];
          
          // 添加多语言描述
          Object.entries(details).forEach(([langCode, detail]) => {
            detailPromises.push(
              new Promise((resolve, reject) => {
                db.run(
                  'INSERT INTO competitions_details (competition_id, lang_code, title, description) VALUES (?, ?, ?, ?)',
                  [competitionId, langCode, detail.title, detail.description || null],
                  (err) => {
                    if (err) reject(err);
                    else resolve();
                  }
                );
              })
            );
          });
          
          Promise.all(detailPromises)
            .then(() => {
              db.run('COMMIT', (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  return handleError(res, err);
                }
                
                // 返回创建的竞赛信息
                db.get('SELECT * FROM competitions WHERE id = ?', [competitionId], (err, competition) => {
                  if (err) return handleError(res, err);
                  res.status(201).json(competition);
                });
              });
            })
            .catch(err => {
              db.run('ROLLBACK');
              handleError(res, err);
            });
        }
      );
    });
  },

  /**
   * 更新竞赛信息
   */
  updateCompetition(req, res) {
    const competitionId = req.params.id;
    const { abbreviation, country, details } = req.body;
    
    // 开始事务
    db.run('BEGIN TRANSACTION', (err) => {
      if (err) return handleError(res, err);
      
      // 更新竞赛基本信息
      const updates = [];
      const params = [];
      
      if (abbreviation) {
        updates.push('abbreviation = ?');
        params.push(abbreviation);
      }
      
      if (country) {
        updates.push('country = ?');
        params.push(country);
      }
      
      if (updates.length > 0) {
        params.push(competitionId);
        db.run(
          `UPDATE competitions SET ${updates.join(', ')} WHERE id = ?`,
          params,
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              if (err.message.includes('UNIQUE constraint failed')) {
                return handleError(res, { message: '竞赛缩写已存在' }, 409);
              }
              return handleError(res, err);
            }
            
            // 如果没有提供多语言详情，直接提交事务
            if (!details || Object.keys(details).length === 0) {
              db.run('COMMIT', (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  return handleError(res, err);
                }
                res.json({ success: true, id: competitionId });
              });
              return;
            }
            
            // 更新多语言详情
            const detailPromises = [];
            
            Object.entries(details).forEach(([langCode, detail]) => {
              detailPromises.push(
                new Promise((resolve, reject) => {
                  // 先检查是否存在该语言的描述
                  db.get(
                    'SELECT id FROM competitions_details WHERE competition_id = ? AND lang_code = ?',
                    [competitionId, langCode],
                    (err, row) => {
                      if (err) {
                        reject(err);
                        return;
                      }
                      
                      if (row) {
                        // 更新现有描述
                        db.run(
                          'UPDATE competitions_details SET title = ?, description = ? WHERE id = ?',
                          [detail.title, detail.description || null, row.id],
                          (err) => {
                            if (err) reject(err);
                            else resolve();
                          }
                        );
                      } else {
                        // 添加新语言描述
                        db.run(
                          'INSERT INTO competitions_details (competition_id, lang_code, title, description) VALUES (?, ?, ?, ?)',
                          [competitionId, langCode, detail.title, detail.description || null],
                          (err) => {
                            if (err) reject(err);
                            else resolve();
                          }
                        );
                      }
                    }
                  );
                })
              );
            });
            
            Promise.all(detailPromises)
              .then(() => {
                db.run('COMMIT', (err) => {
                  if (err) {
                    db.run('ROLLBACK');
                    return handleError(res, err);
                  }
                  res.json({ success: true, id: competitionId });
                });
              })
              .catch(err => {
                db.run('ROLLBACK');
                handleError(res, err);
              });
          }
        );
      } else if (details && Object.keys(details).length > 0) {
        // 只更新多语言详情
        const detailPromises = [];
        
        Object.entries(details).forEach(([langCode, detail]) => {
          detailPromises.push(
            new Promise((resolve, reject) => {
              db.get(
                'SELECT id FROM competitions_details WHERE competition_id = ? AND lang_code = ?',
                [competitionId, langCode],
                (err, row) => {
                  if (err) {
                    reject(err);
                    return;
                  }
                  
                  if (row) {
                    db.run(
                      'UPDATE competitions_details SET title = ?, description = ? WHERE id = ?',
                      [detail.title, detail.description || null, row.id],
                      (err) => {
                        if (err) reject(err);
                        else resolve();
                      }
                    );
                  } else {
                    db.run(
                      'INSERT INTO competitions_details (competition_id, lang_code, title, description) VALUES (?, ?, ?, ?)',
                      [competitionId, langCode, detail.title, detail.description || null],
                      (err) => {
                        if (err) reject(err);
                        else resolve();
                      }
                    );
                  }
                }
              );
            })
          );
        });
        
        Promise.all(detailPromises)
          .then(() => {
            db.run('COMMIT', (err) => {
              if (err) {
                db.run('ROLLBACK');
                return handleError(res, err);
              }
              res.json({ success: true, id: competitionId });
            });
          })
          .catch(err => {
            db.run('ROLLBACK');
            handleError(res, err);
          });
      } else {
        // 没有提供任何更新内容
        db.run('ROLLBACK');
        res.status(400).json({ error: '未提供任何更新内容' });
      }
    });
  },

  /**
   * 删除竞赛
   */
  deleteCompetition(req, res) {
    const competitionId = req.params.id;
    
    // 开始事务
    db.run('BEGIN TRANSACTION', (err) => {
      if (err) return handleError(res, err);
      
      // 删除关联的多语言描述
      db.run(
        'DELETE FROM competitions_details WHERE competition_id = ?',
        [competitionId],
        (err) => {
          if (err) {
            db.run('ROLLBACK');
            return handleError(res, err);
          }
          
          // 删除关联的评分规则
          db.run(
            'DELETE FROM competition_rules WHERE competition_id = ?',
            [competitionId],
            (err) => {
              if (err) {
                db.run('ROLLBACK');
                return handleError(res, err);
              }
              
              // 删除竞赛主记录
              db.run(
                'DELETE FROM competitions WHERE id = ?',
                [competitionId],
                function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    return handleError(res, err);
                  }
                  
                  if (this.changes === 0) {
                    db.run('ROLLBACK');
                    return res.status(404).json({ error: '竞赛不存在' });
                  }
                  
                  db.run('COMMIT', (err) => {
                    if (err) {
                      db.run('ROLLBACK');
                      return handleError(res, err);
                    }
                    res.json({ success: true, message: '竞赛已删除' });
                  });
                }
              );
            }
          );
        }
      );
    });
  },

  /**
   * 添加竞赛评分规则
   */
  addCompetitionRule(req, res) {
    const competitionId = req.params.id;
    const { year, question_scores, metadata } = req.body;
    
    if (!year || !question_scores) {
      return res.status(400).json({ error: '缺少必要参数' });
    }
    
    db.run(
      'INSERT INTO competition_rules (competition_id, year, question_scores, metadata) VALUES (?, ?, ?, ?)',
      [competitionId, year, JSON.stringify(question_scores), metadata ? JSON.stringify(metadata) : null],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return handleError(res, { message: '该年份的规则已存在' }, 409);
          }
          return handleError(res, err);
        }
        
        res.status(201).json({ 
          id: this.lastID, 
          competition_id: competitionId, 
          year: year
        });
      }
    );
  },

  /**
   * 获取竞赛评分规则
   */
  getCompetitionRules(req, res) {
    const competitionId = req.params.id;
    const year = req.query.year; // 可选参数，按年份筛选
    
    let query = 'SELECT id, competition_id, year, question_scores, metadata FROM competition_rules WHERE competition_id = ?';
    let params = [competitionId];
    
    if (year) {
      query += ' AND year = ?';
      params.push(year);
    }
    
    query += ' ORDER BY year DESC';
    
    db.all(query, params, (err, rules) => {
      if (err) return handleError(res, err);
      
      // 解析JSON字符串为对象
      const formattedRules = rules.map(rule => ({
        ...rule,
        question_scores: JSON.parse(rule.question_scores),
        metadata: rule.metadata ? JSON.parse(rule.metadata) : null
      }));
      
      res.json(formattedRules);
    });
  },

  /**
   * 更新竞赛评分规则
   */
  updateCompetitionRule(req, res) {
    const { competitionId, ruleId } = req.params;
    const { year, question_scores, metadata } = req.body;
    
    const updates = [];
    const params = [];
    
    if (year) {
      updates.push('year = ?');
      params.push(year);
    }
    
    if (question_scores) {
      updates.push('question_scores = ?');
      params.push(JSON.stringify(question_scores));
    }
    
    if (metadata !== undefined) {
      updates.push('metadata = ?');
      params.push(metadata ? JSON.stringify(metadata) : null);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: '未提供任何更新内容' });
    }
    
    params.push(ruleId);
    params.push(competitionId);
    
    db.run(
      `UPDATE competition_rules SET ${updates.join(', ')} WHERE id = ? AND competition_id = ?`,
      params,
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return handleError(res, { message: '该年份的规则已存在' }, 409);
          }
          return handleError(res, err);
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ error: '规则不存在或不属于该竞赛' });
        }
        
        res.json({ success: true, id: ruleId });
      }
    );
  },

  /**
   * 删除竞赛评分规则
   */
  deleteCompetitionRule(req, res) {
    const { competitionId, ruleId } = req.params;
    
    db.run(
      'DELETE FROM competition_rules WHERE id = ? AND competition_id = ?',
      [ruleId, competitionId],
      function(err) {
        if (err) return handleError(res, err);
        
        if (this.changes === 0) {
          return res.status(404).json({ error: '规则不存在或不属于该竞赛' });
        }
        
        res.json({ success: true, message: '规则已删除' });
      }
    );
  }
};

module.exports = competitionController;