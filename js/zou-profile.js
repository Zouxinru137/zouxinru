/**
 * 文件名：zou-profile.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-11-27（2026-12-02 按 2026 版腾讯视频 App 界面重构）
 * 说明：个人中心脚本 —— 登录态校验（已登录取 user/info，未登录保留页面可点击登录），
 *       观看历史横滑卡（localStorage）、观看统计（收藏数+历史条数）、
 *       退出登录（confirm + 清 storage + 跳转）等原有功能全部保留
 */
'use strict';

(async function zouInitProfile() {
  const user = zouLoginUser();
  const favs = JSON.parse(localStorage.getItem('zou_favs') || '[]');
  const his = JSON.parse(localStorage.getItem('zou_history') || '[]');

  /* ---------- 登录态：已登录调 user/info 校验并填充；未登录显示"点击登录" ---------- */
  if (user) {
    const info = await zouFetch('/api/zou/user/info');
    if (info.code === 0) {
      document.getElementById('zouNickname').textContent = info.data.nickname || user.nickname;
      document.getElementById('zouAvatar').src = info.data.avatar || user.avatar;
      if (info.data.role === 'admin') document.getElementById('zouAdminEntry').style.display = 'flex';
    }
  } else {
    document.getElementById('zouNickname').innerHTML = '<a href="login.html">点击登录</a>';
  }

  /* ---------- 积分/钻石：按收藏与历史推算（演示数据） ---------- */
  document.getElementById('zouPointNum').textContent = favs.length * 20 + his.length * 10;
  document.getElementById('zouDiamondNum').textContent = favs.length * 5 + his.length * 2;

  /* ---------- 观看历史横滑卡（保留 localStorage 功能） ---------- */
  const scroll = document.getElementById('zouHisScroll');
  const empty = document.getElementById('zouHisEmpty');
  if (his.length) {
    scroll.innerHTML = his.slice(0, 8).map(v => {
      const epsN = parseInt(v.episodes, 10) || 24;
      return `
      <a class="zou-hist-item" href="detail.html?id=${v.id}">
        <div class="zou-hist-item__pic">
          <img src="${v.cover}" alt="${v.title}" loading="lazy">
          <span class="zou-hist-item__eps">全${epsN}集</span>
        </div>
        <div class="zou-hist-item__t">${v.title}</div>
      </a>`;
    }).join('');
  } else {
    empty.style.display = 'block';
  }

  /* ---------- 观看统计（保留：收藏数 + 历史条数 + 搜索记录） ---------- */
  const searchCnt = (JSON.parse(localStorage.getItem('zou_search_history') || '[]')).length;
  document.getElementById('zouStatGroup').style.display = 'block';
  document.getElementById('zouStatText').textContent = `收藏 ${favs.length} · 历史 ${his.length}`;
  document.getElementById('zouStatItem').addEventListener('click', () =>
    zouToast(`收藏 ${favs.length} 条 · 观看历史 ${his.length} 条 · 搜索记录 ${searchCnt} 条`));

  /* ---------- 清空观看历史（原功能保留） ---------- */
  document.getElementById('zouClearHis').addEventListener('click', () => {
    if (!his.length) { zouToast('暂无观看历史'); return; }
    if (!confirm('确定清空观看历史吗？')) return;
    localStorage.removeItem('zou_history');
    zouToast('观看历史已清空');
    setTimeout(() => location.reload(), 600);
  });

  /* ---------- 退出登录（保留原 confirm + 清 storage + 跳转逻辑） ---------- */
  document.getElementById('zouLogout').addEventListener('click', async () => {
    if (!user) { zouToast('当前未登录'); return; }
    if (!confirm('确定退出登录吗？')) return;
    await zouFetch('/api/zou/user/logout', { method: 'POST' });
    localStorage.removeItem('zou_token');
    localStorage.removeItem('zou_user');
    zouToast('已退出登录');
    setTimeout(() => (location.href = 'login.html'), 600);
  });

  /* ---------- 快捷操作与菜单项：演示交互 ---------- */
  document.getElementById('zouQuickFavStar').addEventListener('click', () => {
    if (!favs.length) { zouToast('暂无收藏，去详情页收藏影片吧'); return; }
    zouToast(`共收藏 ${favs.length} 部影片：${favs.slice(0, 2).map(v => v.title).join('、')}${favs.length > 2 ? ' 等' : ''}`);
  });
  document.getElementById('zouQuickGoods').addEventListener('click', () => { location.href = 'goods.html'; });
  document.getElementById('zouQuickDown').addEventListener('click', () => zouToast('演示站点暂不支持下载'));
  document.getElementById('zouQuickFav').addEventListener('click', () => zouToast('预约成功，开播前将提醒你'));
  document.getElementById('zouMenuCoin').addEventListener('click', () => zouToast('金币：' + (favs.length * 30 + his.length * 15)));
  document.getElementById('zouMenuGame').addEventListener('click', () => zouToast(user ? '豪礼已到账，快去查看' : '登录后领取豪礼'));
  document.getElementById('zouMenuQuota').addEventListener('click', () => zouToast('当前额度充足'));
  document.getElementById('zouMenuOrder').addEventListener('click', () => zouToast('暂无订单'));
  document.getElementById('zouIconSet').addEventListener('click', () => zouToast('设置功能开发中'));
  document.getElementById('zouIconMail').addEventListener('click', () => zouToast('暂无新消息'));
  document.getElementById('zouIconScan').addEventListener('click', () => zouToast('扫码功能演示'));
  document.getElementById('zouIconMenu').addEventListener('click', () => zouToast('更多功能敬请期待'));
})();
