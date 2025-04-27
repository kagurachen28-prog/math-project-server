/**
 * 竞赛数据仓库 - 处理所有与竞赛相关的数据库操作
 */
const db = require('../../config/database');

const competitionRepository = {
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
  },
  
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
  },
  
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
};

module.exports = competitionRepository;