/**
 * 文件名：zou-login.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-11-27（2026-12-02 适配 2026 版浅色登录页：协议校验、装饰按钮交互）
 * 说明：登录页脚本 —— canvas 图形验证码（高阶功能）、正则表单校验、
 *       登录接口调用与 token 保持（localStorage）、协议勾选拦截
 */
'use strict';

/* ---------- canvas 图形验证码（动画：canvas 绘制，浅色底适配） ---------- */
const zouCaptcha = {
  text: '',
  chars: 'ABCDEFGHJKLMNPQRSTUVWXY345678',
  canvas: document.getElementById('zouCaptchaCanvas'),
  refresh() {
    this.text = Array.from({ length: 4 }, () => this.chars[Math.floor(Math.random() * this.chars.length)]).join('');
    const ctx = this.canvas.getContext('2d');
    const { width: w, height: h } = this.canvas;
    // 浅色背景 + 深色噪点
    ctx.fillStyle = '#eef0f4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(20,28,46,${Math.random() * 0.18})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // 干扰线
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255,127,41,${0.3 + Math.random() * 0.25})`;
      ctx.beginPath();
      ctx.moveTo(0, Math.random() * h);
      ctx.lineTo(w, Math.random() * h);
      ctx.stroke();
    }
    // 字符（旋转 + 变色）
    this.text.split('').forEach((ch, i) => {
      ctx.save();
      ctx.translate(16 + i * 24, h / 2);
      ctx.rotate((Math.random() - 0.5) * 0.5);
      ctx.font = `bold 22px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ['#ff7f29', '#4f7cf0', '#2bb673', '#333a4a'][i % 4];
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
  },
  check(input) { return input.toUpperCase() === this.text.toUpperCase(); }
};
zouCaptcha.refresh();
zouCaptcha.canvas.addEventListener('click', () => zouCaptcha.refresh());

/* ---------- 协议勾选（未勾选点击登录时 toast 拦截） ---------- */
let zouAgreed = false;
const zouAgreeRadio = document.getElementById('zouAgreeRadio');
zouAgreeRadio.addEventListener('click', () => {
  zouAgreed = !zouAgreed;
  zouAgreeRadio.classList.toggle('zou-on', zouAgreed);
});
document.getElementById('zouAgreeSvc').addEventListener('click', e => { e.stopPropagation(); zouToast('《用户服务协议》演示文本'); });
document.getElementById('zouAgreePri').addEventListener('click', e => { e.stopPropagation(); zouToast('《隐私保护指引》演示文本'); });

/* ---------- 装饰登录方式：仅演示提示 ---------- */
document.getElementById('zouWechatBtn').addEventListener('click', () => zouToast('演示站点请使用账号登录'));
document.getElementById('zouQqBtn').addEventListener('click', () => zouToast('演示站点请使用账号登录'));
document.getElementById('zouWayScan').addEventListener('click', () => zouToast('演示站点请使用账号登录'));
document.getElementById('zouWayPhone').addEventListener('click', () => zouToast('演示站点请使用账号登录'));

/* ---------- 密码可见切换 ---------- */
document.getElementById('zouLoginEye').addEventListener('click', () => {
  const pwd = document.getElementById('zouLoginPwd');
  pwd.type = pwd.type === 'password' ? 'text' : 'password';
});

/* ---------- 表单校验 + 登录提交 ---------- */
function zouSetErr(id, msg) { document.getElementById(id).textContent = msg || ''; }

document.getElementById('zouLoginBtn').addEventListener('click', async () => {
  // 协议拦截：未勾选先提示（保留原有校验逻辑链）
  if (!zouAgreed) {
    zouToast('请先同意《用户服务协议》及隐私保护指引');
    return;
  }
  const name = document.getElementById('zouLoginName').value.trim();
  const pwd = document.getElementById('zouLoginPwd').value;
  const cap = document.getElementById('zouLoginCaptcha').value.trim();
  let ok = true;
  // 用户名校验：4~16 位字母开头
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(name)) {
    zouSetErr('zouLoginNameErr', '用户名须为 4~16 位、字母开头'); ok = false;
  } else zouSetErr('zouLoginNameErr');
  // 密码校验：至少 6 位
  if (pwd.length < 6) {
    zouSetErr('zouLoginPwdErr', '密码至少 6 位'); ok = false;
  } else zouSetErr('zouLoginPwdErr');
  // 验证码校验
  if (!cap) {
    zouSetErr('zouLoginCaptchaErr', '请输入验证码'); ok = false;
  } else if (!zouCaptcha.check(cap)) {
    zouSetErr('zouLoginCaptchaErr', '验证码不正确'); zouCaptcha.refresh(); ok = false;
  } else zouSetErr('zouLoginCaptchaErr');
  if (!ok) return;

  const btn = document.getElementById('zouLoginBtn');
  btn.classList.add('zou-btn--disabled');
  const res = await zouFetch('/api/zou/user/login', {
    method: 'POST',
    body: JSON.stringify({ username: name, password: pwd })
  });
  btn.classList.remove('zou-btn--disabled');
  if (res.code !== 0) { zouCaptcha.refresh(); return zouToast(res.message); }
  // 登录态保持：token + 用户信息写入 localStorage
  localStorage.setItem('zou_token', res.data.token);
  localStorage.setItem('zou_user', JSON.stringify({
    id: res.data.id, username: res.data.username,
    nickname: res.data.nickname, avatar: res.data.avatar, role: res.data.role
  }));
  zouToast('登录成功，欢迎回来~');
  /* 登录后进入主页面；若从被门禁拦截的页面跳来，则回跳原页面 */
  const back = sessionStorage.getItem('zou_back');
  sessionStorage.removeItem('zou_back');
  setTimeout(() => { location.href = back || 'index.html'; }, 700);
});
