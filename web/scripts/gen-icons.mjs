// Sinh icon PWA / favicon (PNG) không cần thư viện ảnh: tự vẽ logo GlowShelf (Rose Noir) bằng hàm khoảng cách
// và tự mã hoá PNG bằng zlib. Chạy: npm run gen:icons -w web
//
// Logo (cùng hình với web/src/components/Logo.tsx và web/public/favicon.svg, hệ toạ độ 40x40):
//   gương vòm + chân đế (champagne #D4B483), chai nhỏ (hồng phấn #E3A8B5) + nắp champagne, lấp lánh hồng phấn.
// Nền #16101A (--color-background) với quầng mận rất nhẹ ở giữa.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [0x16, 0x10, 0x1a];
const GLOW = [0x2a, 0x1b, 0x2b];
const GOLD = [0xd4, 0xb4, 0x83];
const ROSE = [0xe3, 0xa8, 0xb5];

function crc32(buf) {
  let c;
  const table = Array.from({ length: 256 }, (_, n) => {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

// --- Hình học logo (toạ độ 40x40) ---
const HALF_STROKE = 1.2;
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function inArch(x, y) {
  // M8 36 V17 a12 12 0 0 1 24 0 v19  +  chân đế (5,36)-(35,36)
  let d = Math.min(distSeg(x, y, 8, 36, 8, 17), distSeg(x, y, 32, 17, 32, 36), distSeg(x, y, 5, 36, 35, 36));
  if (y <= 17) d = Math.min(d, Math.abs(Math.hypot(x - 20, y - 17) - 12));
  return d <= HALF_STROKE;
}
function inRoundRect(x, y, rx0, ry0, w, h, r) {
  const cx = Math.max(rx0 + r, Math.min(x, rx0 + w - r));
  const cy = Math.max(ry0 + r, Math.min(y, ry0 + h - r));
  return Math.hypot(x - cx, y - cy) <= r;
}
const SPARKLE = [
  [27, 9.5], [28, 12.1], [30.6, 13.1], [28, 14.1], [27, 16.7], [26, 14.1], [23.4, 13.1], [26, 12.1],
];
function inPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Màu lớp trên cùng tại (x, y) theo thứ tự vẽ của SVG, hoặc null nếu là nền. */
function markColor(x, y) {
  if (inPolygon(x, y, SPARKLE)) return ROSE;
  if (inRoundRect(x, y, 18, 18.5, 4, 3.5, 1)) return GOLD;
  if (inRoundRect(x, y, 16.5, 22, 7, 12, 2.2)) return ROSE;
  if (inArch(x, y)) return GOLD;
  return null;
}

// Khung bao của logo: x 3.8..36.2, y 3.8..37.2 -> tâm (20, 20.5), cao 33.4.
const MARK_CX = 20;
const MARK_CY = 20.5;
const MARK_H = 33.4;

/** PNG RGB vuông `size`, logo cao `fill` phần kích thước (maskable nhỏ hơn để nằm trong vùng an toàn 80%). */
function png(size, fill) {
  const scale = (fill * size) / MARK_H;
  const SS = 4;
  const row = size * 3 + 1;
  const raw = Buffer.alloc(row * size);
  for (let j = 0; j < size; j++) {
    raw[j * row] = 0;
    for (let i = 0; i < size; i++) {
      // Nền: quầng mận rất nhẹ ở giữa.
      const r = Math.hypot(i + 0.5 - size / 2, j + 0.5 - size * 0.46) / (size * 0.62);
      const g = Math.max(0, 1 - r) ** 1.6;
      const bg = BG.map((v, k) => v + (GLOW[k] - v) * g);
      const acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (i + (sx + 0.5) / SS - size / 2) / scale + MARK_CX;
          const y = (j + (sy + 0.5) / SS - size / 2) / scale + MARK_CY;
          const c = markColor(x, y) ?? bg;
          for (let k = 0; k < 3; k++) acc[k] += c[k];
        }
      }
      const o = j * row + 1 + i * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(acc[k] / (SS * SS));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
const files = [
  ['icon-192.png', 192, 0.64],
  ['icon-512.png', 512, 0.64],
  ['icon-maskable-192.png', 192, 0.5],
  ['icon-maskable-512.png', 512, 0.5],
  ['apple-touch-icon.png', 180, 0.6],
  ['favicon-32.png', 32, 0.84],
];
for (const [name, size, fill] of files) writeFileSync(new URL(name, out), png(size, fill));
console.log(`Đã tạo ${files.map(([n]) => n).join(', ')} trong web/public/icons/`);
