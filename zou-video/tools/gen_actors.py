# -*- coding: utf-8 -*-
# 文件名：gen_actors.py
# 作者：邹欣茹  学号：24002120217
# 时间：2026-12-02
# 说明：详情页演员头像生成脚本 —— 用 PIL 生成 8 张无文字的纯色渐变人物剪影图
#       （images/actor1.jpg ~ actor8.jpg），用于详情页横向演员卡
# 用法：python tools/gen_actors.py（在项目根目录执行）

import os
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'images')

# 8 组配色（顶部色, 底部色, 剪影色）
PALETTES = [
    ((255, 190, 140), (230, 120, 60), (60, 30, 20)),     # 暖橙
    ((150, 200, 255), (70, 130, 220), (15, 35, 70)),     # 蓝
    ((190, 230, 190), (90, 170, 120), (20, 50, 40)),     # 绿
    ((240, 190, 220), (190, 110, 170), (60, 20, 50)),    # 粉紫
    ((250, 220, 150), (220, 170, 60), (60, 45, 15)),     # 金黄
    ((180, 220, 235), (100, 170, 200), (25, 55, 65)),    # 青蓝
    ((225, 185, 255), (160, 110, 220), (45, 25, 70)),    # 紫
    ((255, 170, 160), (225, 100, 95), (70, 20, 20)),     # 珊瑚红
]

SIZE = 300


def gen_one(idx, top, bottom, sil):
    """生成一张：线性渐变背景 + 头部圆形/肩部椭圆深色剪影的头像图"""
    img = Image.new('RGB', (SIZE, SIZE))
    d = ImageDraw.Draw(img)
    # 竖向线性渐变
    for y in range(SIZE):
        t = y / (SIZE - 1)
        r = int(top[0] + (bottom[0] - top[0]) * t)
        g = int(top[1] + (bottom[1] - top[1]) * t)
        b = int(top[2] + (bottom[2] - top[2]) * t)
        d.line([(0, y), (SIZE, y)], fill=(r, g, b))
    # 人物剪影：头部圆 + 肩部椭圆 + 轻微错位双椭圆营造立体感
    cx = SIZE // 2
    head_r = 52
    d.ellipse([cx - head_r, 62, cx + head_r, 62 + head_r * 2], fill=sil)         # 头
    d.ellipse([cx - 118, 185, cx + 118, 185 + 150], fill=sil)                    # 肩
    # 高光弧（左侧浅色月牙，增加层次）
    hl = tuple(min(255, c + 28) for c in sil)
    d.ellipse([cx - head_r + 12, 74, cx + 4, 130], fill=hl)
    path = os.path.join(OUT_DIR, f'actor{idx + 1}.jpg')
    img.save(path, 'JPEG', quality=90)
    return path


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for i, (top, bottom, sil) in enumerate(PALETTES):
        p = gen_one(i, top, bottom, sil)
        print('生成:', p)


if __name__ == '__main__':
    main()
