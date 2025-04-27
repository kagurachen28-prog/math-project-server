/**
 * 知识点控制器 - 处理与知识点相关的所有业务逻辑
 */
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./knowledge.db');

const knowledgeController = {
  /**
   * 获取分类数量
   */
  getCategoryCount(req, res) {
    db.get('SELECT COUNT(DISTINCT category_key) as count FROM knowledge_points',
      (err, row) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ count: row.count });
    });
  },

  /**
   * 获取分类列表
   */
  getCategoryList(req, res) {
    db.all('SELECT DISTINCT category_key FROM knowledge_points ORDER BY category_key',
      (err, rows) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(rows.map(row => row.category_key));
    });
  },

  /**
   * 获取特定分类的子分类数量
   */
  getSubcategoryCount(req, res) {
    const { category } = req.query;
    if (!category) {
      return res.status(400).json({ error: 'Category parameter is required' });
    }

    db.get(
      'SELECT COUNT(DISTINCT subcategory_key) as count FROM knowledge_points WHERE category_key = ?',
      [category],
      (err, row) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ count: row.count });
      }
    );
  },

  /**
   * 获取特定分类的子分类列表
   */
  getSubcategoryList(req, res) {
    const { category } = req.query;
    if (!category) {
      return res.status(400).json({ error: 'Category parameter is required' });
    }

    db.all(
      'SELECT DISTINCT subcategory_key FROM knowledge_points WHERE category_key = ? ORDER BY subcategory_key',
      [category],
      (err, rows) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(rows.map(row => row.subcategory_key));
      }
    );
  },

  /**
   * 获取特定分类的知识点（带分页）
   */
  getKnowledgePoints(req, res) {
    const { category, from = 0, to = 100 } = req.query;
    if (!category) {
      return res.status(400).json({ error: 'Category parameter is required' });
    }

    db.all(
      `SELECT * FROM knowledge_points
       WHERE category_key = ?
       ORDER BY id ASC
       LIMIT ? OFFSET ?`,
      [category, to - from, from],
      (err, rows) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(rows);
      }
    );
  },

  /**
   * 获取特定分类的公式数量
   */
  getFormulaCount(req, res) {
    const { category } = req.query;
    if (!category) {
      return res.status(400).json({ error: 'Category parameter is required' });
    }

    db.get(
      'SELECT COUNT(*) as count FROM knowledge_points WHERE category_key = ?',
      [category],
      (err, row) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ count: row.count });
      }
    );
  },

  /**
   * 获取特定分类和子分类的知识点数量
   */
  getKnowledgePointsCount(req, res) {
    const { category, subcategory } = req.query;
    if (!category || !subcategory) {
      return res.status(400).json({ 
        error: 'Both category and subcategory parameters are required' 
      });
    }

    db.get(
      'SELECT COUNT(*) as count FROM knowledge_points WHERE category_key = ? AND subcategory_key = ?',
      [category, subcategory],
      (err, row) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ count: row.count });
      }
    );
  },

  /**
   * 获取特定分类的公式列表（带分页）
   */
  getFormulaList(req, res) {
    const { category, from = 0, to = 100 } = req.query;
    if (!category) {
      return res.status(400).json({ error: 'Category parameter is required' });
    }

    db.all(
      `SELECT * FROM knowledge_points
       WHERE category_key = ?
       ORDER BY id ASC
       LIMIT ? OFFSET ?`,
      [category, to - from, from],
      (err, rows) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(rows);
      }
    );
  },

  /**
   * 获取汇总数据，包括所有分类的数量和列表
   */
  getAggregateData(req, res) {
    // 我们将并行收集所有数据，使用 Promise.all
    const queries = [
      // 获取所有分类的数量
      new Promise((resolve, reject) => {
        db.get('SELECT COUNT(DISTINCT category_key) as count FROM knowledge_points',
          (err, row) => {
            if (err) reject(err);
            else resolve({ totalCategories: row.count });
          });
      }),
      // 获取所有分类
      new Promise((resolve, reject) => {
        db.all('SELECT DISTINCT category_key FROM knowledge_points ORDER BY category_key',
          (err, rows) => {
            if (err) reject(err);
            else resolve({ categories: rows.map(row => row.category_key) });
          });
      }),
      // 获取每个分类的数量
      new Promise((resolve, reject) => {
        db.all('SELECT category_key, COUNT(*) as count FROM knowledge_points GROUP BY category_key',
          (err, rows) => {
            if (err) reject(err);
            else {
              const categoryCounts = {};
              rows.forEach(row => {
                categoryCounts[row.category_key] = row.count;
              });
              resolve({ categoryCounts });
            }
          });
      }),
    ];

    Promise.all(queries)
      .then(results => {
        // 将所有结果合并为单个响应对象
        const aggregatedData = Object.assign({}, ...results);
        res.json(aggregatedData);
      })
      .catch(err => {
        console.error('Error in aggregate query:', err);
        res.status(500).json({ error: err.message });
      });
  }
};

module.exports = knowledgeController;