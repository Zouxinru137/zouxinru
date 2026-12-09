/**
 * 文件名：zou-admin.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-11-27
 * 说明：后台管理脚本 —— 管理员鉴权拦截（未登录/非管理员跳转登录页），
 *       仪表盘图表（Canvas 2D 手绘，零第三方依赖，统计接口真实数据）、
 *       影片/分类/用户三实体列表（搜索 + 分页）与新增、编辑、删除（全部要求 token）
 */
'use strict';

/* ---------- 鉴权拦截：页面加载即校验 ---------- */
(async function zouAdminGuard() {
  const user = zouLoginUser();
  if (!user || user.role !== 'admin') {
    zouToast('请使用管理员账号登录');
    return setTimeout(() => (location.href = 'login.html'), 700);
  }
  const info = await zouFetch('/api/zou/user/info');
  if (info.code !== 0 || info.data.role !== 'admin') {
    localStorage.removeItem('zou_token');
    localStorage.removeItem('zou_user');
    return setTimeout(() => (location.href = 'login.html'), 700);
  }
  document.getElementById('zouAdminUser').textContent = `${info.data.nickname}（管理员）`;
  zouInitCharts();
  zouAdmin.load();
})();

document.getElementById('zouAdminLogout').addEventListener('click', async () => {
  await zouFetch('/api/zou/user/logout', { method: 'POST' });
  localStorage.removeItem('zou_token');
  localStorage.removeItem('zou_user');
  location.href = 'login.html';
});

/* ---------- 仪表盘图表（Canvas 2D 手绘，数据来自 /api/zou/admin/stat/overview，不写死） ---------- */
const zouChartCache = { cat: null, daily: null }; // 最近一次图表数据（resize 重绘用）

/** zouSetupCanvas：canvas 高清适配（devicePixelRatio 缩放），返回 2D 上下文与 CSS 尺寸 */
function zouSetupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/** zouNiceScale：计算 y 轴上限与整数刻度步长（等价 ECharts minInterval:1 坐标轴自动取整） */
function zouNiceScale(max, ticks = 4) {
  if (max <= 0) max = 1;
  const raw = max / ticks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const base = raw / pow;
  const step = Math.max(1, (base <= 1 ? 1 : base <= 2 ? 2 : base <= 5 ? 5 : 10) * pow);
  const yMax = Math.ceil(max / step) * step;
  return { yMax, step };
}

/** zouGrid：绘制深色主题网格（#232e45）、坐标轴刻度标签（#8b94a8），返回绘图区 */
function zouGrid(ctx, w, h, labels, yMax, step) {
  const x0 = 34, x1 = w - 12, y0 = 16, y1 = h - 24;
  const n = Math.round(yMax / step) + 1;
  ctx.clearRect(0, 0, w, h);
  ctx.font = '10px sans-serif';
  // 横向网格线 + y 轴刻度
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = y1 - (y1 - y0) * t;
    ctx.strokeStyle = '#232e45';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.fillStyle = '#8b94a8';
    ctx.fillText(String(yMax * t), x0 - 6, y);
  }
  // x 轴刻度标签
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const slot = (x1 - x0) / labels.length;
  labels.forEach((lb, i) => {
    ctx.fillStyle = '#8b94a8';
    ctx.fillText(String(lb), x0 + slot * (i + 0.5), y1 + 6);
  });
  return { x0, x1, y0, y1, slot };
}

/** zouDrawBarChart：柱状图（各分类影片数量）——橙色 #ff7f29 渐变柱体、顶部圆角 */
function zouDrawBarChart(canvas, labels, values) {
  const { ctx, w, h } = zouSetupCanvas(canvas);
  const { yMax, step } = zouNiceScale(Math.max(...values, 1));
  const g = zouGrid(ctx, w, h, labels, yMax, step);
  const barW = Math.min(18, g.slot * 0.5);
  values.forEach((v, i) => {
    const cx = g.x0 + g.slot * (i + 0.5);
    const bh = (g.y1 - g.y0) * (v / yMax);
    const x = cx - barW / 2;
    const y = g.y1 - bh;
    const grad = ctx.createLinearGradient(0, y, 0, g.y1);
    grad.addColorStop(0, '#ff7f29');
    grad.addColorStop(1, '#ff5f1f');
    ctx.fillStyle = grad;
    const r = Math.min(6, barW / 2, bh);
    ctx.beginPath();
    ctx.moveTo(x, g.y1);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.arcTo(x + barW, y, x + barW, y + r, r);
    ctx.lineTo(x + barW, g.y1);
    ctx.closePath();
    ctx.fill();
  });
}

/** zouDrawLineChart：折线图（近 7 天新增影片）——蓝紫 #4f7cf0 平滑折线 + 数据点 + 渐变面积 */
function zouDrawLineChart(canvas, labels, values) {
  const { ctx, w, h } = zouSetupCanvas(canvas);
  const { yMax, step } = zouNiceScale(Math.max(...values, 1));
  const g = zouGrid(ctx, w, h, labels, yMax, step);
  const pts = values.map((v, i) => ({
    x: g.x0 + (g.x1 - g.x0) * (values.length === 1 ? 0.5 : i / (values.length - 1)),
    y: g.y1 - (g.y1 - g.y0) * (v / yMax)
  }));
  // 渐变面积（等价 ECharts areaStyle LinearGradient）
  const area = ctx.createLinearGradient(0, g.y0, 0, g.y1);
  area.addColorStop(0, 'rgba(79,124,240,0.35)');
  area.addColorStop(1, 'rgba(79,124,240,0)');
  ctx.beginPath();
  ctx.moveTo(pts[0].x, g.y1);
  pts.forEach(p => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, g.y1);
  ctx.closePath();
  ctx.fillStyle = area;
  ctx.fill();
  // 平滑折线（二次贝塞尔曲线经过相邻点中点）
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length - 1; i++) {
    const xc = (pts[i].x + pts[i + 1].x) / 2;
    const yc = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  ctx.strokeStyle = '#4f7cf0';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  // 数据点（卡片底色描边，深色主题下清晰可见）
  pts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#4f7cf0';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#141c2e';
    ctx.stroke();
  });
}

/** zouDrawCharts：按缓存数据重绘两张图表 */
function zouDrawCharts() {
  if (zouChartCache.cat) {
    zouDrawBarChart(document.getElementById('zouChartCat'),
      zouChartCache.cat.map(c => c.label), zouChartCache.cat.map(c => c.value));
  }
  if (zouChartCache.daily) {
    zouDrawLineChart(document.getElementById('zouChartDaily'),
      zouChartCache.daily.map(c => c.label), zouChartCache.daily.map(c => c.value));
  }
}

async function zouInitCharts() {
  const res = await zouFetch('/api/zou/admin/stat/overview');
  if (res.code !== 0) return;
  const s = res.data;
  document.getElementById('zouStatVideo').textContent = s.counts.video;
  document.getElementById('zouStatUser').textContent = s.counts.user;
  document.getElementById('zouStatCmt').textContent = s.counts.comment;
  document.getElementById('zouStatPlays').textContent = zouFmtPlays(s.counts.totalPlays);

  // 缓存统计数据并手绘图表，窗口 resize 时重绘
  zouChartCache.cat = s.byCategory.map(c => ({ label: c.name, value: c.value }));
  zouChartCache.daily = s.daily.days.map((d, i) => ({ label: d, value: s.daily.values[i] }));
  zouDrawCharts();
  window.addEventListener('resize', zouDrawCharts);
}

/* ---------- 实体管理（video / category / user） ---------- */
const zouAdmin = {
  type: 'video',     // 当前实体
  page: 1,
  size: 8,
  kw: '',
  editing: null,     // 编辑中的行数据

  // 各实体的表单字段定义（用于新增/编辑弹窗）
  fields: {
    video: [
      { key: 'title', label: '片名', type: 'text' },
      { key: 'cid', label: '分类ID(1-5)', type: 'number' },
      { key: 'cover', label: '封面路径', type: 'text', placeholder: 'images/cover1.jpg' },
      { key: 'score', label: '评分(0-10)', type: 'number' },
      { key: 'actors', label: '主演', type: 'text' },
      { key: 'director', label: '导演', type: 'text' },
      { key: 'episodes', label: '集数', type: 'text' },
      { key: 'tags', label: '标签(逗号分隔)', type: 'text' },
      { key: 'plays', label: '播放量', type: 'number' },
      { key: 'summary', label: '简介', type: 'textarea' }
    ],
    category: [
      { key: 'name', label: '分类名称', type: 'text' },
      { key: 'sort', label: '排序权重', type: 'number' }
    ],
    user: [
      { key: 'username', label: '用户名', type: 'text' },
      { key: 'nickname', label: '昵称', type: 'text' },
      { key: 'password', label: '密码(明文提交，后端加密存储)', type: 'text' },
      { key: 'role', label: '角色(user/admin)', type: 'text' }
    ]
  },

  async load() {
    const res = await zouFetch(`/api/zou/admin/${this.type}/list?page=${this.page}&size=${this.size}&kw=${encodeURIComponent(this.kw)}`);
    if (res.code !== 0) return;
    this[`render_${this.type}`](res.data);
    this.renderPager(res.data.total);
  },

  /* 表格渲染：三个实体各自定义列 */
  render_video(d) {
    document.getElementById('zouAdminTable').innerHTML = `
      <tr><th>封面</th><th>片名</th><th>分类</th><th>评分</th><th>热度</th><th>更新时间</th><th>操作</th></tr>` +
      d.list.map(v => `
      <tr data-id="${v.id}">
        <td><img src="${v.cover}" alt="${v.title}"></td>
        <td><b>${v.title}</b><br><span style="color:var(--zou-sub)">${v.tags}</span></td>
        <td>${v.cid}</td>
        <td class="zou-score">${v.score}</td>
        <td>${zouFmtPlays(v.plays)}</td>
        <td style="color:var(--zou-sub)">${v.created_at}</td>
        <td><div class="zou-table__actions">
          <button class="zou-mini-btn zou-mini-btn--edit" data-act="edit"><span class="zou-icon zou-icon-edit"></span>编辑</button>
          <button class="zou-mini-btn zou-mini-btn--del" data-act="del"><span class="zou-icon zou-icon-trash"></span>删除</button>
        </div></td>
      </tr>`).join('');
    this.bindRows(d.list);
  },
  render_category(d) {
    document.getElementById('zouAdminTable').innerHTML = `
      <tr><th>ID</th><th>分类名称</th><th>排序</th><th>创建时间</th><th>操作</th></tr>` +
      d.list.map(v => `
      <tr data-id="${v.id}">
        <td>${v.id}</td>
        <td><b>${v.name}</b></td>
        <td>${v.sort}</td>
        <td style="color:var(--zou-sub)">${v.created_at}</td>
        <td><div class="zou-table__actions">
          <button class="zou-mini-btn zou-mini-btn--edit" data-act="edit"><span class="zou-icon zou-icon-edit"></span>编辑</button>
          <button class="zou-mini-btn zou-mini-btn--del" data-act="del"><span class="zou-icon zou-icon-trash"></span>删除</button>
        </div></td>
      </tr>`).join('');
    this.bindRows(d.list);
  },
  render_user(d) {
    document.getElementById('zouAdminTable').innerHTML = `
      <tr><th>ID</th><th>用户名</th><th>昵称</th><th>角色</th><th>注册时间</th><th>操作</th></tr>` +
      d.list.map(v => `
      <tr data-id="${v.id}">
        <td>${v.id}</td>
        <td><b>${v.username}</b></td>
        <td>${v.nickname}</td>
        <td>${v.role === 'admin' ? '<span class="zou-tag">管理员</span>' : '用户'}</td>
        <td style="color:var(--zou-sub)">${v.created_at}</td>
        <td><div class="zou-table__actions">
          <button class="zou-mini-btn zou-mini-btn--edit" data-act="edit"><span class="zou-icon zou-icon-edit"></span>编辑</button>
          <button class="zou-mini-btn zou-mini-btn--del" data-act="del"><span class="zou-icon zou-icon-trash"></span>删除</button>
        </div></td>
      </tr>`).join('');
    this.bindRows(d.list);
  },

  /* 行按钮事件（编辑 / 删除） */
  bindRows(list) {
    const table = document.getElementById('zouAdminTable');
    table.querySelectorAll('tr[data-id]').forEach(tr => {
      const id = +tr.dataset.id;
      const row = list.find(x => x.id === id);
      tr.querySelectorAll('[data-act]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const act = btn.dataset.act;
          if (act === 'edit') return this.openModal(row);
          // 删除：二次确认
          if (!confirm('确认删除该记录？')) return;
          const res = await zouFetch(`/api/zou/admin/${this.type}/${id}`, { method: 'DELETE' });
          zouToast(res.message);
          if (res.code === 0) this.load();
        });
      });
    });
  },

  renderPager(total) {
    const pages = Math.max(1, Math.ceil(total / this.size));
    const box = document.getElementById('zouAdminPager');
    box.innerHTML = `
      <button class="zou-pagination__btn${this.page <= 1 ? ' zou-pagination__btn--disabled' : ''}" id="zouAdmPrev">上一页</button>
      <span class="zou-pagination__num">第 <b>${this.page}</b> / ${pages} 页 · 共 ${total} 条</span>
      <button class="zou-pagination__btn${this.page >= pages ? ' zou-pagination__btn--disabled' : ''}" id="zouAdmNext">下一页</button>`;
    document.getElementById('zouAdmPrev').addEventListener('click', () => { if (this.page > 1) { this.page--; this.load(); } });
    document.getElementById('zouAdmNext').addEventListener('click', () => { if (this.page < pages) { this.page++; this.load(); } });
  },

  /* 新增 / 编辑弹窗 */
  openModal(row) {
    this.editing = row || null;
    document.getElementById('zouModalTitle').textContent = row ? '编辑' : '新增';
    document.getElementById('zouModalBody').innerHTML = this.fields[this.type].map(f => {
      const val = row ? (row[f.key] ?? '') : '';
      const ph = f.placeholder ? `placeholder="${f.placeholder}"` : '';
      if (f.type === 'textarea') {
        return `<div class="zou-form-item"><label class="zou-form-item__label">${f.label}</label>
          <textarea class="zou-input" id="zouField_${f.key}" rows="3" style="width:100%;padding:0.5rem;background:var(--zou-card2);border-radius:0.375rem">${val}</textarea></div>`;
      }
      return `<div class="zou-form-item"><label class="zou-form-item__label">${f.label}</label>
        <div class="zou-input-wrap"><input class="zou-input" id="zouField_${f.key}" type="${f.type}" ${ph} value="${String(val).replace(/"/g, '&quot;')}"></div></div>`;
    }).join('');
    document.getElementById('zouAdminModal').classList.add('zou-show');
  },

  /* 保存（区分新增与编辑） */
  async save() {
    const payload = {};
    for (const f of this.fields[this.type]) {
      const el = document.getElementById('zouField_' + f.key);
      let v = f.type === 'number' ? (parseFloat(el.value) || 0) : el.value;
      // 编辑用户时密码留空则不更新
      if (this.type === 'user' && f.key === 'password' && this.editing && !v) continue;
      payload[f.key] = v;
    }
    const url = this.editing
      ? `/api/zou/admin/${this.type}/${this.editing.id}`
      : `/api/zou/admin/${this.type}/add`;
    const res = await zouFetch(url, {
      method: this.editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    zouToast(res.message);
    if (res.code === 0) {
      document.getElementById('zouAdminModal').classList.remove('zou-show');
      this.load();
    }
  }
};

/* 支持 #type=video/category/user 深链接，直达对应管理页（邹欣茹 24002120217 2026-12-09） */
(function () {
  const zouHashType = (location.hash.match(/type=(video|category|user)/) || [])[1];
  if (zouHashType) {
    zouAdmin.type = zouHashType;
    zouAdmin.page = 1;
    document.querySelectorAll('#zouAdminTabs .zou-tabs__item').forEach(b =>
      b.classList.toggle('zou-tabs__item--active', b.dataset.t === zouHashType));
  }
})();

/* tab 切换 */
document.querySelectorAll('#zouAdminTabs .zou-tabs__item').forEach(btn => {
  btn.addEventListener('click', () => {
    zouAdmin.type = btn.dataset.t;
    zouAdmin.page = 1;
    zouAdmin.kw = '';
    document.getElementById('zouAdminKw').value = '';
    document.querySelectorAll('#zouAdminTabs .zou-tabs__item').forEach(b => b.classList.toggle('zou-tabs__item--active', b === btn));
    zouAdmin.load();
  });
});
document.getElementById('zouAdminSearch').addEventListener('click', () => {
  zouAdmin.kw = document.getElementById('zouAdminKw').value.trim();
  zouAdmin.page = 1;
  zouAdmin.load();
});
document.getElementById('zouAdminKw').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('zouAdminSearch').click();
});
document.getElementById('zouAdminAdd').addEventListener('click', () => zouAdmin.openModal(null));
document.getElementById('zouModalClose').addEventListener('click', () => document.getElementById('zouAdminModal').classList.remove('zou-show'));
document.getElementById('zouModalCancel').addEventListener('click', () => document.getElementById('zouAdminModal').classList.remove('zou-show'));
document.getElementById('zouModalSave').addEventListener('click', () => zouAdmin.save());
