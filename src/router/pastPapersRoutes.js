const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

// 1. 获取所有可用年份的试卷
router.get('/papers/years', (req, res) => {
  db.all('SELECT DISTINCT year FROM past_papers ORDER BY year DESC',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows.map(row => row.year));
  });
});

// 2. 获取特定年份的所有试卷
router.get('/papers/list', (req, res) => {
  const { year, competitionId } = req.query;
  
  let query = `SELECT pp.*, 
               c.description_en, c.description_cn, c.title_en, c.title_cn 
               FROM past_papers pp
               LEFT JOIN competitions c ON pp.competition_id = c.id`;
  let params = [];
  let conditions = [];
  
  if (year) {
    conditions.push('pp.year = ?');
    params.push(year);
  }
  
  if (competitionId) {
    conditions.push('pp.competition_id = ?');
    params.push(competitionId);
  }
  
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  
  query += ' ORDER BY pp.year DESC, pp.abbreviation ASC';
  
  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// 3. 获取特定试卷的详细信息及其所有题目
router.get('/papers/detail', (req, res) => {
  const { paperId } = req.query;
  if (!paperId) {
    return res.status(400).json({ error: 'paperId parameter is required' });
  }
  
  // 先获取试卷信息，包含关联的竞赛信息
  db.get(`
    SELECT pp.*, 
           c.description_en, c.description_cn, c.title_en, c.title_cn 
    FROM past_papers pp
    LEFT JOIN competitions c ON pp.competition_id = c.id
    WHERE pp.id = ?`, 
    [paperId], 
    (err, paperData) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!paperData) {
      return res.status(404).json({ error: 'Paper not found' });
    }
    
    // 获取试卷中所有的过去试卷问题
    db.all(
      `SELECT * FROM past_paper_problems
       WHERE paper_id = ?
       ORDER BY question_number ASC`,
      [paperId],
      (err, problems) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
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
        
        res.json(response);
      }
    );
  });
});

// 4. 提交用户的历年试卷答案
router.post('/papers/submit', (req, res) => {
  const { paperId, answers } = req.body;
  
  if (!paperId || !answers || !Array.isArray(answers)) {
    return res.status(400).json({ error: 'Invalid submission data' });
  }
  
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  // 获取试卷的所有题目和正确答案
  db.all(
    `SELECT id, question_number, answer, points
     FROM past_paper_problems
     WHERE paper_id = ?
     ORDER BY question_number ASC`,
    [paperId],
    (err, problems) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (problems.length === 0) {
        return res.status(404).json({ error: 'Paper not found or has no problems' });
      }
      
      // 计算得分
      let score = 0;
      let totalPoints = 0;
      
      // 映射答案到题目ID
      const userAnswers = {};
      answers.forEach(ans => {
        userAnswers[ans.problemId] = ans.answer;
      });
      
      // 计算得分
      problems.forEach(problem => {
        totalPoints += problem.points;
        if (userAnswers[problem.id] === problem.answer) {
          score += problem.points;
        }
      });
      
      // 将做题记录保存到数据库
      db.run(
        `INSERT INTO user_paper_attempts 
         (user_id, paper_id, answers, score, total_points)
         VALUES (?, ?, ?, ?, ?)`,
        [req.user.id, paperId, JSON.stringify(answers), score, totalPoints],
        function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          res.json({
            success: true,
            attemptId: this.lastID,
            score,
            totalPoints
          });
        }
      );
    }
  );
});

// 5. 获取用户的历年试卷做题历史
router.get('/papers/history', (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  db.all(
    `SELECT upa.*, pp.abbreviation, pp.year
     FROM user_paper_attempts upa
     JOIN past_papers pp ON upa.paper_id = pp.id
     WHERE upa.user_id = ?
     ORDER BY upa.timestamp DESC
     LIMIT 100`,
    [req.user.id],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json(rows.map(row => ({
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

// 6. 获取特定做题记录的详细结果
router.get('/papers/result/:attemptId', (req, res) => {
  const { attemptId } = req.params;
  
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  
  if (!attemptId) {
    return res.status(400).json({ error: 'attemptId parameter is required' });
  }
  
  db.get(
    `SELECT upa.*, pp.* 
     FROM user_paper_attempts upa
     JOIN past_papers pp ON upa.paper_id = pp.id
     WHERE upa.attempt_id = ? AND upa.user_id = ?`,
    [attemptId, req.user.id],
    (err, attemptData) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (!attemptData) {
        return res.status(404).json({ error: 'Attempt not found or unauthorized' });
      }
      
      // 获取试卷中的所有题目
      db.all(
        `SELECT * FROM past_paper_problems
         WHERE paper_id = ?
         ORDER BY question_number ASC`,
        [attemptData.paper_id],
        (err, problems) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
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
          
          // 构建响应
          res.json({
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

// 7. 获取特定竞赛的所有试卷，按年份分组
router.get('/papers/by-competition', (req, res) => {
  const { competitionId } = req.query;
  
  if (!competitionId) {
    return res.status(400).json({ error: 'competitionId parameter is required' });
  }
  
  // 先获取竞赛信息
  db.get('SELECT * FROM competitions WHERE id = ?', [competitionId], (err, competition) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!competition) {
      return res.status(404).json({ error: 'Competition not found' });
    }
    
    // 获取该竞赛下的试卷，按年份分组
    db.all(
      `SELECT year, COUNT(*) as paper_count
       FROM past_papers
       WHERE competition_id = ?
       GROUP BY year
       ORDER BY year DESC`,
      [competitionId],
      (err, years) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
        // 获取所有试卷
        db.all(
          `SELECT pp.*, c.description_en, c.description_cn, c.title_en, c.title_cn
           FROM past_papers pp
           LEFT JOIN competitions c ON pp.competition_id = c.id
           WHERE pp.competition_id = ?
           ORDER BY pp.year DESC, pp.abbreviation ASC`,
          [competitionId],
          (err, papers) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            
            // 将试卷按年份分组
            const papersByYear = {};
            years.forEach(year => {
              papersByYear[year.year] = papers.filter(paper => paper.year === year.year);
            });
            
            // 构建响应
            res.json({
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

// 8. 获取特定竞赛和年份的所有试卷
router.get('/papers/by-competition-and-year', (req, res) => {
  const { competitionId, year } = req.query;
  
  if (!competitionId) {
    return res.status(400).json({ error: 'competitionId parameter is required' });
  }
  
  if (!year) {
    return res.status(400).json({ error: 'year parameter is required' });
  }
  
  // 先获取竞赛信息
  db.get('SELECT * FROM competitions WHERE id = ?', [competitionId], (err, competition) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!competition) {
      return res.status(404).json({ error: 'Competition not found' });
    }
    
    // 获取该竞赛和年份下的所有试卷
    db.all(
      `SELECT pp.*, c.description_en, c.description_cn, c.title_en, c.title_cn
       FROM past_papers pp
       LEFT JOIN competitions c ON pp.competition_id = c.id
       WHERE pp.competition_id = ? AND pp.year = ?
       ORDER BY pp.abbreviation ASC`,
      [competitionId, year],
      (err, papers) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
        // 构建响应
        res.json({
          competition,
          year,
          papers
        });
      }
    );
  });
});

// 9. 获取所有竞赛及其试卷计数
router.get('/competitions', (req, res) => {
  // 获取所有竞赛
  db.all(
    `SELECT c.*, 
     (SELECT COUNT(*) FROM past_papers WHERE competition_id = c.id) AS paper_count,
     (SELECT COUNT(DISTINCT year) FROM past_papers WHERE competition_id = c.id) AS year_count
     FROM competitions c
     ORDER BY c.id ASC`,
    (err, competitions) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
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
          res.json(results);
        })
        .catch(error => {
          res.status(500).json({ error: error.message });
        });
    }
  );
});

// 10. 获取单个竞赛的详细信息
router.get('/competition/:id', (req, res) => {
  const { id } = req.params;
  
  if (!id) {
    return res.status(400).json({ error: 'Competition ID is required' });
  }
  
  // 获取竞赛信息
  db.get(
    `SELECT c.*, 
     (SELECT COUNT(*) FROM past_papers WHERE competition_id = c.id) AS paper_count,
     (SELECT COUNT(DISTINCT year) FROM past_papers WHERE competition_id = c.id) AS year_count
     FROM competitions c
     WHERE c.id = ?`,
    [id],
    (err, competition) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (!competition) {
        return res.status(404).json({ error: 'Competition not found' });
      }
      
      // 获取竞赛的年份列表
      db.all(
        `SELECT DISTINCT year 
         FROM past_papers 
         WHERE competition_id = ? 
         ORDER BY year DESC`,
        [id],
        (err, years) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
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
              if (err) {
                return res.status(500).json({ error: err.message });
              }
              
              competition.yearStats = yearStats;
              
              res.json(competition);
            }
          );
        }
      );
    }
  );
});

module.exports = router;