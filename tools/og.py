# OG 이미지(1200x630) 생성: python3 tools/og.py → public/og.png
import math, random
from PIL import Image, ImageDraw, ImageFont
W, H = 1200, 630
im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
for y in range(H):  # 하늘 그라데이션
    t = y / H; c = [int(a + (b - a) * t) for a, b in zip((159, 198, 221), (244, 231, 211))]
    d.line([(0, y), (W, y)], fill=tuple(c))
d.ellipse((960, 70, 1060, 170), fill='#ffd36b')
def ridge(col, base, amp, f, ph):
    pts = [(0, H)] + [(x, base - abs(math.sin(x * f + ph)) * amp - math.sin(x * f * 2.3) * amp * .3) for x in range(0, W + 8, 8)] + [(W, H)]
    d.polygon(pts, fill=col)
ridge('#9db4bf', 330, 120, .004, 1); ridge('#6f9478', 410, 90, .006, 2); ridge('#3f5e45', 500, 60, .009, 3)
random.seed(3)
for i in range(26):
    x = i * 48 + random.randint(-10, 10); y = 560 + (i % 3) * 18; hgt = 90 + (i % 4) * 22
    d.polygon([(x, y - hgt), (x - 28, y + 20), (x + 28, y + 20)], fill='#26402d')
# 오두막
cx, cy = 880, 470
d.rectangle((cx - 80, cy, cx + 80, cy + 90), fill='#B9834F'); d.polygon([(cx - 100, cy + 4), (cx, cy - 70), (cx + 100, cy + 4)], fill='#7a4f2b')
d.rectangle((cx - 18, cy + 40, cx + 18, cy + 90), fill='#3a2e25'); d.rectangle((cx + 35, cy + 22, cx + 65, cy + 50), fill='#ffd98a')
d.rectangle((cx + 40, cy - 60, cx + 58, cy - 20), fill='#6b4426')
F = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
big = ImageFont.truetype(F, 104, index=1); mid = ImageFont.truetype(F, 40, index=1); sm = ImageFont.truetype(F, 28, index=1)
panel = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pd = ImageDraw.Draw(panel)
pd.rounded_rectangle((60, 70, 720, 380), 36, fill=(255, 248, 238, 225)); im.paste(panel, (0, 0), panel)
d.text((100, 95), '하이크하우스', font=big, fill='#3a2e25')
d.text((104, 235), '산악회·등산 크루의 작은 산장', font=mid, fill='#3f5e45')
d.text((104, 300), '100대 명산 스탬프 · 가상 산행 · 오두막 꾸미기', font=sm, fill='#5d4b3c')
d.text((W - 330, H - 52), 'hike.aurcean.com', font=sm, fill='#fff8ee')
im.save('public/og.png', optimize=True)
