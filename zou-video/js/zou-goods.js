/**
 * 文件名：zou-goods.js
 * 作者：邹欣茹  学号：24002120217
 * 时间：2026-12-02
 * 说明：好物页脚本 —— 本地商品数组（12 件，名称结合影片）、分类 chips 过滤、
 *       banner 内嵌三列商品卡、2×2 商品网格、排序 tab（推荐/最新/销量）重渲染
 */
'use strict';

/* ---------- 本地商品数据（图片全部复用本地 cover/banner 图） ---------- */
const zouGoodsList = [
  { id: 1, name: '现在就出发3 亚克力扭蛋挂件', desc: '官方正版周边', price: 39, sales: 5200, isNew: 3, cat: '现在就出', img: 'images/banner2.jpg' },
  { id: 2, name: '出发3同款 动物城系列盲盒', desc: '整盒端售', price: 712, sales: 8600, isNew: 2, cat: '现在就出', img: 'images/cover10.jpg' },
  { id: 3, name: 'DIY 限定收藏礼卡', desc: '付邮免费领', price: 0, sales: 12000, isNew: 5, cat: '京城奇探', img: 'images/cover5.jpg' },
  { id: 4, name: '毛绒拍拍灯 尬宝同款', desc: '午睡伴侣', price: 129, sales: 3400, isNew: 1, cat: '现在就出', img: 'images/cover9.jpg' },
  { id: 5, name: '繁花同款礼盒', desc: '致敬经典 年度剧集', price: 199, sales: 2100, isNew: 4, cat: '主角', img: 'images/cover3.jpg' },
  { id: 6, name: '兰香如故收藏票根', desc: 'DIY 专属回忆', price: 25, sales: 6800, isNew: 6, cat: '主角', img: 'images/cover6.jpg' },
  { id: 7, name: '古乐风华录收藏卡', desc: '抽卡必中', price: 45, sales: 9500, isNew: 2, cat: '主角', img: 'images/cover2.jpg' },
  { id: 8, name: '抽斩神手机支架', desc: '追剧神器', price: 59, sales: 4300, isNew: 7, cat: '吴邪私家', img: 'images/cover15.jpg' },
  { id: 9, name: '抽过火赢主创签名', desc: '限量 500 份', price: 89, sales: 1500, isNew: 8, cat: '吴邪私家', img: 'images/cover18.jpg' },
  { id: 10, name: '京城奇探 剧本杀套装', desc: '在家就能玩', price: 168, sales: 2600, isNew: 3, cat: '京城奇探', img: 'images/cover12.jpg' },
  { id: 11, name: '尚公主 同款发簪', desc: '古风手工款', price: 99, sales: 7300, isNew: 4, cat: '全部', img: 'images/cover8.jpg' },
  { id: 12, name: '一念永恒 手办立牌', desc: '动漫周边', price: 139, sales: 5200, isNew: 5, cat: '全部', img: 'images/cover20.jpg' }
];

/* ---------- 分类 chips（推荐高亮黑底，其余彩色渐变） ---------- */
const zouGoodsCats = [
  { key: '推荐', cls: 'zou-goods-chip--dark' },
  { key: '京城奇探', cls: 'zou-goods-chip--red' },
  { key: '现在就出', cls: 'zou-goods-chip--orange' },
  { key: '吴邪私家', cls: 'zou-goods-chip--blue' },
  { key: '主角', cls: 'zou-goods-chip--gold' },
  { key: '全部', cls: 'zou-goods-chip--plain' }
];

let zouGoodsCat = '推荐';
let zouGoodsSort = 'rec';

function zouGoodsFilter() {
  let arr = zouGoodsCat === '推荐' || zouGoodsCat === '全部'
    ? [...zouGoodsList]
    : zouGoodsList.filter(g => g.cat === zouGoodsCat || g.cat === '全部');
  if (zouGoodsSort === 'new') arr.sort((a, b) => b.isNew - a.isNew);
  if (zouGoodsSort === 'sales') arr.sort((a, b) => b.sales - a.sales);
  return arr;
}

/* ---------- 渲染：banner 三列卡 / 2×2 网格 / 全部商品三列 ---------- */
function zouGoodsCard3(g) {
  return `
  <div class="zou-goods-promo__item">
    <img src="${g.img}" alt="${g.name}" loading="lazy">
    <div class="zou-goods-promo__name">${g.name.length > 6 ? g.name.slice(0, 6) : g.name}</div>
    <div class="zou-goods-promo__price">¥${g.price}</div>
  </div>`;
}

function zouRenderGoods() {
  const arr = zouGoodsFilter();
  // banner 内嵌三列卡：取排序后前 3
  document.getElementById('zouPromoGrid').innerHTML = arr.slice(0, 3).map(zouGoodsCard3).join('');
  // 2×2 网格：左侧名称+描述，右侧小图
  document.getElementById('zouGoodsGrid2').innerHTML = arr.slice(3, 7).map(g => `
    <div class="zou-goods-cell">
      <div><div class="zou-goods-cell__name">${g.name.length > 5 ? g.name.slice(0, 5) : g.name}</div>
      <div class="zou-goods-cell__desc">${g.desc}</div></div>
      <img class="zou-goods-cell__img" src="${g.img}" alt="${g.name}" loading="lazy">
    </div>`).join('');
  // 全部商品三列卡
  document.getElementById('zouGoodsGrid').innerHTML = arr.map(zouGoodsCard3).join('');
}

/* ---------- chips 过滤 + tabs 标签 + 排序绑定 ---------- */
function zouBindGoods() {
  const chipsBox = document.getElementById('zouGoodsChips');
  const tabsBox = document.getElementById('zouGoodsTabs');
  chipsBox.innerHTML = zouGoodsCats.map(c =>
    `<span class="zou-goods-chip ${c.cls}${c.key === zouGoodsCat ? ' zou-goods-chip--active' : ''}" data-cat="${c.key}">${c.key}</span>`).join('');
  tabsBox.innerHTML = zouGoodsCats.map(c =>
    `<span class="zou-goods-tab${c.key === zouGoodsCat ? ' zou-goods-tab--active' : ''}" data-cat="${c.key}">${c.key}</span>`).join('');

  chipsBox.querySelectorAll('.zou-goods-chip').forEach(el =>
    el.addEventListener('click', () => zouSwitchCat(el.dataset.cat)));
  tabsBox.querySelectorAll('.zou-goods-tab').forEach(el =>
    el.addEventListener('click', () => zouSwitchCat(el.dataset.cat)));

  document.querySelectorAll('.zou-goods-sort__item').forEach(el =>
    el.addEventListener('click', () => {
      document.querySelectorAll('.zou-goods-sort__item').forEach(x => x.classList.remove('zou-goods-sort__item--active'));
      el.classList.add('zou-goods-sort__item--active');
      zouGoodsSort = el.dataset.sort;
      zouRenderGoods();
    }));

  const cart = document.getElementById('zouCartBtn');
  if (cart) cart.addEventListener('click', () => zouToast('购物车是空的，快去逛逛好物吧'));
}

function zouSwitchCat(cat) {
  zouGoodsCat = cat;
  zouBindGoods();
  zouRenderGoods();
}

zouBindGoods();
zouRenderGoods();
