/**
 * 文件名：zou-index.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-11-27（2026-12-02 按 2026 版腾讯视频 App 界面重构）
 * 说明：首页脚本 —— 轮播大圆角卡片（JS效果1）、二级导航分类绑定、热门推荐卡片、
 *       canvas 粒子背景（动画：canvas，透明度调低）、滚动监听吸顶
 */
'use strict';

/* ---------- 轮播：接口数据 + 自动播放 + 指示点点击切换（大圆角卡片风） ---------- */
const zouCarousel = {
  list: [],
  idx: 0,
  timer: null,
  async init() {
    const res = await zouFetch('/api/zou/video/list?page=1&size=5');
    if (res.code !== 0) return;
    this.list = res.data.list;
    const track = document.getElementById('zouCarouselTrack');
    const dots = document.getElementById('zouCarouselDots');
    track.innerHTML = this.list.map(v => `
      <a class="zou-carousel__item" href="detail.html?id=${v.id}">
        <img src="${v.cover}" alt="${v.title}">
        <span class="zou-carousel__badge">全网<br>首播</span>
        <div class="zou-carousel__caption">
          <div class="zou-carousel__title zou-carousel__title--big">${v.title}</div>
          <div class="zou-carousel__meta">${v.cname} · ${v.episodes} · ${zouFmtPlays(v.plays)}人在看</div>
        </div>
      </a>`).join('');
    dots.innerHTML = this.list.map((_, i) =>
      `<span class="zou-carousel__dot${i === 0 ? ' zou-carousel__dot--active' : ''}" data-i="${i}"></span>`).join('');
    dots.querySelectorAll('.zou-carousel__dot').forEach(d =>
      d.addEventListener('click', () => { this.go(+d.dataset.i); this.restart(); }));
    this.restart();
  },
  go(i) {
    this.idx = (i + this.list.length) % this.list.length;
    document.getElementById('zouCarouselTrack').style.transform = `translateX(-${this.idx * 100}%)`;
    document.querySelectorAll('.zou-carousel__dot').forEach((d, j) =>
      d.classList.toggle('zou-carousel__dot--active', j === this.idx));
  },
  restart() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.go(this.idx + 1), 3500);
  }
};

/* ---------- 二级导航：从分类接口取 id 动态校准 电视剧/动漫 的跳转 ---------- */
async function zouBindSubnav() {
  const res = await zouFetch('/api/zou/category/list');
  if (res.code !== 0) return;
  const map = {};
  res.data.forEach(c => { map[c.name] = c.id; });
  document.querySelectorAll('.zou-subnav__item[data-cid]').forEach(a => {
    const cid = map[a.textContent.trim()];
    if (cid) { a.dataset.cid = cid; a.href = `list.html?cid=${cid}`; }
  });
}

/* ---------- VIP 续费提示条：纯展示交互 ---------- */
function zouBindVipTip() {
  const btn = document.getElementById('zouVipTipBtn');
  if (btn) btn.addEventListener('click', () => zouToast('演示页面：续费功能即将上线'));
  const badge = document.getElementById('zouHomeBadge');
  if (badge) badge.addEventListener('click', () => zouToast('学习时刻 · 每天进步一点点'));
}

/* ---------- 热门推荐：两列卡片（左上角标 + 右下角集数 + 左下角榜单名次） ---------- */
function zouEpsText(eps) {
  // "30集全" -> "全30集"；"更新至xx" 保持原文
  if (!eps) return '';
  if (eps.includes('更新')) return eps;
  const n = parseInt(eps, 10);
  return n ? `全${n}集` : eps;
}

async function zouRenderHot() {
  const res = await zouFetch('/api/zou/video/list?page=1&size=10');
  const grid = document.getElementById('zouHotGrid');
  const loading = document.getElementById('zouHotLoading');
  if (res.code !== 0) { loading.textContent = '加载失败'; return; }
  loading.remove();
  const badges = [
    { t: '独播', c: '' },
    { t: '上新', c: 'zou-card__corner--new' },
    { t: '限免中', c: 'zou-card__corner--free' }
  ];
  grid.innerHTML = res.data.list.map((v, i) => {
    const b = badges[i % badges.length];
    return `
    <a class="zou-card" href="detail.html?id=${v.id}">
      <div class="zou-card__cover">
        <img src="${v.cover}" alt="${v.title}" loading="lazy">
        <span class="zou-card__corner ${b.c}">${b.t}</span>
        <span class="zou-card__eps">${zouEpsText(v.episodes)}</span>
        ${i < 3 ? `<span class="zou-card__hot"><span class="zou-icon zou-icon-fire"></span>热播总榜第${i + 1}名</span>` : ''}
      </div>
      <div class="zou-card__info">
        <div class="zou-card__title">${v.title}</div>
        <div class="zou-card__desc">${(v.summary || v.cname || '').slice(0, 20)}</div>
      </div>
    </a>`;
  }).join('');
}

/* ---------- canvas 粒子背景（动画：canvas + requestAnimationFrame，低透明度不干扰） ---------- */
function zouParticles() {
  const canvas = document.getElementById('zouParticleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H, parts;
  function zouResize() {
    W = canvas.width = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }
  function zouCreate() {
    parts = Array.from({ length: 36 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.8 + 0.6,
      vx: (Math.random() - 0.5) * 0.35, vy: -(Math.random() * 0.45 + 0.12),
      a: Math.random() * 0.16 + 0.04
    }));
  }
  function zouStep() {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
      if (p.x < -8 || p.x > W + 8) p.vx *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 165, 90, ${p.a})`;
      ctx.fill();
    }
    requestAnimationFrame(zouStep);
  }
  zouResize(); zouCreate(); zouStep();
  window.addEventListener('resize', () => { zouResize(); zouCreate(); });
}

zouCarousel.init();
zouBindSubnav();
zouBindVipTip();
zouRenderHot();
zouParticles();
zouBindHeaderScroll();
zouBindBacktop();
