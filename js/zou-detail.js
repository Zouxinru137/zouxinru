/**
 * 文件名：zou-detail.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-11-27（2026-12-02 按 2026 版腾讯视频 App 详情页重构）
 * 说明：详情页脚本 —— location.search 解析 URL 传参 id（逻辑不变），调用详情接口渲染；
 *       新增：流量提示条（localStorage 记忆）、标题/简介/meta 折叠、
 *       演员 tab 过滤 + 横滑头像卡（tools/gen_actors.py 生成图循环取用）、剧照横滑；
 *       保留：AI 简介与 AI 客服（LLM 接口调用）、评论列表与发表评论（登录鉴权）、
 *       收藏（localStorage 本地存储效果）
 */
'use strict';

/* 解析 URL 传参：detail.html?id=3（不得改动） */
const qs = new URLSearchParams(location.search);
const vid = parseInt(qs.get('id')) || 1;

/* 角色名演示池（数据库无角色字段，按影片 id + 人名次序确定性取值） */
const zouRoles = ['林逸', '苏晚晴', '陈默', '许瑶', '周正扬', '江成', '白露', '秦朗', '叶凡', '莫愁', '顾嘉言', '夏初'];
let zouCurVideo = null;   // 当前影片数据（演员 tab 过滤用）

/* ---------- 详情渲染 ---------- */
async function zouRenderDetail() {
  const res = await zouFetch(`/api/zou/video/detail?id=${vid}`);
  if (res.code !== 0) { zouToast(res.message); return; }
  const v = res.data;
  zouCurVideo = v;
  document.title = `${v.title} - zou视频`;
  document.getElementById('zouPoster').src = v.cover;
  document.getElementById('zouTitle').textContent = v.title;
  document.getElementById('zouSummary').textContent = '简介：' + (v.summary || '暂无简介');

  zouRenderMeta(v);
  zouRenderActors('all');
  zouRenderStills(v);
  zouBindDetailFolds();
  zouBindFlowTip(v);

  // 相关推荐
  document.getElementById('zouRelated').innerHTML = v.related.map(r => `
    <a class="zou-card" href="detail.html?id=${r.id}">
      <div class="zou-card__cover">
        <img src="${r.cover}" alt="${r.title}" loading="lazy">
        <span class="zou-card__score">${r.score.toFixed(1)}</span>
      </div>
      <div class="zou-card__info"><div class="zou-card__title">${r.title}</div></div>
    </a>`).join('');
  // 收藏按钮状态（localStorage 本地存储效果）
  zouRenderFavBtn(v);
  // 播放按钮：点击弹出提示（演示项目，无真实片源）
  document.getElementById('zouPlayBtn').addEventListener('click', () => zouToast('演示项目：开始播放《' + v.title + '》'));
  document.getElementById('zouPlayBtn2').addEventListener('click', () => zouToast('演示项目：开始播放《' + v.title + '》'));
  // 观看历史写入 localStorage（本地存储效果）
  zouSaveHistory(v);
}

/* ---------- 两列 meta 网格（评分/热度橙色高亮；集数行带收起▲） ---------- */
function zouRenderMeta(v) {
  const epsN = parseInt(v.episodes, 10);
  const firstPlay = (v.created_at || '').slice(0, 10) || String(v.year || '');
  document.getElementById('zouMetaGrid').innerHTML = `
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">中文名 </span><span class="zou-dmeta__value">${v.title}</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">外文名 </span><span class="zou-dmeta__value">ZOU ${v.id} · ${v.cname || 'Video'}</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">评分 </span><span class="zou-score">${v.score.toFixed(1)}分</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">热度 </span><span class="zou-dmeta__value">${zouFmtPlays(v.plays)}</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">年代 </span><span class="zou-dmeta__value">${v.year}</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">首播时间 </span><span class="zou-dmeta__value">${firstPlay}</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">类型 </span><span class="zou-dmeta__value">${v.tags.split(',').join(' ')}</span></div>
    <div class="zou-dmeta__row"><span class="zou-dmeta__label">集数 </span><span class="zou-dmeta__value">${epsN ? '全' + epsN + '集' : v.episodes}</span>
      <span class="zou-dmeta__fold" id="zouMetaFold">收起 ▲</span></div>`;
  document.getElementById('zouMetaFold').addEventListener('click', () => {
    const grid = document.getElementById('zouMetaGrid');
    const closed = grid.classList.toggle('zou-closed');
    document.getElementById('zouMetaFold').textContent = closed ? '展开 ▼' : '收起 ▲';
  });
}

/* ---------- 演员卡 + tab 过滤（全部=主演+导演；编剧无字段显示占位） ---------- */
function zouActorCard(name, role, i) {
  const pic = `images/actor${(i % 8) + 1}.jpg`;
  return `
  <div class="zou-dactor">
    <img class="zou-dactor__pic" src="${pic}" alt="${name}" loading="lazy">
    <div class="zou-dactor__name">${name}</div>
    <div class="zou-dactor__role">${role}</div>
  </div>`;
}

function zouRenderActors(tab) {
  const v = zouCurVideo;
  if (!v) return;
  const row = document.getElementById('zouActorRow');
  const actors = (v.actors || '').split(',').filter(Boolean);
  const directors = (v.director || '').split(',').filter(Boolean);
  if (tab === 'all') {
    row.innerHTML =
      actors.map((n, i) => zouActorCard(n, `饰 ${zouRoles[(vid + i) % zouRoles.length]}`, i)).join('') +
      directors.map((n, i) => zouActorCard(n, '导演', actors.length + i)).join('');
  } else if (tab === 'actor') {
    row.innerHTML = actors.map((n, i) => zouActorCard(n, `饰 ${zouRoles[(vid + i) % zouRoles.length]}`, i)).join('');
  } else if (tab === 'director') {
    row.innerHTML = directors.map((n, i) => zouActorCard(n, '导演', i)).join('');
  } else {
    row.innerHTML = `<div class="zou-empty" style="padding:1.25rem 0; font-size:0.75rem">编剧信息暂未公布</div>`;
  }
  if (!row.children.length) row.innerHTML = '<div class="zou-empty" style="padding:1.25rem 0; font-size:0.75rem">暂无相关信息</div>';
}

function zouBindActorTabs() {
  document.querySelectorAll('.zou-dtab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.zou-dtab').forEach(x => x.classList.remove('zou-dtab--active'));
    t.classList.add('zou-dtab--active');
    zouRenderActors(t.dataset.at);
  }));
}

/* ---------- 海报剧照：复用本地 banner/cover 图横滑 ---------- */
function zouRenderStills(v) {
  const pics = ['images/banner1.jpg', 'images/banner2.jpg', v.cover, 'images/banner3.jpg'].filter(Boolean);
  document.getElementById('zouStillsCount').textContent = pics.length;
  document.getElementById('zouStillsRow').innerHTML = pics.map(p =>
    `<img class="zou-dstill" src="${p}" alt="剧照" loading="lazy">`).join('');
}

/* ---------- 标题行 ∨ 折叠：收起/展开简介段落 ---------- */
function zouBindDetailFolds() {
  zouBindActorTabs();
  const fold = document.getElementById('zouDcardFold');
  const summary = document.getElementById('zouSummary');
  fold.addEventListener('click', () => {
    const closed = summary.classList.toggle('zou-closed');
    fold.classList.toggle('zou-closed', !closed);   // 收起时箭头转回向下
    summary.style.maxHeight = closed ? '0' : '20rem';
  });
  summary.style.maxHeight = '20rem';
}

/* ---------- 流量提示条：按集数伪造流量值；"不再提示"收起 + localStorage ---------- */
function zouBindFlowTip(v) {
  const tip = document.getElementById('zouFlowTip');
  if (localStorage.getItem('zou_flow_tip_closed')) { tip.style.display = 'none'; return; }
  const epsN = parseInt(v.episodes, 10) || 10;
  document.getElementById('zouFlowNum').textContent = Math.round(epsN * 3.7 + 15);
  document.getElementById('zouFlowClose').addEventListener('click', () => {
    tip.style.display = 'none';
    localStorage.setItem('zou_flow_tip_closed', '1');
    zouToast('已关闭流量提示');
  });
}

/* ---------- 收藏（localStorage） ---------- */
function zouRenderFavBtn(v) {
  const favs = JSON.parse(localStorage.getItem('zou_favs') || '[]');
  const btn = document.getElementById('zouFavBtn');
  const fav = favs.find(x => x.id === v.id);
  btn.innerHTML = fav
    ? '<span class="zou-icon zou-icon-heart"></span> 已收藏'
    : '<span class="zou-icon zou-icon-heart"></span> 收藏';
  btn.style.background = fav ? '#fff' : '';
  btn.style.color = fav ? 'var(--zou-accent)' : '';
  btn.onclick = () => {
    const user = zouLoginUser();
    if (!user) { zouToast('请先登录'); return setTimeout(() => location.href = 'login.html', 600); }
    const arr = JSON.parse(localStorage.getItem('zou_favs') || '[]');
    const idx = arr.findIndex(x => x.id === v.id);
    if (idx >= 0) { arr.splice(idx, 1); zouToast('已取消收藏'); }
    else { arr.unshift({ id: v.id, title: v.title, cover: v.cover, score: v.score }); zouToast('收藏成功'); }
    localStorage.setItem('zou_favs', JSON.stringify(arr));
    zouRenderFavBtn(v);
  };
}

/* ---------- 观看历史 / 收藏（localStorage 本地存储效果） ---------- */
function zouSaveHistory(v) {
  const his = JSON.parse(localStorage.getItem('zou_history') || '[]')
    .filter(x => x.id !== v.id);
  his.unshift({ id: v.id, title: v.title, cover: v.cover, score: v.score, episodes: v.episodes, time: Date.now() });
  localStorage.setItem('zou_history', JSON.stringify(his.slice(0, 20)));
}

/* ---------- AI 剧情简介（调用 /api/zou/ai/summary，大模型能力） ---------- */
async function zouRenderAi() {
  const box = document.getElementById('zouAiText');
  const res = await zouFetch('/api/zou/ai/summary', {
    method: 'POST',
    body: JSON.stringify({ vid })
  });
  if (res.code !== 0) { box.textContent = 'AI 暂时开小差了，稍后再试'; return; }
  box.classList.remove('zou-ai-box__text--loading');
  box.textContent = res.data.text;
  document.getElementById('zouAiSource').textContent =
    res.data.source === 'llm' ? '大模型生成' : '本地降级生成';
}

/* ---------- 评论 ---------- */
async function zouRenderComments() {
  const res = await zouFetch(`/api/zou/comment/list?vid=${vid}`);
  if (res.code !== 0) return;
  const list = res.data;
  document.getElementById('zouCmtCount').textContent = list.length;
  const box = document.getElementById('zouCommentList');
  box.innerHTML = list.length ? list.map(c => `
    <div class="zou-comment">
      <img class="zou-comment__avatar" src="${c.avatar}" alt="${c.nickname}">
      <div>
        <div class="zou-comment__name">${c.nickname}</div>
        <div class="zou-comment__content">${c.content}</div>
        <div class="zou-comment__time">${c.created_at}</div>
      </div>
    </div>`).join('') : '<div class="zou-empty" style="padding:1rem 0">还没有评论，快来抢沙发~</div>';
}

document.getElementById('zouCmtSend').addEventListener('click', async () => {
  const input = document.getElementById('zouCmtInput');
  const content = input.value.trim();
  if (!content) return zouToast('请输入评论内容');
  if (!zouLoginUser()) { zouToast('请先登录'); return setTimeout(() => location.href = 'login.html', 600); }
  const res = await zouFetch('/api/zou/comment/add', {
    method: 'POST',
    body: JSON.stringify({ vid, content })
  });
  if (res.code !== 0) return zouToast(res.message);
  input.value = '';
  zouToast('评论成功');
  zouRenderComments();
});

/* ---------- AI 客服对话框（调用 /api/zou/ai/chat） ---------- */
const chatMask = document.getElementById('zouChatMask');
const chatBody = document.getElementById('zouChatBody');
document.getElementById('zouAiFab').addEventListener('click', () => chatMask.classList.add('zou-show'));
document.getElementById('zouChatClose').addEventListener('click', () => chatMask.classList.remove('zou-show'));
chatMask.addEventListener('click', e => { if (e.target === chatMask) chatMask.classList.remove('zou-show'); });

async function zouSendChat() {
  const input = document.getElementById('zouChatInput');
  const msg = input.value.trim();
  if (!msg) return;
  chatBody.insertAdjacentHTML('beforeend', `<div class="zou-chat__msg zou-chat__msg--me">${msg}</div>`);
  input.value = '';
  chatBody.scrollTop = chatBody.scrollHeight;
  const res = await zouFetch('/api/zou/ai/chat', { method: 'POST', body: JSON.stringify({ message: msg }) });
  const reply = res.code === 0 ? res.data.text : '客服开小差了，请稍后再试';
  chatBody.insertAdjacentHTML('beforeend', `<div class="zou-chat__msg zou-chat__msg--ai">${reply}</div>`);
  chatBody.scrollTop = chatBody.scrollHeight;
}
document.getElementById('zouChatSend').addEventListener('click', zouSendChat);
document.getElementById('zouChatInput').addEventListener('keydown', e => { if (e.key === 'Enter') zouSendChat(); });

zouRenderDetail();
zouRenderAi();
zouRenderComments();
