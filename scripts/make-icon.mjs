/**
 * Generate PM workbench brand icons: multi-size .ico + PNG masters.
 * Prefer Python Pillow + png-to-ico; fall back to Playwright SVG screenshot.
 */
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const build = path.join(root, 'build');
const assets = path.join(root, 'electron', 'assets');
const pub = path.join(root, 'public');
fs.mkdirSync(build, { recursive: true });
fs.mkdirSync(assets, { recursive: true });
fs.mkdirSync(pub, { recursive: true });

const py = `
from PIL import Image, ImageDraw, ImageFilter
import os, shutil
SIZE = 1024
img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
shadow = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle((48, 56, 976, 984), radius=220, fill=(15, 18, 40, 90))
shadow = shadow.filter(ImageFilter.GaussianBlur(28))
img = Image.alpha_composite(img, shadow)
d = ImageDraw.Draw(img)
for i in range(128):
    t = i / 127
    r = int(91 + (124 - 91) * t); g = int(108 + (92 - 108) * t); b = 240
    y0 = 40 + int(944 * t); y1 = 40 + int(944 * (t + 1 / 127)) + 1
    d.rounded_rectangle((40, y0, 984, min(984, y1)), radius=210, fill=(r, g, b, 255))
mask = Image.new('L', (SIZE, SIZE), 0)
ImageDraw.Draw(mask).rounded_rectangle((40, 40, 984, 984), radius=210, fill=255)
base = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
base.paste(img, (0, 0), mask); img = base; d = ImageDraw.Draw(img)
d.rounded_rectangle((210, 230, 320, 720), radius=36, fill=(255, 255, 255, 245))
d.polygon([(280, 230), (320, 230), (320, 270)], fill=(200, 210, 245, 255))
for i, w in enumerate([150, 130, 140, 110, 125]):
    y = 340 + i * 52
    d.rounded_rectangle((240, y, 240 + w, y + 18), radius=9, fill=(124, 140, 255, 200))
nodes = [(620, 340), (760, 280), (860, 380), (700, 480), (820, 560), (640, 620)]
for a, b in [(0,1),(1,2),(0,3),(3,4),(2,4),(3,5),(4,5),(1,3)]:
    d.line([nodes[a], nodes[b]], fill=(255, 255, 255, 180), width=8)
for i, (x, y) in enumerate(nodes):
    r = 28 if i != 3 else 34
    d.ellipse((x-r, y-r, x+r, y+r), fill=(255, 255, 255, 255))
    d.ellipse((x-r+8, y-r+8, x+r-8, y+r-8), fill=(91, 108, 240, 255) if i != 3 else (124, 92, 240, 255))
d.ellipse((300, 640, 380, 720), fill=(91, 108, 240, 255))
d.ellipse((312, 652, 368, 708), fill=(255, 255, 255, 255))
img.save('build/icon-1024.png')
img.resize((512, 512), Image.Resampling.LANCZOS).save('build/icon.png')
for s in [16, 24, 32, 48, 64, 128, 256]:
    img.resize((s, s), Image.Resampling.LANCZOS).save(f'build/icon-{s}.png')
img.resize((256, 256), Image.Resampling.LANCZOS).save('electron/assets/icon.png')
img.resize((256, 256), Image.Resampling.LANCZOS).save('electron/assets/icon-256.png')
shutil.copy('build/icon.png', 'public/icon.png')
print('png ok')
`
r = spawnSync('python3', ['-c', py], cwd: root, encoding: 'utf8');
if (r.status) { console.error(r.stderr || r.stdout); process.exit(1); }
console.log(r.stdout.trim());

const pngToIco = (await import('png-to-ico')).default;
const buf = await pngToIco([16, 24, 32, 48, 64, 128, 256].map((s) => path.join(build, `icon-${s}.png`)));
fs.writeFileSync(path.join(build, 'icon.ico'), buf);
fs.copyFileSync(path.join(build, 'icon.ico'), path.join(assets, 'icon.ico'));
console.log('icon.ico', buf.length, 'bytes (7 sizes)');
