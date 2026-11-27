// server.js —— 仿腾讯视频 AI 视频平台 后端入口
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8217;

// 跨域：允许所有来源
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// 请求日志：打印请求方法、路径与请求体，便于取证与调试
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`[请求] ${new Date().toLocaleString()} ${req.method} ${req.path}`, req.body || {});
  }
  next();
});

// 后端 API 路由（均以 /api/ 为前缀）
app.use('/api/ai', require('./routes/ai'));
app.use('/api/movies', require('./routes/movies'));

// 统一 404
app.use('/api', (req, res) => {
  res.json({ code: 4040, msg: '接口不存在：' + req.path, data: null });
});

// 托管前端静态资源
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// 统一错误处理
app.use((err, req, res, next) => {
  console.error('[错误]', err.message);
  res.json({ code: 5000, msg: '服务器内部错误：' + err.message, data: null });
});

app.listen(PORT, () => {
  console.log(`仿腾讯视频 AI 视频平台后端已启动：http://localhost:${PORT}`);
  console.log(`前端首页：http://localhost:${PORT}/index.html`);
});
