# -*- coding: utf-8 -*-
'''
文件名：gen_iconfont.py
作者：邹欣茹  学号：24002120217
时间：2026-12-02
说明：自制图标字体生成/扩充脚本 —— 在现有 fonts/zou-iconfont.ttf 基础上，
      以多边形绘制函数（1000 画布、y 向上、实心、顶点圆角化）新增 7 个字形：
      mic 麦克风 / cart 购物车 / settings 设置齿轮 / scan 扫码 / mail 信封 /
      wallet 钱包 / game 游戏手柄；
      同时为既有 19 个字形补齐 CSS content 使用的 U+E000 系列码位映射
      （修复原字体仅映射 U+E600 导致页面图标无法渲染的问题），
      重写 fonts/zou-iconfont.css（既有 19 个类名保持不变，仅追加新类），
      并用 PIL 渲染预览图 tools/icon_preview.png 供人工核对。
运行：python tools/gen_iconfont.py
'''
import math
import os

from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_PATH = os.path.join(ROOT, 'fonts', 'zou-iconfont.ttf')
CSS_PATH = os.path.join(ROOT, 'fonts', 'zou-iconfont.css')
PREVIEW_PATH = os.path.join(ROOT, 'tools', 'icon_preview.png')

BASE_CODE = 0xE000   # CSS content 码位起点（\e000..\e012，既有 19 个类名沿用）
ALT_CODE = 0xE600    # 原字体映射码位起点（\e600..\e612，保留兼容）

# 新增图标：（类名后缀，码位序号，绘制函数）—— 依次 \e013..\e019
NEW_ICONS = []


def zou_icon(suffix):
  '''注册装饰器：把绘制函数按类名后缀登记进 NEW_ICONS'''
  def deco(fn):
    NEW_ICONS.append((suffix, fn))
    return fn
  return deco


# ---------------- 绘制基础件（与既有字形同风格：实心、圆角、y 向上） ----------------

def zou_signed_area(pts):
  '''鞋带公式有向面积：>0 为逆时针（y 向上坐标系）'''
  s = 0
  for i in range(len(pts)):
    x1, y1 = pts[i]
    x2, y2 = pts[(i + 1) % len(pts)]
    s += x1 * y2 - x2 * y1
  return s / 2


def zou_direct(pts, clockwise=True):
  '''统一轮廓方向：TrueType 外轮廓顺时针、内孔逆时针'''
  return pts if (zou_signed_area(pts) < 0) == clockwise else list(reversed(pts))


def zou_polar(cx, cy, r, deg):
  a = math.radians(deg)
  return (cx + r * math.cos(a), cy + r * math.sin(a))


def zou_emit_rounded(pen, pts, r):
  '''多边形顶点圆角化：每个角以原顶点为控制点做二次贝塞尔过渡'''
  n = len(pts)
  segs = []
  for i in range(n):
    p = pts[i]
    prev = pts[(i - 1) % n]
    nxt = pts[(i + 1) % n]
    d1 = (prev[0] - p[0], prev[1] - p[1])
    d2 = (nxt[0] - p[0], nxt[1] - p[1])
    l1 = math.hypot(*d1) or 1
    l2 = math.hypot(*d2) or 1
    rr = min(r, l1 / 2, l2 / 2)
    a = (p[0] + d1[0] / l1 * rr, p[1] + d1[1] / l1 * rr)
    b = (p[0] + d2[0] / l2 * rr, p[1] + d2[1] / l2 * rr)
    segs.append((a, p, b))
  pen.moveTo(segs[0][0])
  for i in range(n):
    a, p, b = segs[i]
    if i > 0:
      pen.lineTo(a)
    pen.qCurveTo(p, b)
  pen.closePath()


def zou_rect(pen, x0, y0, x1, y1, r, clockwise=True):
  '''圆角矩形'''
  pts = zou_direct([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], clockwise)
  zou_emit_rounded(pen, pts, r)


def zou_poly(pen, pts, r, clockwise=True):
  '''圆角多边形'''
  zou_emit_rounded(pen, zou_direct(pts, clockwise), r)


def zou_circle(pen, cx, cy, r, clockwise=True, segs=8):
  '''整圆：on-curve 每 45° 一个，off-curve 在角平分线方向 r/cos(22.5°)'''
  step = 2 * math.pi / segs
  k = 1 / math.cos(step / 2)
  if clockwise:
    angles = [2 * math.pi - i * step for i in range(segs + 1)]
  else:
    angles = [i * step for i in range(segs + 1)]
  pen.moveTo(zou_polar(cx, cy, r, math.degrees(angles[0])))
  for i in range(segs):
    mid = (angles[i] + angles[i + 1]) / 2
    pen.qCurveTo(zou_polar(cx, cy, r * k, math.degrees(mid)),
                 zou_polar(cx, cy, r, math.degrees(angles[i + 1])))
  pen.closePath()


def zou_arc(pen, cx, cy, r, a0_deg, a1_deg):
  '''沿圆弧追加 qCurveTo（每段 ≤45°，调用前需 moveTo/lineTo 到弧起点）'''
  a0 = math.radians(a0_deg)
  a1 = math.radians(a1_deg)
  steps = max(1, int(math.ceil(abs(a1_deg - a0_deg) / 45)))
  step = (a1 - a0) / steps
  k = 1 / math.cos(abs(step) / 2)
  for i in range(steps):
    s0 = a0 + step * i
    s1 = s0 + step
    mid = (s0 + s1) / 2
    pen.qCurveTo((cx + r * k * math.cos(mid), cy + r * k * math.sin(mid)),
                 (cx + r * math.cos(s1), cy + r * math.sin(s1)))


# ---------------- 7 个新图标绘制 ----------------

@zou_icon('mic')
def zou_draw_mic(pen):
  '''麦克风：胶囊话筒身 + U 形支架（半圆环单轮廓）+ 话筒杆 + 底座'''
  zou_rect(pen, 330, 430, 670, 910, 170)          # 话筒身（竖向胶囊）
  cx, cy, r1, r2 = 500, 640, 280, 150
  pen.moveTo((cx + r1, cy))
  zou_arc(pen, cx, cy, r1, 0, -180)               # 外弧经底部到左侧
  pen.lineTo((cx - r2, cy))
  zou_arc(pen, cx, cy, r2, 180, 0)                # 内弧经底部回到右侧
  pen.closePath()
  zou_rect(pen, 455, 160, 545, 400, 45)           # 话筒杆（连接支架与底座）
  zou_rect(pen, 300, 100, 700, 180, 40)           # 底座


@zou_icon('cart')
def zou_draw_cart(pen):
  '''购物车：斜把手 + 梯形车篮 + 两只实心圆轮'''
  zou_poly(pen, [(185, 925), (425, 785), (335, 695), (95, 835)], 40)      # 把手斜杆
  zou_poly(pen, [(300, 780), (890, 780), (830, 500), (370, 500)], 55)     # 车篮
  zou_circle(pen, 410, 330, 75)                   # 左轮
  zou_circle(pen, 770, 330, 75)                   # 右轮


@zou_icon('settings')
def zou_draw_settings(pen):
  '''设置齿轮：8 齿圆齿轮（16 点交替齿顶/齿谷）+ 中孔镂空'''
  cx, cy = 500, 500
  pts = []
  for k in range(8):
    pts.append(zou_polar(cx, cy, 430, k * 45))
    pts.append(zou_polar(cx, cy, 320, k * 45 + 22.5))
  zou_poly(pen, pts, 48)
  zou_circle(pen, cx, cy, 150, clockwise=False)   # 中孔（逆时针）


@zou_icon('scan')
def zou_draw_scan(pen):
  '''扫码：取景框四角 L 形粗框 + 中部横线'''
  zou_poly(pen, [(130, 640), (130, 880), (370, 880), (370, 780), (230, 780), (230, 640)], 45)
  zou_poly(pen, [(630, 880), (870, 880), (870, 640), (770, 640), (770, 780), (630, 780)], 45)
  zou_poly(pen, [(130, 360), (130, 120), (370, 120), (370, 220), (230, 220), (230, 360)], 45)
  zou_poly(pen, [(870, 360), (870, 120), (630, 120), (630, 220), (770, 220), (770, 360)], 45)
  zou_rect(pen, 200, 450, 800, 550, 50)           # 扫描线


@zou_icon('mail')
def zou_draw_mail(pen):
  '''信封：圆角信封主体 + V 形封口折线（镂空）'''
  zou_rect(pen, 110, 240, 890, 760, 70)
  chevron = [(180, 690), (500, 440), (820, 690), (820, 570), (500, 320), (180, 570)]
  zou_poly(pen, chevron, 30, clockwise=False)     # 折线镂空（逆时针内孔）


@zou_icon('wallet')
def zou_draw_wallet(pen):
  '''钱包：顶部露出卡片 + 钱包主体 + 币槽/纽扣镂空'''
  zou_rect(pen, 240, 130, 760, 270, 40)           # 露出的卡
  zou_rect(pen, 110, 230, 890, 790, 80)           # 钱包主体
  zou_rect(pen, 280, 620, 720, 710, 45, clockwise=False)   # 币槽（镂空）
  zou_circle(pen, 640, 430, 75, clockwise=False)  # 纽扣（镂空）


@zou_icon('game')
def zou_draw_game(pen):
  '''游戏手柄：横向圆身 + 十字键镂空 + 双按键镂空'''
  zou_rect(pen, 90, 260, 910, 740, 200)
  cx, cy, l, w = 330, 500, 120, 48
  cross = [(cx - w, cy + l), (cx + w, cy + l), (cx + w, cy + w), (cx + l, cy + w),
           (cx + l, cy - w), (cx + w, cy - w), (cx + w, cy - l), (cx - w, cy - l),
           (cx - w, cy - w), (cx - l, cy - w), (cx - l, cy + w), (cx - w, cy + w)]
  zou_poly(pen, cross, 22, clockwise=False)       # 十字键（镂空）
  zou_circle(pen, 660, 600, 62, clockwise=False)  # 按键 A（镂空）
  zou_circle(pen, 780, 430, 62, clockwise=False)  # 按键 B（镂空）


def zou_build_glyph(drawer, glyf):
  '''录制绘制轨迹 → 复放得到字形与真实包围盒'''
  rec = RecordingPen()
  drawer(rec)
  bp = BoundsPen(None)
  rec.replay(bp)
  pen = TTGlyphPen(glyf)
  rec.replay(pen)
  return pen.glyph(), bp.bounds


def zou_update_font():
  font = TTFont(FONT_PATH)
  glyph_order = list(font.getGlyphOrder())   # 独立副本，避免与 glyf 表内部列表共享引用
  glyf = font['glyf']
  hmtx = font['hmtx']
  added = []
  for suffix, drawer in NEW_ICONS:
    name = 'zou_icon_' + suffix
    if name not in glyph_order:
      glyph, bounds = zou_build_glyph(drawer, glyf)
      glyf[name] = glyph                     # __setitem__ 会自动登记进 glyf 内部顺序
      hmtx[name] = (1000, int(bounds[0]))    # 步进与既有字形一致，lsb 取真实包围盒
      glyph_order.append(name)
      added.append('%s bbox=%s' % (name, tuple(int(v) for v in bounds)))
  font.setGlyphOrder(glyph_order)
  glyf.glyphOrder = glyph_order  # 统一指向最终顺序，保证编译校验一致

  # cmap：既有 19 个字形补齐 \e000 系列映射；新字形 \e000 与 \e600 双系列都映射
  base_names = [font.getBestCmap()[ALT_CODE + i] for i in range(19)]
  for table in font['cmap'].tables:
    for i, name in enumerate(base_names):
      table.cmap[BASE_CODE + i] = name
    for idx, (suffix, _d) in enumerate(NEW_ICONS):
      table.cmap[BASE_CODE + 19 + idx] = 'zou_icon_' + suffix
      table.cmap[ALT_CODE + 19 + idx] = 'zou_icon_' + suffix
  font.save(FONT_PATH)
  return added, base_names


def zou_update_css():
  with open(CSS_PATH, 'r', encoding='utf-8') as fp:
    lines = fp.read().rstrip('\n').split('\n')
  keep = [l for l in lines if not any(('zou-icon-%s:' % s) in l for s, _d in NEW_ICONS)]
  for idx, (suffix, _d) in enumerate(NEW_ICONS):
    keep.append('.zou-icon-%s:before { content: \'\\%04x\'; }' % (suffix, BASE_CODE + 19 + idx))
  with open(CSS_PATH, 'w', encoding='utf-8') as fp:
    fp.write('\n'.join(keep) + '\n')


def zou_render_preview(total):
  '''用 PIL 按字体渲染全部图标网格预览图（同时验证 E000 系列映射可用）'''
  cols = 6
  rows = math.ceil(total / cols)
  cell_w, cell_h = 170, 150
  img = Image.new('RGB', (cols * cell_w, rows * cell_h), 'white')
  draw = ImageDraw.Draw(img)
  try:
    label_font = ImageFont.load_default(size=13)
  except TypeError:
    label_font = ImageFont.load_default()
  icon_font = ImageFont.truetype(FONT_PATH, 92)
  for i in range(total):
    cx = (i % cols) * cell_w + cell_w / 2
    cy = (i // cols) * cell_h
    draw.text((cx, cy + 62), chr(BASE_CODE + i), font=icon_font, fill=(40, 40, 40), anchor='mm')
    draw.text((cx, cy + 126), 'e%03x' % (BASE_CODE + i), font=label_font,
              fill=(130, 130, 130), anchor='mm')
  img.save(PREVIEW_PATH)


def main():
  added, base_names = zou_update_font()
  zou_update_css()
  total = 19 + len(NEW_ICONS)
  zou_render_preview(total)
  print('glyphs total:', total)
  print('base classes :', ', '.join(n.replace('zou_icon_', '') for n in base_names))
  for line in added:
    print('added        :', line)
  print('css updated  :', CSS_PATH)
  print('preview saved:', PREVIEW_PATH)


if __name__ == '__main__':
  main()
