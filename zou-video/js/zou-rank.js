/**
 * 文件名：zou-rank.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-11-27（2026-12-02 改造为短剧·精选页脚本）
 * 说明：短剧页脚本 —— 为你推荐三列海报网格（随机页换一换）、热播/热搜排行榜双卡、
 *       完整榜单 TOP10 折叠展开；页头 tab 切换（推荐/精选/看过）
 */
'use strict';

/* ---------- 三列海报网格渲染 ---------- */
function zouRenderDramaGrid(list) {
  return list.map((v, i) => {
    const tags = (v.tags || '').split(',').filter(Boolean).slice(0, 2);
    const actor = (v.actors || '').split(',')[0] || '';
    const eps = v.episodes || '';
    const epsN = parseInt(eps, 10);
    return `
    <a class="zou-drama-card" href="detail.html?id=${v.id}" style="animation-delay:${i * 0.05}s">
      <div class="zou-drama-card__poster">
        <img src="${v.cover}" alt="${v.title}" loading="lazy">
        <span class="zou-drama-card__tag">独播</span>
        <div class="zou-drama-card__meta">
          <span><span class="zou-icon zou-icon-fire"></span>${zouFmtPlays(v.plays)}</span>
          <span>${eps.includes('更新') ? eps : '全' + epsN + '集'}</span>
        </div>
      </div>
      <div class="zou-drama-card__title">${v.title}</div>
      <div class="zou-drama-card__pills">
        ${tags.map(t => `<span class="zou-drama-card__pill">${t}</span>`).join('')}
        ${actor ? `<span class="zou-drama-card__pill">${actor}</span>` : ''}
      </div>
    </a>`;
  }).join('');
}

/* ---------- 为你推荐：列表接口随机页码，换一换重新渲染 ---------- */
const zouDrama = {
  total: 1,
  async loadRandom() {
    const grid = document.getElementById('zouDramaGrid');
    const loading = document.getElementById('zouDramaLoading');
    const page = Math.floor(Math.random() * this.total) + 1;
    const res = await zouFetch(`/api/zou/video/list?page=${page}&size=9`);
    if (res.code !== 0) { loading.textContent = '加载失败'; return; }
    this.total = Math.max(1, Math.ceil((res.data.total || 10) / 9));
    loading.style.display = 'none';
    grid.innerHTML = zouRenderDramaGrid(res.data.list);
    grid.querySelectorAll('.zou-drama-card').forEach((el, i) => { el.style.animationDelay = (i * 0.05) + 's'; });
  }
};

/* ---------- 排行榜双卡：热播榜前3 / 热搜榜（高分前3） ---------- */
function zouBoardItem(v, i) {
  return `
  <a class="zou-rank-board__item" href="detail.html?id=${v.id}">
    <span class="zou-rank-board__no zou-rank-board__no--${i + 1}">${i + 1}</span>
    <img class="zou-rank-board__cover" src="${v.cover}" alt="${v.title}" loading="lazy">
    <div class="zou-rank-board__info">
      <div class="zou-rank-board__title">${v.title}</div>
      <div class="zou-rank-board__tag">${(v.tags || '').split(',')[0] || v.cname || ''}</div>
    </div>
  </a>`;
}

async function zouRenderBoards() {
  const res = await zouFetch('/api/zou/video/rank');
  if (res.code !== 0) return;
  const list = res.data;
  document.getElementById('zouBoardHot').innerHTML = list.slice(0, 3).map(zouBoardItem).join('');
  const hot = [...list].sort((a, b) => b.score - a.score).slice(0, 3);
  document.getElementById('zouBoardSearch').innerHTML = hot.map(zouBoardItem).join('');

  /* 完整榜单 TOP10（原功能保留：点击展开） */
  document.getElementById('zouRankList').innerHTML = list.map((v, i) => `
    <a class="zou-rank-item" href="detail.html?id=${v.id}">
      <span class="zou-rank-item__no">${i + 1}</span>
      <img class="zou-rank-item__cover" src="${v.cover}" alt="${v.title}" loading="lazy">
      <div class="zou-rank-item__info">
        <div class="zou-rank-item__title">${v.title}</div>
        <div class="zou-rank-item__meta">
          <span class="zou-score">${v.score.toFixed(1)} 分</span>
          <span>${v.cname}</span>
          ${v.tags.split(',')[0] ? `<span class="zou-tag">${v.tags.split(',')[0]}</span>` : ''}
        </div>
      </div>
      <div class="zou-rank-item__plays"><span class="zou-icon zou-icon-fire"></span>${zouFmtPlays(v.plays)}</div>
    </a>`).join('');
  document.getElementById('zouRankLoading').style.display = 'none';
}

/* ---------- 页头 tab 组：推荐 / 精选 / 看过 ---------- */
function zouBindDramaTabs() {
  const tabs = document.querySelectorAll('.zou-drama-tabs__item');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.classList.remove('zou-drama-tabs__item--active'));
    t.classList.add('zou-drama-tabs__item--active');
    const key = t.dataset.tab;
    if (key === 'rec') { zouDrama.loadRandom(); }
    else if (key === 'fine') { zouDrama.loadRandom(); }
    else {
      // 看过：读 localStorage 观看历史渲染网格，空则提示
      const his = JSON.parse(localStorage.getItem('zou_history') || '[]');
      const grid = document.getElementById('zouDramaGrid');
      document.getElementById('zouDramaLoading').style.display = 'none';
      if (!his.length) { grid.innerHTML = '<div class="zou-empty" style="grid-column:1/-1"><span class="zou-icon zou-icon-history"></span>暂无观看记录，快去看看吧</div>'; }
      else {
        grid.innerHTML = zouRenderDramaGrid(his.slice(0, 9));
        grid.querySelectorAll('.zou-drama-card').forEach((el, i) => { el.style.animationDelay = (i * 0.05) + 's'; });
      }
    }
  }));
}

/* ---------- 完整榜单展开/收起 ---------- */
function zouBindFullRank() {
  document.getElementById('zouFullRankToggle').addEventListener('click', () => {
    const box = document.getElementById('zouRankList');
    const show = box.style.display === 'none';
    box.style.display = show ? 'block' : 'none';
    zouToast(show ? '已展开完整榜单' : '已收起榜单');
  });
}

/* ---------- 换一换 ---------- */
function zouBindRefresh() {
  document.getElementById('zouRefreshBtn').addEventListener('click', () => zouDrama.loadRandom());
}

zouDrama.loadRandom();
zouRenderBoards();
zouBindDramaTabs();
zouBindFullRank();
zouBindRefresh();
