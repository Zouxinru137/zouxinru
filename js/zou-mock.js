/**
 * 文件名：zou-mock.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-12-11
 * 说明：静态托管降级路由 —— GitHub Pages 等无后端环境下，zouFetch 检测到接口
 *       不可达时自动切换到本模块，按统一 {code,message,data} 格式返回本地数据
 *       （数据来自 zou-data.js 接口快照），保证在线演示可浏览、可登录、可交互
 */
'use strict';

(function () {
  /* ---------- 会话内可变状态（深拷贝快照，增删改查只在内存中生效） ---------- */
  let zouState = null;

  function zouInitState() {
    if (zouState || !window.ZOU_DB) return;
    const db = window.ZOU_DB;
    zouState = {
      videos: db.adminVideo.list.map(v => Object.assign({}, v, { cname: (db.videos.find(x => x.id === v.id) || {}).cname || '' })),
      categories: db.categories.map(c => Object.assign({}, c)),
      users: db.adminUser.list.map(u => Object.assign({}, u)),   // 用户资料（含 created_at，不含密码）
      comments: {},   // vid -> [{id, content, created_at, nickname, avatar}]
      plays: {},      // id -> 播放量
      seq: 1000,
      creds: {}       // username -> password（登录凭据单独维护）
    };
    db.demoAccounts.forEach(u => { zouState.creds[u.username] = u.password; });
    db.videos.forEach(v => { zouState.plays[v.id] = v.plays; });
    Object.keys(db.details).forEach(vid => {
      zouState.comments[vid] = (db.details[vid].comments || []).map(c => Object.assign({}, c));
    });
    // 注册时密码留空的本地新用户
    try { zouState.extra = JSON.parse(localStorage.getItem('zou_mock_users') || '[]'); }
    catch (e) { zouState.extra = []; }
    zouState.extra.forEach(u => { zouState.creds[u.username] = u.password; });
  }

  /* ---------- 工具 ---------- */
  const zouOk = (data, message = 'ok') => ({ code: 0, message, data });
  const zouFail = (code, message) => ({ code, message, data: null });
  const zouNow = () => {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };
  function zouPage(list, q) {
    const page = Math.max(1, parseInt(q.get('page') || '1', 10));
    const size = Math.max(1, parseInt(q.get('size') || '8', 10));
    return zouOk({ total: list.length, page, size, list: list.slice((page - 1) * size, page * size) });
  }
  function zouAllUsers() {
    zouInitState();
    return zouState.users.concat(zouState.extra);
  }

  /* ---------- 路由表 ---------- */
  window.zouMock = async function (url, options = {}) {
    if (!window.ZOU_DB) return zouFail(500, '静态演示数据加载失败');
    zouInitState();
    const u = new URL(url, location.origin);
    const p = u.pathname.replace(/^.*\/api\/zou\//, '');
    const q = u.searchParams;
    const method = (options.method || 'GET').toUpperCase();
    let body = {};
    try { body = options.body ? JSON.parse(options.body) : {}; } catch (e) { body = {}; }
    const me = zouLoginUser();

    /* ----- 用户 ----- */
    if (p === 'user/login' && method === 'POST') {
      const hit = zouAllUsers().find(x => x.username === body.username);
      if (!hit || zouState.creds[body.username] !== body.password) return zouFail(1, '用户名或密码错误');
      const token = 'mock-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      return zouOk({ token, id: hit.id, username: hit.username, nickname: hit.nickname, avatar: hit.avatar, role: hit.role }, '登录成功');
    }
    if (p === 'user/register' && method === 'POST') {
      if (zouAllUsers().some(x => x.username === body.username)) return zouFail(1, '用户名已存在');
      zouState.creds[body.username] = body.password;
      const nu = { id: ++zouState.seq, username: body.username, nickname: body.nickname || body.username, avatar: 'images/avatar.png', role: 'user', password: body.password, created_at: zouNow() };
      zouState.extra.push(nu);
      localStorage.setItem('zou_mock_users', JSON.stringify(zouState.extra));
      return zouOk({ id: nu.id }, '注册成功');
    }
    if (p === 'user/logout') return zouOk(null, '已退出');
    if (p === 'user/info') {
      if (!me) return zouFail(401, '未登录');
      const hit = zouAllUsers().find(x => x.id === me.id) || me;
      return zouOk({ id: hit.id, username: hit.username, nickname: hit.nickname, avatar: hit.avatar, role: hit.role || 'user' });
    }

    /* ----- 前台内容 ----- */
    if (p === 'category/list') return zouOk(zouState.categories.map(c => Object.assign({}, c)));
    if (p === 'video/list') {
      let list = zouState.videos.slice();
      const cid = q.get('cid');
      if (cid && cid !== 'all') list = list.filter(v => String(v.cid) === cid);
      list.sort((a, b) => b.plays - a.plays);
      return zouPage(list, q);
    }
    if (p === 'video/rank') {
      const list = zouState.videos.slice().sort((a, b) => b.plays - a.plays)
        .map(v => ({ id: v.id, title: v.title, cover: v.cover, score: v.score, plays: v.plays, tags: v.tags, cname: v.cname }));
      return zouOk(list.slice(0, 10));
    }
    if (p === 'video/search') {
      const kw = (q.get('kw') || '').trim();
      const hit = zouState.videos.filter(v => (v.title + v.tags + v.actors + v.cname).includes(kw));
      return zouPage(hit, q);
    }
    if (p === 'video/detail') {
      const d = window.ZOU_DB.details[q.get('id')];
      if (!d) return zouFail(404, '影片不存在');
      const copy = JSON.parse(JSON.stringify(d));
      copy.plays = zouState.plays[copy.id];
      copy.comments = zouState.comments[copy.id] || [];
      return zouOk(copy);
    }
    if (p === 'comment/list') return zouOk((zouState.comments[q.get('vid')] || []).slice());
    if (p === 'comment/add' && method === 'POST') {
      const list = zouState.comments[body.vid] || (zouState.comments[body.vid] = []);
      list.unshift({ id: ++zouState.seq, content: body.content, created_at: zouNow(), nickname: me ? me.nickname : '游客', avatar: me ? me.avatar : 'images/avatar.png' });
      return zouOk({ id: zouState.seq }, '评论成功');
    }

    /* ----- AI（无密钥环境一律本地降级，source=local） ----- */
    if (p === 'ai/summary') {
      const d = window.ZOU_DB.details[String(body.vid)];
      const text = d ? `看点速览：《${d.title}》${d.summary.slice(0, 60)}……${d.actors}领衔主演，评分 ${d.score}，全集 ${d.episodes}，跌宕剧情值得一看。（当前为静态演示，由本地模板生成）` : 'AI 暂时开小差了，稍后再试';
      return zouOk({ text, source: 'local' }, '本地生成');
    }
    if (p === 'ai/chat') {
      const msg = (body.message || '').trim();
      const zouBase = t => t.split(/（|第二季|第一季|动画版|电视剧版|电影版|纪录片/)[0];
      const hit = zouState.videos.find(v => msg.includes(v.title) || (zouBase(v.title) && msg.includes(zouBase(v.title))));
      const text = hit
        ? `为你找到《${hit.title}》：${hit.cname} · ${hit.score}分 · ${hit.episodes}，主演 ${hit.actors}，播放量 ${zouFmtPlays(hit.plays)}。可在搜索页观看详情~（静态演示：本地知识库检索）`
        : `你好呀~ 我是在线观影助手。当前为静态演示模式，可以问我站内影片，比如"庆余年好看吗"、"有什么科幻片推荐"。`;
      return zouOk({ text, source: 'local' }, '本地生成');
    }

    /* ----- 后台管理（要求管理员登录态） ----- */
    if (p.startsWith('admin/')) {
      if (!me || me.role !== 'admin') return zouFail(401, '未登录或无权限');
      if (p === 'admin/stat/overview') {
        const s = window.ZOU_DB.stats;
        const counts = { video: zouState.videos.length, user: zouAllUsers().length, comment: Object.values(zouState.comments).reduce((n, l) => n + l.length, 0), totalPlays: s.counts.totalPlays };
        return zouOk({ counts, byCategory: s.byCategory, daily: s.daily });
      }
      const m = p.match(/^admin\/(video|category|user)(?:\/(add|list))?\/?(\d+)?$/);
      if (!m) return zouFail(404, '接口不存在');
      const type = m[1], isAdd = m[2] === 'add', id = m[3] ? Number(m[3]) : null;
      const kw = (q.get('kw') || '').trim();
      const table = type === 'video' ? zouState.videos : type === 'category' ? zouState.categories : zouState.users.concat(zouState.extra);
      const match = row => !kw || ['title', 'name', 'username', 'nickname', 'tags', 'actors'].some(k => row[k] && String(row[k]).includes(kw));
      const pick = row => {
        const c = Object.assign({}, row);
        delete c.password;
        if (type === 'video') c.cname = (zouState.categories.find(x => x.id === c.cid) || {}).name || '';
        return c;
      };
      if (isAdd && method === 'POST') {
        const nu = Object.assign({ id: ++zouState.seq, created_at: zouNow() }, body);
        if (type === 'user') {
          nu.avatar = nu.avatar || 'images/avatar.png'; nu.role = nu.role || 'user';
          if (nu.username) zouState.creds[nu.username] = nu.password || '123456';
          zouState.extra.push(nu);
          localStorage.setItem('zou_mock_users', JSON.stringify(zouState.extra));
        } else table.push(nu);
        return zouOk({ id: nu.id }, '新增成功');
      }
      if (id && method === 'PUT') {
        const row = table.find(x => x.id === id);
        if (!row) return zouFail(404, '记录不存在');
        Object.keys(body).forEach(k => { if (k !== 'password') row[k] = body[k]; });
        if (type === 'user' && row.username && body.password) zouState.creds[row.username] = body.password;
        return zouOk({ id }, '修改成功');
      }
      if (id && method === 'DELETE') {
        if (type === 'user') {
          const i = zouState.extra.findIndex(x => x.id === id);
          if (i > -1) { zouState.extra.splice(i, 1); localStorage.setItem('zou_mock_users', JSON.stringify(zouState.extra)); }
        } else {
          const i = table.findIndex(x => x.id === id);
          if (i > -1) table.splice(i, 1);
        }
        return zouOk(null, '删除成功');
      }
      if (method === 'GET') return zouPage(table.filter(match).map(pick), q);
    }
    return zouFail(404, '接口不存在（静态演示模式）');
  };

  /* 通知 zou-common.js：降级路由已就绪 */
  if (window.__zouMockResolve) window.__zouMockResolve();
})();
