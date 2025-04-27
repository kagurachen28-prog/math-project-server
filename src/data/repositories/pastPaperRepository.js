/**
 * 试卷数据仓库 - 处理所有与试卷相关的数据库操作
 */
const db = require('../../config/database');

const pastPaperRepository = {
  /**
   * 获取所有可用年份
   */
  getYears() {
    return new Promise((resolve, reject) => {
      db.all('SELECT DISTINCT year FROM past_papers ORDER BY year DESC',
        (err, rows) => {
          if (err) return reject(err);
          resolve(rows.map(row => row.year));
        });
    });
  },
  
  /**
   * 根据条件获取试卷列表
   */
  getPapers(filters = {}) {
    return new Promise((resolve, reject) => {
      let query = `SELECT pp.*, 
                  c.description_en, c.description_cn, c.title_en, c.title_cn 
                  FROM past_papers pp
                  LEFT JOIN competitions c ON pp.competition_id = c.id`;
      let params = [];
      let conditions = [];
      
      if (filters.year) {
        conditions.push('pp.year = ?');
        params.push(filters.year);
      }
      
      if (filters.competitionId) {
        conditions.push('pp.competition_id = ?');
        params.push(filters.competitionId);
      }
      
      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      
      query += ' ORDER BY pp.year DESC, pp.abbreviation ASC';
      
      db.all(query, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows);
      });
    });
  },
  
  /**
   * 获取特定试卷的详细信息
   */
  getPaperDetail(paperId) {
    return new Promise((resolve, reject) => {
      // 先获取试卷信息，包含关联的竞赛信息
      db.get(`
        SELECT pp.*, 
              c.description_en, c.description_cn, c.title_en, c.title_cn 
        FROM past_papers pp
        LEFT JOIN competitions c ON pp.competition_id = c.id
        WHERE pp.id = ?`, 
        [paperId], 
        (err, paperData) => {
          if (err) return reject(err);
          if (!paperData) return resolve(null);
          
          // 获取试卷中所有的过去试卷问题
          db.all(
            `SELECT * FROM past_paper_problems
            WHERE paper_id = ?
            ORDER BY question_number ASC`,
            [paperId],
            (err, problems) => {
              if (err) return reject(err);
              
              // 解析每个问题的选项和解决方案
              const parsedProblems = problems.map(problem => ({
                ...problem,
                options: problem.options ? JSON.parse(problem.options) : null,
                solution: problem.solution ? JSON.parse(problem.solution) : null
              }));
              
              // 构建响应对象
              const response = {
                ...paperData,
                problems: parsedProblems
              };
              
              resolve(response);
            }
          );
        }
      );
    });
  },
  
  /**
   * 获取试卷的所有题目和正确答案
   */
  getPaperProblems(paperId) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT id, question_number, answer, points
         FROM past_paper_problems
         WHERE paper_id = ?
         ORDER BY question_number ASC`,
        [paperId],
        (err, problems) => {
          if (err) return reject(err);
          resolve(problems);
        }
      );
    });
  },
  
  /**
   * 保存用户的试卷作答记录
   */
  saveUserAttempt(userId, paperId, answers, score, totalPoints) {
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO user_paper_attempts 
         (user_id, paper_id, answers, score, total_points)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, paperId, JSON.stringify(answers), score, totalPoints],
        function(err) {
          if (err) return reject(err);
          resolve({
            attemptId: this.lastID,
            score,
            totalPoints
          });
        }
      );
    });
  },
  
  /**
   * 获取用户的试卷作答历史
   */
  getUserPaperHistory(userId, limit = 100) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT upa.*, pp.abbreviation, pp.year
         FROM user_paper_attempts upa
         JOIN past_papers pp ON upa.paper_id = pp.id
         WHERE upa.user_id = ?
         ORDER BY upa.timestamp DESC
         LIMIT ?`,
        [userId, limit],
        (err, rows) => {
          if (err) return reject(err);
          
          resolve(rows.map(row => ({
            attemptId: row.attempt_id,
            paperId: row.paper_id,
            title: row.abbreviation,
            year: row.year,
            score: row.score,
            totalPoints: row.total_points,
            timestamp: row.timestamp
          })));
        }
      );
    });
  },
  
  /**
   * 获取特定作答记录的详细信息
   */
  getUserAttemptDetail(attemptId, userId) {
    return new Promise((resolve, reject) => {
      db.get(
        `SELECT upa.*, pp.* 
         FROM user_paper_attempts upa
         JOIN past_papers pp ON upa.paper_id = pp.id
         WHERE upa.attempt_id = ? AND upa.user_id = ?`,
        [attemptId, userId],
        (err, attemptData) => {
          if (err) return reject(err);
          if (!attemptData) return resolve(null);
          
          // 获取试卷中的所有题目
          db.all(
            `SELECT * FROM past_paper_problems
             WHERE paper_id = ?
             ORDER BY question_number ASC`,
            [attemptData.paper_id],
            (err, problems) => {
              if (err) return reject(err);
              
              // 解析用户的答案
              let userAnswers = {};
              try {
                const answersArray = JSON.parse(attemptData.answers);
                answersArray.forEach(answer => {
                  userAnswers[answer.problemId] = answer.answer;
                });
              } catch (e) {
                console.error('Error parsing user answers:', e);
                userAnswers = {};
              }
              
              // 解析每个问题并添加用户答案
              const parsedProblems = problems.map(problem => ({
                ...problem,
                options: problem.options ? JSON.parse(problem.options) : null,
                solution: problem.solution ? JSON.parse(problem.solution) : null,
                userAnswer: userAnswers[problem.id] || null,
                isCorrect: userAnswers[problem.id] === problem.answer
              }));
              
              resolve({
                attemptId: attemptData.attempt_id,
                paperId: attemptData.paper_id,
                title: attemptData.abbreviation,
                year: attemptData.year,
                score: attemptData.score,
                totalPoints: attemptData.total_points,
                timestamp: attemptData.timestamp,
                problems: parsedProblems
              });
            }
          );
        }
      );
    });
  },
  
  /**
   * 获取特定竞赛和年份的所有试卷
   */
  getPapersByCompetitionAndYear(competitionId, year) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT pp.*, c.description_en, c.description_cn, c.title_en, c.title_cn
         FROM past_papers pp
         LEFT JOIN competitions c ON pp.competition_id = c.id
         WHERE pp.competition_id = ? AND pp.year = ?
         ORDER BY pp.abbreviation ASC`,
        [competitionId, year],
        (err, papers) => {
          if (err) return reject(err);
          resolve(papers);
        }
      );
    });
  }
};

module.exports = pastPaperRepository;