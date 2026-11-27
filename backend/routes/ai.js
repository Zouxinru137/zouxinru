// routes/ai.js —— AI 核心路由：观影助手多轮对话（含历史压缩）+ 影评情感分析（结构化 JSON）
const express = require('express');
const router = express.Router();
const db = require('../db');

// ==================== 通用：调用大模型（后端代理，密钥不出服务端） ====================
async function callLLM(messages, options = {}) {
  const body = {
    model: process.env.LLM_MODEL,
    messages,
    stream: false,
    temperature: options.temperature ?? 0.7
  };
  const resp = await fetch(process.env.LLM_BASE_URL + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.LLM_API_KEY
    },
    body: JSON.stringify(body)
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`大模型接口返回 ${resp.status}：${text.slice(0, 300)}`);
  }
  const data = await resp.json();
  console.log('[LLM响应] ', data.choices[0].message.content); // 控制台留证
  return data.choices[0].message.content;
}

// 系统提示词：AI 观影助手
const CHAT_SYSTEM_PROMPT = `你是腾讯视频平台的 AI 观影助手"小鹅"，一名热情专业的影视推荐顾问。
【角色】熟悉中外影视剧、电影、综艺、动漫，了解各类型影片的剧情、演员、评分与看点。
【任务】根据用户的喜好描述、心情或提问，推荐合适的影片并简要说明推荐理由；回答影视相关知识问题。
【约束】
1. 用中文回答，语气亲切自然，可适当使用表情符号；
2. 推荐影片时给出"片名 + 类型 + 一句话推荐理由"，每次最多推荐 3 部；
3. 不确定的信息如实告知，不编造上映时间、评分等具体数据；
4. 回答控制在 300 字以内，重点突出。`;

// 系统提示词：影评情感分析（结构化 JSON 输出）
const REVIEW_SYSTEM_PROMPT = `你是影视平台影评分析引擎，负责将用户提交的影视评论分析为结构化 JSON。
【任务】对输入的中文影视评论进行情感分类与要素抽取，严格输出如下 JSON（不要输出任何其他文字或 markdown 代码块标记）：
{
  "sentiment": "positive | neutral | negative 三选一",
  "confidence": 0~1 之间的小数，表示判断置信度,
  "aspects": ["涉及的评论维度，如：剧情、演技、画面、音效、节奏、演员、特效等，无则为空数组"],
  "entities": [{"name": "出现的影片/演员/品牌名称", "type": "movie | person | brand"}],
  "summary": "一句话摘要，20字以内",
  "need_review": true 或 false，confidence 低于 0.6 时为 true
}
【示例】
评论：这部剧剧情紧凑，主角演技炸裂，就是广告有点多。
输出：{"sentiment":"positive","confidence":0.9,"aspects":["剧情","演技","广告"],"entities":[],"summary":"剧情演技出色，广告略多","need_review":false}
评论：看完只想退款，浪费我两个小时。
输出：{"sentiment":"negative","confidence":0.95,"aspects":["剧情"],"entities":[],"summary":"观影体验极差","need_review":false}`;

// 校验影评分析 JSON 结构与字段类型
function validateReview(obj) {
  if (typeof obj !== 'object' || obj === null) return '结果不是对象';
  const s = obj.sentiment;
  if (s !== 'positive' && s !== 'neutral' && s !== 'negative') return 'sentiment 取值非法';
  if (typeof obj.confidence !== 'number' || obj.confidence < 0 || obj.confidence > 1) return 'confidence 非法';
  if (!Array.isArray(obj.aspects) || obj.aspects.some(a => typeof a !== 'string')) return 'aspects 非法';
  if (!Array.isArray(obj.entities)) return 'entities 非法';
  for (const e of obj.entities) {
    if (typeof e.name !== 'string' || !['movie', 'person', 'brand'].includes(e.type)) return 'entities 元素非法';
  }
  if (typeof obj.summary !== 'string') return 'summary 非法';
  if (typeof obj.need_review !== 'boolean') return 'need_review 非法';
  if (obj.need_review !== (obj.confidence < 0.6)) obj.need_review = obj.confidence < 0.6;
  return null;
}

// ==================== AI 观影助手：发送消息（多轮上下文 + 历史压缩） ====================
// 上下文预算：超过该字符数时，把较早的消息压缩为摘要
const CONTEXT_BUDGET = 3000;
const KEEP_RECENT = 8; // 压缩时保留最近 8 条原文

router.post('/chat', async (req, res) => {
  try {
    const { sessionId, message } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.json({ code: 1001, msg: '消息内容不能为空', data: null });
    }
    const content = String(message).trim();
    if (content.length > 2000) {
      return res.json({ code: 1002, msg: '消息过长，请控制在 2000 字以内', data: null });
    }

    // 1. 会话处理：不存在则自动创建
    let sid = sessionId;
    if (!sid) {
      const [r] = await db.query(
        'INSERT INTO sessions(title, summary) VALUES(?, ?)',
        [content.slice(0, 15), '']
      );
      sid = r.insertId;
    } else {
      const [rows] = await db.query('SELECT id FROM sessions WHERE id = ?', [sid]);
      if (rows.length === 0) return res.json({ code: 1003, msg: '会话不存在', data: null });
    }

    // 2. 用户消息落库
    await db.query('INSERT INTO messages(session_id, role, content) VALUES(?, ?, ?)', [sid, 'user', content]);

    // 3. 上下文管理：读取历史 + 摘要，超预算时压缩早期历史
    const [sessRows] = await db.query('SELECT summary FROM sessions WHERE id = ?', [sid]);
    let summary = sessRows[0].summary || '';
    const [histRows] = await db.query(
      'SELECT role, content FROM messages WHERE session_id = ? ORDER BY id ASC', [sid]
    );
    const history = histRows.slice(0, -1); // 不含刚插入的这条
    const totalChars = history.reduce((n, m) => n + m.content.length, 0) + summary.length;

    if (totalChars > CONTEXT_BUDGET && history.length > KEEP_RECENT) {
      const old = history.slice(0, history.length - KEEP_RECENT);
      const recent = history.slice(history.length - KEEP_RECENT);
      const oldText = old.map(m => (m.role === 'user' ? '用户：' : '助手：') + m.content).join('\n');
      const sumPrompt = [
        { role: 'system', content: '你是对话摘要引擎，请把给定的多轮对话压缩成一段 150 字以内的中文摘要，保留用户偏好、已推荐影片等关键信息，只输出摘要本身。' },
        { role: 'user', content: (summary ? '已有摘要：' + summary + '\n' : '') + '新增对话：\n' + oldText }
      ];
      summary = await callLLM(sumPrompt, { temperature: 0.3 });
      // 摘要写回会话表，被压缩的消息从原文表删除
      await db.query('UPDATE sessions SET summary = ? WHERE id = ?', [summary, sid]);
      const keepIds = [];
      const [idRows] = await db.query('SELECT id FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT ?', [sid, KEEP_RECENT + 1]);
      keepIds.push(...idRows.map(r => r.id));
      await db.query('DELETE FROM messages WHERE session_id = ? AND id NOT IN (?)', [sid, keepIds]);
      console.log(`[上下文压缩] 历史超过 ${CONTEXT_BUDGET} 字符，已将早期对话压缩为摘要`);
    }

    // 4. 组装 messages：system + 摘要 + 最近历史 + 当前输入
    const llmMessages = [{ role: 'system', content: CHAT_SYSTEM_PROMPT }];
    if (summary) {
      llmMessages.push({ role: 'system', content: '以下是更早对话的摘要：' + summary });
    }
    const [curRows] = await db.query('SELECT role, content FROM messages WHERE session_id = ? ORDER BY id ASC', [sid]);
    for (const m of curRows) llmMessages.push({ role: m.role, content: m.content });
    console.log('[LLM请求] 发送给大模型的 messages：', JSON.stringify(llmMessages, null, 2)); // 控制台留证

    // 5. 调用大模型并落库
    const reply = await callLLM(llmMessages);
    await db.query('INSERT INTO messages(session_id, role, content) VALUES(?, ?, ?)', [sid, 'assistant', reply]);

    res.json({ code: 0, msg: 'ok', data: { sessionId: sid, reply } });
  } catch (e) {
    console.error('[AI对话失败]', e.message);
    res.json({ code: 5001, msg: '大模型调用失败：' + e.message, data: null });
  }
});

// ==================== 会话管理 ====================
// 会话列表
router.get('/sessions', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, title, summary, created_at FROM sessions ORDER BY id DESC LIMIT 50'
    );
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    res.json({ code: 5002, msg: '查询会话失败：' + e.message, data: null });
  }
});

// 会话历史消息（回放）
router.get('/sessions/:id/messages', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, role, content, created_at FROM messages WHERE session_id = ? ORDER BY id ASC',
      [req.params.id]
    );
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    res.json({ code: 5003, msg: '查询历史失败：' + e.message, data: null });
  }
});

// 重命名会话
router.put('/sessions/:id', async (req, res) => {
  try {
    const { title } = req.body || {};
    if (!title || !String(title).trim()) return res.json({ code: 1004, msg: '标题不能为空', data: null });
    await db.query('UPDATE sessions SET title = ? WHERE id = ?', [String(title).trim().slice(0, 30), req.params.id]);
    res.json({ code: 0, msg: 'ok', data: null });
  } catch (e) {
    res.json({ code: 5004, msg: '重命名失败：' + e.message, data: null });
  }
});

// 删除会话（连带消息）
router.delete('/sessions/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM messages WHERE session_id = ?', [req.params.id]);
    await db.query('DELETE FROM sessions WHERE id = ?', [req.params.id]);
    res.json({ code: 0, msg: 'ok', data: null });
  } catch (e) {
    res.json({ code: 5005, msg: '删除失败：' + e.message, data: null });
  }
});

// ==================== 影评情感分析（Harness Engineering：结构化 JSON） ====================
router.post('/review', async (req, res) => {
  try {
    const { comment } = req.body || {};
    if (!comment || !String(comment).trim()) {
      return res.json({ code: 2001, msg: '评论内容不能为空', data: null });
    }
    const text = String(comment).trim();
    if (text.length > 1000) {
      return res.json({ code: 2002, msg: '评论过长，请控制在 1000 字以内', data: null });
    }

    // 失败自动重试，最多 3 次
    let result = null, lastErr = '';
    for (let i = 1; i <= 3; i++) {
      const llmMessages = [
        { role: 'system', content: REVIEW_SYSTEM_PROMPT },
        { role: 'user', content: '评论：' + text }
      ];
      console.log(`[影评分析 第${i}次尝试] 发送给大模型的提示词：`, JSON.stringify(llmMessages));
      const raw = await callLLM(llmMessages, { temperature: 0.2 });
      // 解析 JSON（容忍模型输出包裹 ```json 的 markdown）
      const cleaned = raw.replace(/```json|```/g, '').trim();
      const first = cleaned.indexOf('{'), last = cleaned.lastIndexOf('}');
      if (first === -1 || last === -1) { lastErr = '输出中未找到 JSON'; continue; }
      let obj;
      try { obj = JSON.parse(cleaned.slice(first, last + 1)); }
      catch (e) { lastErr = 'JSON 解析失败：' + e.message; continue; }
      const err = validateReview(obj);
      if (err) { lastErr = '字段校验失败：' + err; continue; }
      result = obj;
      break;
    }

    if (!result) {
      // 兜底结果
      result = {
        sentiment: 'neutral', confidence: 0, aspects: [], entities: [],
        summary: '分析失败，已返回兜底结果', need_review: true
      };
      await db.query(
        'INSERT INTO reviews(comment, sentiment, confidence, aspects, entities, summary, need_review, success) VALUES(?,?,?,?,?,?,?,0)',
        [text, result.sentiment, result.confidence, JSON.stringify(result.aspects), JSON.stringify(result.entities), result.summary, 1]
      );
      return res.json({ code: 2003, msg: '模型输出连续 3 次校验失败（' + lastErr + '），已返回兜底结果', data: result });
    }

    await db.query(
      'INSERT INTO reviews(comment, sentiment, confidence, aspects, entities, summary, need_review, success) VALUES(?,?,?,?,?,?,?,1)',
      [text, result.sentiment, result.confidence, JSON.stringify(result.aspects), JSON.stringify(result.entities), result.summary, result.need_review ? 1 : 0]
    );
    res.json({ code: 0, msg: 'ok', data: result });
  } catch (e) {
    console.error('[影评分析失败]', e.message);
    res.json({ code: 5006, msg: '大模型调用失败：' + e.message, data: null });
  }
});

// 影评分析历史
router.get('/reviews', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM reviews ORDER BY id DESC LIMIT 20');
    res.json({ code: 0, msg: 'ok', data: rows });
  } catch (e) {
    res.json({ code: 5007, msg: '查询失败：' + e.message, data: null });
  }
});

module.exports = router;
