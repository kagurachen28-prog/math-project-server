/**
 * 竞赛数据仓库 - 处理所有与竞赛相关的数据库操作
 */
const db = require('../../config/database');
const BaseRepository = require('./BaseRepository');

class CompetitionRepository extends BaseRepository {
  /**
   * 获取特定竞赛详情
   */
  getCompetition(id) {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT c.*, 
         (SELECT COUNT(*) FROM past_papers WHERE competition_id = c.id) AS paper_count,
         (SELECT COUNT(DISTINCT year) FROM past_papers WHERE competition_id = c.id) AS year_count
         FROM competitions c
         WHERE c.id = ?`,
        [id],
        (err, competition) => {
          if (err) return reject(err);
          if (!competition) return resolve(null);
          
          // 获取竞赛的年份列表
          db.all(
            `SELECT DISTINCT year 
             FROM past_papers 
             WHERE competition_id = ? 
             ORDER BY year DESC`,
            [id],
            (err, years) => {
              if (err) return reject(err);
              
              competition.years = years.map(y => y.year);
              
              // 获取该竞赛下的试卷总数
              db.all(
                `SELECT year, COUNT(*) as count
                 FROM past_papers
                 WHERE competition_id = ?
                 GROUP BY year
                 ORDER BY year DESC`,
                [id],
                (err, yearStats) => {
                  if (err) return reject(err);
                  
                  competition.yearStats = yearStats;
                  
                  resolve(competition);
                }
              );
            }
          );
        }
      );
    });
  }
  
  /**
   * 获取竞赛列表及其试卷数量
   */
  getAllCompetitions() {
    return new Promise((resolve, reject) => {
      // 获取所有竞赛
      db.all(
        `SELECT c.*, 
         (SELECT COUNT(*) FROM past_papers WHERE competition_id = c.id) AS paper_count,
         (SELECT COUNT(DISTINCT year) FROM past_papers WHERE competition_id = c.id) AS year_count
         FROM competitions c
         ORDER BY c.id ASC`,
        (err, competitions) => {
          if (err) return reject(err);
          
          // 获取每个竞赛的年份列表
          const promises = competitions.map(competition => {
            return new Promise((resolve, reject) => {
              db.all(
                `SELECT DISTINCT year 
                 FROM past_papers 
                 WHERE competition_id = ? 
                 ORDER BY year DESC`,
                [competition.id],
                (err, years) => {
                  if (err) {
                    reject(err);
                    return;
                  }
                  
                  competition.years = years.map(y => y.year);
                  resolve(competition);
                }
              );
            });
          });
          
          Promise.all(promises)
            .then(results => {
              resolve(results);
            })
            .catch(error => {
              reject(error);
            });
        }
      );
    });
  }
  
  /**
   * 获取特定竞赛的所有试卷按年份分组
   */
  getPapersByCompetitionGroupedByYear(competitionId) {
    return new Promise((resolve, reject) => {
      // 先获取竞赛信息
      db.get('SELECT * FROM competitions WHERE id = ?', [competitionId], (err, competition) => {
        if (err) return reject(err);
        if (!competition) return resolve(null);
        
        // 获取该竞赛下的试卷，按年份分组
        db.all(
          `SELECT year, COUNT(*) as paper_count
           FROM past_papers
           WHERE competition_id = ?
           GROUP BY year
           ORDER BY year DESC`,
          [competitionId],
          (err, years) => {
            if (err) return reject(err);
            
            // 获取所有试卷
            db.all(
              `SELECT pp.*, c.description_en, c.description_cn, c.title_en, c.title_cn
               FROM past_papers pp
               LEFT JOIN competitions c ON pp.competition_id = c.id
               WHERE pp.competition_id = ?
               ORDER BY pp.year DESC, pp.abbreviation ASC`,
              [competitionId],
              (err, papers) => {
                if (err) return reject(err);
                
                // 将试卷按年份分组
                const papersByYear = {};
                years.forEach(year => {
                  papersByYear[year.year] = papers.filter(paper => paper.year === year.year);
                });
                
                // 构建响应
                resolve({
                  competition,
                  years: years.map(y => y.year),
                  papersByYear
                });
              }
            );
          }
        );
      });
    });
  }

  /**
   * 获取竞赛数量
   * @returns {Promise<number>} 竞赛总数
   */
  async getCompetitionsCount() {
    const result = await this.get('SELECT COUNT(*) as count FROM competitions');
    return result.count;
  }

  /**
   * 获取竞赛列表（带描述信息）
   * @param {string} langCode 语言代码，'all'表示所有语言
   * @returns {Promise<Array>} 竞赛列表
   */
  async getCompetitionsList(langCode = 'all') {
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
    
    return this.all(query, params);
  }

  /**
   * 根据缩写获取竞赛详情
   * @param {string} abbreviation 竞赛缩写
   * @returns {Promise<Object>} 竞赛详情
   */
  async getCompetitionByAbbreviation(abbreviation) {
    const competition = await this.get(
      'SELECT id, abbreviation, country, created_at FROM competitions WHERE abbreviation = ?', 
      [abbreviation]
    );
    
    if (!competition) {
      return null;
    }
    
    // 获取该竞赛的所有语言描述
    const details = await this.all(
      'SELECT lang_code, title, description FROM competitions_details WHERE competition_id = ?',
      [competition.id]
    );
    
    // 将详情信息格式化为对象
    const formattedDetails = {};
    details.forEach(detail => {
      formattedDetails[detail.lang_code] = {
        title: detail.title,
        description: detail.description
      };
    });
    
    return {
      ...competition,
      details: formattedDetails
    };
  }

  /**
   * 创建新竞赛
   * @param {string} abbreviation 竞赛缩写
   * @param {string} country 国家
   * @param {Object} details 多语言详情
   * @returns {Promise<Object>} 创建的竞赛
   */
  async createCompetition(abbreviation, country, details) {
    // 使用事务确保操作的原子性
    return this.transaction(async () => {
      try {
        // 创建竞赛记录
        const result = await this.run(
          'INSERT INTO competitions (abbreviation, country) VALUES (?, ?)',
          [abbreviation, country]
        );
        
        const competitionId = result.lastID;
        
        // 添加多语言描述
        for (const [langCode, detail] of Object.entries(details)) {
          await this.run(
            'INSERT INTO competitions_details (competition_id, lang_code, title, description) VALUES (?, ?, ?, ?)',
            [competitionId, langCode, detail.title, detail.description || null]
          );
        }
        
        // 返回创建的竞赛信息
        return this.get('SELECT * FROM competitions WHERE id = ?', [competitionId]);
      } catch (error) {
        // 唯一约束错误
        if (error.message.includes('UNIQUE constraint failed')) {
          throw new Error('竞赛缩写已存在');
        }
        throw error;
      }
    });
  }

  /**
   * 更新竞赛信息
   * @param {number} competitionId 竞赛ID
   * @param {Object} data 更新数据
   * @returns {Promise<Object>} 更新结果
   */
  async updateCompetition(competitionId, data) {
    const { abbreviation, country, details } = data;
    
    // 使用事务确保操作的原子性
    return this.transaction(async () => {
      try {
        let result = { changes: 0 };
        
        // 更新竞赛基本信息
        if (abbreviation || country) {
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
          
          params.push(competitionId);
          result = await this.run(
            `UPDATE competitions SET ${updates.join(', ')} WHERE id = ?`,
            params
          );
        }
        
        // 更新多语言详情
        if (details && Object.keys(details).length > 0) {
          for (const [langCode, detail] of Object.entries(details)) {
            // 检查是否存在该语言的描述
            const existingDetail = await this.get(
              'SELECT id FROM competitions_details WHERE competition_id = ? AND lang_code = ?',
              [competitionId, langCode]
            );
            
            if (existingDetail) {
              // 更新现有描述
              await this.run(
                'UPDATE competitions_details SET title = ?, description = ? WHERE id = ?',
                [detail.title, detail.description || null, existingDetail.id]
              );
            } else {
              // 添加新语言描述
              await this.run(
                'INSERT INTO competitions_details (competition_id, lang_code, title, description) VALUES (?, ?, ?, ?)',
                [competitionId, langCode, detail.title, detail.description || null]
              );
            }
          }
        }
        
        return result;
      } catch (error) {
        // 唯一约束错误
        if (error.message.includes('UNIQUE constraint failed')) {
          throw new Error('竞赛缩写已存在');
        }
        throw error;
      }
    });
  }

  /**
   * 删除竞赛
   * @param {number} competitionId 竞赛ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteCompetition(competitionId) {
    // 使用事务确保操作的原子性
    return this.transaction(async () => {
      // 删除关联的多语言描述
      await this.run(
        'DELETE FROM competitions_details WHERE competition_id = ?',
        [competitionId]
      );
      
      // 删除关联的评分规则
      await this.run(
        'DELETE FROM competition_rules WHERE competition_id = ?',
        [competitionId]
      );
      
      // 删除竞赛主记录
      return this.run(
        'DELETE FROM competitions WHERE id = ?',
        [competitionId]
      );
    });
  }

  /**
   * 添加竞赛评分规则
   * @param {number} competitionId 竞赛ID
   * @param {number} year 年份
   * @param {Object} questionScores 题目分数
   * @param {Object} metadata 元数据
   * @returns {Promise<Object>} 创建的规则
   */
  async addCompetitionRule(competitionId, year, questionScores, metadata) {
    try {
      const result = await this.run(
        'INSERT INTO competition_rules (competition_id, year, question_scores, metadata) VALUES (?, ?, ?, ?)',
        [
          competitionId, 
          year, 
          JSON.stringify(questionScores), 
          metadata ? JSON.stringify(metadata) : null
        ]
      );
      
      return { id: result.lastID };
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        throw new Error('该年份的规则已存在');
      }
      throw error;
    }
  }

  /**
   * 获取竞赛评分规则
   * @param {number} competitionId 竞赛ID
   * @param {number} year 年份(可选)
   * @returns {Promise<Array>} 规则列表
   */
  async getCompetitionRules(competitionId, year) {
    let query = 'SELECT id, competition_id, year, question_scores, metadata FROM competition_rules WHERE competition_id = ?';
    let params = [competitionId];
    
    if (year) {
      query += ' AND year = ?';
      params.push(year);
    }
    
    query += ' ORDER BY year DESC';
    
    const rules = await this.all(query, params);
    
    // 解析JSON字符串为对象
    return rules.map(rule => ({
      ...rule,
      question_scores: JSON.parse(rule.question_scores),
      metadata: rule.metadata ? JSON.parse(rule.metadata) : null
    }));
  }

  /**
   * 更新竞赛评分规则
   * @param {number} ruleId 规则ID
   * @param {number} competitionId 竞赛ID
   * @param {Object} data 更新数据
   * @returns {Promise<Object>} 更新结果
   */
  async updateCompetitionRule(ruleId, competitionId, data) {
    const { year, question_scores, metadata } = data;
    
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
    
    params.push(ruleId);
    params.push(competitionId);
    
    try {
      return this.run(
        `UPDATE competition_rules SET ${updates.join(', ')} WHERE id = ? AND competition_id = ?`,
        params
      );
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        throw new Error('该年份的规则已存在');
      }
      throw error;
    }
  }

  /**
   * 删除竞赛评分规则
   * @param {number} ruleId 规则ID
   * @param {number} competitionId 竞赛ID
   * @returns {Promise<Object>} 删除结果
   */
  async deleteCompetitionRule(ruleId, competitionId) {
    return this.run(
      'DELETE FROM competition_rules WHERE id = ? AND competition_id = ?',
      [ruleId, competitionId]
    );
  }
}

module.exports = new CompetitionRepository();