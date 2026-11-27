// routes/movies.js —— 影片数据接口（模拟腾讯视频影片库）
const express = require('express');
const router = express.Router();
const db = require('../db');

// 影片列表（支持按分类与关键词筛选）
router.get('/', async (req, res) => {
  try {
    const { category, keyword } = req.query;
    let sql = 'SELECT id, title, category, description, rating, poster, tags FROM movies WHERE 1=1';
    const params = [];
    if (category && category !== '全部') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (keyword) {
      sql += ' AND (title LIKE ? OR description LIKE ?)';
      params.push('%' + keyword + '%', '%' + keyword + '%');
    }
    sql += ' ORDER BY rating DESC';
    const [rows] = await db.query(sql, params);
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    res.json({ code: 6001, msg: '查询影片失败：' + e.message, data: null });
  }
});

// 影片详情
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM movies WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.json({ code: 6002, msg: '影片不存在', data: null });
    res.json({ code: 0, msg: 'ok', data: rows[0] });
  } catch (e) {
    res.json({ code: 6003, msg: '查询影片失败：' + e.message, data: null });
  }
});

module.exports = router;
