/**
 * 文件名：zou-search.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-12-02
 * 说明：搜索页脚本（2026-12-02 按腾讯视频App搜索页重构）——
 *       页头搜索（回车/按钮触发）、搜索历史（localStorage 存取/清空/点击搜索）、
 *       榜单/找片双 tab 切换、榜单横滑卡（热搜HOT + 分类榜，接口驱动）、
 *       找片视图（结果网格 + 空状态 + 热门词取自排行接口）、URL 传参 kw 直达
 */
'use strict';

const zouSearch = {
  kw: '',
  page: 1,
  size: 10,
  tab: 'rank', /* 当前 tab：rank 榜单 / find 找片 */

  /* ---------- tab 切换（保留 zou 前缀 data-ztab 约定） ---------- */
  switchTab(tab) {
    this.tab = tab;
    document.querySelectorAll('#zouSTabs .zou-stabs__item').forEach(el => {
      el.classList.toggle('zou-stabs__item--active', el.dataset.ztab === tab);
    });
    document.getElementById('zouSRank').style.display = tab === 'rank' ? 'flex' : 'none';
    document.getElementById('zouSFind').style.display = tab === 'find' ? 'block' : 'none';
  },

  /* ---------- 搜索历史读写（localStorage） ---------- */
  getHistory() {
    try { return JSON.parse(localStorage.getItem('zou_search_history') || '[]'); }
    catch (e) { return []; }
  },
  addHistory(kw) {
    const arr = this.getHistory().filter(x => x !== kw);
    arr.unshift(kw);
    localStorage.setItem('zou_search_history', JSON.stringify(arr.slice(0, 10)));
    this.renderHistory();
  },

  /* 历史词渲染为浅灰圆角胶囊；无历史显示空提示 */
  renderHistory() {
    const arr = this.getHistory();
    const box = document.getElementById('zouHistoryChips');
    const none = document.getElementById('zouHistoryNone');
    box.style.display = arr.length ? 'flex' : 'none';
    none.style.display = arr.length ? 'none' : 'block';
    box.innerHTML = arr.map(k => `<span class="zou-chip zou-chip--light" data-kw="${k}">${k}</span>`).join('');
    box.querySelectorAll('.zou-chip').forEach(c => c.addEventListener('click', () => {
      this.page = 1;
      this.doSearch(c.dataset.kw);
    }));
  },

  /* ---------- 榜单视图：热搜HOT卡 + 各分类卡（横向滑动，数据全部接口驱动） ---------- */
  async renderRankCards() {
    const box = document.getElementById('zouSRank');
    const [hotRes, catRes] = await Promise.all([
      zouFetch('/api/zou/video/rank'),
      zouFetch('/api/zou/category/list')
    ]);
    if (hotRes.code !== 0 || catRes.code !== 0) return;
    /* 第一张：热搜HOT（取热播榜前 8） */
    let html = this.rankCardHtml('热搜', true, (hotRes.data || []).slice(0, 8));
    /* 其余每张对应一个分类（电视剧/电影/动漫/综艺/纪录片），取各分类热度前 8 */
    const cats = (catRes.data || []).slice(0, 5);
    const lists = await Promise.all(cats.map(c => zouFetch(`/api/zou/video/list?cid=${c.id}&size=8`)));
    lists.forEach((r, i) => {
      if (r.code === 0 && r.data.list && r.data.list.length) {
        html += this.rankCardHtml(cats[i].name, false, r.data.list);
      }
    });
    box.innerHTML = html;
  },

  /* 单张榜单卡：标题（热搜HOT 红橙渐变）+ 右上箭头 + 编号列表 */
  rankCardHtml(title, isHot, list) {
    const rows = list.map((v, i) => this.rankRowHtml(v, i)).join('');
    return `<div class="zou-srank__card">
      <div class="zou-srank__head${isHot ? ' zou-srank__head--hot' : ''}">
        <b>${title}${isHot ? '<i class="zou-srank__hot">HOT</i>' : ''}</b>
        <span class="zou-icon zou-icon-arrow"></span>
      </div>${rows}</div>`;
  },

  /* 榜单卡内单行：名次徽标 + 60x80 小海报 + 标题 + 橙色描边徽章 + 灰色信息行 */
  rankRowHtml(v, i) {
    const no = i < 3 ? ` zou-srank__no--${i + 1}` : '';
    const pills = [];
    if (v.score >= 8) pills.push(`评分 ${v.score.toFixed(1)}`);
    pills.push(`实时热度超${zouFmtPlays(v.plays)}`);
    const tags = (v.tags || '').split(',').filter(Boolean).slice(0, 2).join(' ');
    const meta = [v.year, v.cname, tags].filter(Boolean).join(' ');
    return `<a class="zou-srank__row" href="detail.html?id=${v.id}">
      <span class="zou-srank__no${no}">${i + 1}</span>
      <img class="zou-srank__poster" src="${v.cover}" alt="${v.title}" loading="lazy">
      <span class="zou-srank__info">
        <span class="zou-srank__title">${v.title}</span>
        <span class="zou-srank__badges">${pills.slice(0, 2).map(p => `<i class="zou-srank__badge">${p}</i>`).join('')}</span>
        <span class="zou-srank__meta">${meta}</span>
      </span>
    </a>`;
  },

  /* ---------- 热门搜索词：从排行榜取前 10 个标题与标签（找片视图） ---------- */
  async renderHot() {
    const res = await zouFetch('/api/zou/video/rank');
    if (res.code !== 0) return;
    const words = [...new Set(res.data.flatMap(v => [v.title, ...v.tags.split(',')]))].slice(0, 10);
    document.getElementById('zouHotChips').innerHTML =
      words.map(k => `<span class="zou-chip zou-chip--light" data-kw="${k}">${k}</span>`).join('');
    document.getElementById('zouHotChips').querySelectorAll('.zou-chip').forEach(c =>
      c.addEventListener('click', () => {
        this.page = 1;
        this.doSearch(c.dataset.kw);
      }));
  },

  /* ---------- 执行搜索（自动切到找片 tab） ---------- */
  async doSearch(kw) {
    this.kw = kw;
    document.getElementById('zouSearchInput').value = kw;
    if (kw) this.addHistory(kw);
    this.switchTab('find');
    const res = await zouFetch(`/api/zou/video/search?kw=${encodeURIComponent(kw)}&page=${this.page}`);
    if (res.code !== 0) { zouToast(res.message); return; }
    document.getElementById('zouResultSec').style.display = 'block';
    document.getElementById('zouResultCount').textContent = `共 ${res.data.total} 条`;
    document.getElementById('zouResultEmpty').style.display = res.data.list.length ? 'none' : 'block';
    document.getElementById('zouResultGrid').innerHTML = res.data.list.map(v => `
      <a class="zou-card" href="detail.html?id=${v.id}">
        <div class="zou-card__cover">
          <img src="${v.cover}" alt="${v.title}" loading="lazy">
          <span class="zou-card__score">${v.score.toFixed(1)}</span>
          <span class="zou-card__plays"><span class="zou-icon zou-icon-play"></span>${zouFmtPlays(v.plays)}</span>
        </div>
        <div class="zou-card__info">
          <div class="zou-card__title">${v.title}</div>
          <div class="zou-card__desc">${v.cname} · ${v.episodes}</div>
        </div>
      </a>`).join('');
    /* URL 传参回显，便于刷新后保留搜索词 */
    const url = new URL(location.href);
    kw ? url.searchParams.set('kw', kw) : url.searchParams.delete('kw');
    history.replaceState(null, '', url);
    window.scrollTo({ top: 0 });
  }
};

/* 页头交互：返回 / 搜索按钮 / 回车 */
document.getElementById('zouSearchBack').addEventListener('click', () => history.back());
document.getElementById('zouSearchBtn').addEventListener('click', () => {
  const kw = document.getElementById('zouSearchInput').value.trim();
  if (!kw) return zouToast('请输入搜索关键词');
  zouSearch.page = 1;
  zouSearch.doSearch(kw);
});
document.getElementById('zouSearchInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('zouSearchBtn').click();
});

/* 清空搜索历史（confirm 确认） */
document.getElementById('zouHistoryClear').addEventListener('click', () => {
  if (!confirm('确定清空全部搜索历史吗？')) return;
  localStorage.removeItem('zou_search_history');
  zouSearch.renderHistory();
  zouToast('搜索历史已清空');
});

/* 榜单 / 找片 tab 切换 */
document.querySelectorAll('#zouSTabs .zou-stabs__item').forEach(el =>
  el.addEventListener('click', () => zouSearch.switchTab(el.dataset.ztab)));

/* 初始化：榜单默认视图；支持 search.html?kw=xxx 直达（自动切找片并搜索） */
zouSearch.renderHistory();
zouSearch.renderRankCards();
zouSearch.renderHot();
const initKw = new URLSearchParams(location.search).get('kw');
if (initKw) zouSearch.doSearch(initKw);
