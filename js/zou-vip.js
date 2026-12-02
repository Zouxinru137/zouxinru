/**
 * 文件名：zou-vip.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-12-02
 * 说明：会员专区脚本 —— 用户信息行（登录态）、VIP 权益卡三 tab 切换、
 *       2×3 权益图标网格、子 tab 面板切换、TODAY 日期卡（动态生成）与影片宣传卡
 */
'use strict';

/* ---------- 顶部用户行：昵称 + V力值/积分 ---------- */
async function zouRenderVipUser() {
  const local = zouLoginUser();
  const favs = JSON.parse(localStorage.getItem('zou_favs') || '[]');
  const his = JSON.parse(localStorage.getItem('zou_history') || '[]');
  const nameEl = document.getElementById('zouVipNickname');
  const daysEl = document.getElementById('zouVipDays');
  if (!local) {
    nameEl.innerHTML = '<a href="login.html">未登录 点击登录</a>';
    document.getElementById('zouVipPower').textContent = '0';
    document.getElementById('zouVipPoint').textContent = '0';
    return;
  }
  const res = await zouFetch('/api/zou/user/info');
  const nick = res.code === 0 ? (res.data.nickname || local.nickname) : local.nickname;
  nameEl.textContent = nick;
  daysEl.textContent = '等待你回归的第139天，期待重逢';
  // V力值/积分：由本地收藏与观看历史推算（演示数据）
  document.getElementById('zouVipPower').textContent = favs.length * 10 + his.length * 5;
  document.getElementById('zouVipPoint').textContent = favs.length * 20 + his.length * 10;
}

/* ---------- VIP 权益卡：三 tab 切换 + 2×3 权益图标网格 ---------- */
const zouVipBenefits = {
  vip: [
    { ico: 'tv', txt: '手机/电脑/pad' },
    { ico: 'vip', txt: '尊贵身份' },
    { ico: 'play', txt: '热播内容提前看' },
    { ico: 'star', txt: '高品质视听权益' },
    { ico: 'plus', txt: '缓存特权' },
    { ico: 'fire', txt: '点播折扣看' }
  ],
  svip: [
    { ico: 'vip', txt: 'SVIP 超前特权' },
    { ico: 'play', txt: '剧场演出优惠' },
    { ico: 'star', txt: '周边商城折扣' },
    { ico: 'tv', txt: '多设备同享' },
    { ico: 'plus', txt: '纸质杂志赠阅' },
    { ico: 'fire', txt: '线下活动优先' }
  ],
  other: [
    { ico: 'grid', txt: 'JUMP 会员包' },
    { ico: 'user', txt: '家庭亲情卡' },
    { ico: 'heart', txt: '学生认证优惠' },
    { ico: 'film', txt: '年卡至尊权益' },
    { ico: 'chat', txt: '亲子陪伴专区' },
    { ico: 'history', txt: '权益购买记录' }
  ]
};

function zouRenderVipGrid(key) {
  document.getElementById('zouVipGrid').innerHTML = zouVipBenefits[key].map(b => `
    <div class="zou-vip-grid__item">
      <span class="zou-icon zou-icon-${b.ico} zou-vip-grid__icon"></span>
      <div class="zou-vip-grid__txt">${b.txt}</div>
    </div>`).join('');
}

function zouBindVipCardTabs() {
  const tabs = document.querySelectorAll('.zou-vip-card__tab');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.classList.remove('zou-vip-card__tab--active'));
    t.classList.add('zou-vip-card__tab--active');
    zouRenderVipGrid(t.dataset.vt);
  }));
}

/* ---------- 子 tab 面板切换 ---------- */
const zouVipPanels = {
  '领权益': '<b>本周权益已刷新</b><br>· 观影券 ×2（本周五前领取）<br>· 热播剧集提前看 1 集<br>· 周边商城 9 折券 ×1',
  '领会员': '<b>好友助力得会员</b><br>邀请 3 位好友回归，即可获得 7 天 VIP 时长；<br>每日签到还可累积会员天数。',
  '花积分': '<b>积分兑换好礼</b><br>500 积分兑换 1 张观影券；<br>1200 积分兑换限量周边盲盒一个。',
  '联合会员': '<b>联合会员套餐</b><br>音乐 VIP + 视频 VIP 联合卡，首月 15 元；<br>阅读/网盘会员权益同步上线中。',
  '小助手': '<b>Hi，我是会员小助手~</b><br>有任何会员权益、续费、积分问题都可以问我，<br>输入"人工客服"可转接在线客服。'
};

function zouBindVipSubtabs() {
  const tabs = document.querySelectorAll('.zou-vip-subtab');
  const panel = document.getElementById('zouVipPanel');
  panel.innerHTML = zouVipPanels['领权益'];
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.classList.remove('zou-vip-subtab--active'));
    t.classList.add('zou-vip-subtab--active');
    // 重新触发面板入场动画
    panel.style.animation = 'none';
    void panel.offsetWidth;
    panel.style.animation = '';
    panel.innerHTML = zouVipPanels[t.dataset.st];
  }));
}

/* ---------- TODAY：日期卡（动态生成）+ 影片宣传卡 ---------- */
function zouRenderDateCard() {
  const d = new Date();
  const months = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  document.getElementById('zouDateDay').textContent = String(d.getDate()).padStart(2, '0');
  document.getElementById('zouDateMonth').textContent = months[d.getMonth()];
}

async function zouRenderFilmCard() {
  const res = await zouFetch('/api/zou/video/list?page=1&size=1');
  if (res.code !== 0 || !res.data.list.length) return;
  const v = res.data.list[0];
  document.getElementById('zouFilmImg').src = v.cover;
  document.getElementById('zouFilmTitle').textContent = v.title;
  document.getElementById('zouFilmCard').href = `detail.html?id=${v.id}`;
}

/* ---------- CTA 与权益项点击反馈 ---------- */
function zouBindVipCta() {
  document.getElementById('zouVipCta').addEventListener('click', () => zouToast('演示项目：续费功能即将上线'));
}

zouRenderVipUser();
zouRenderVipGrid('vip');
zouBindVipCardTabs();
zouBindVipSubtabs();
zouRenderDateCard();
zouRenderFilmCard();
zouBindVipCta();
