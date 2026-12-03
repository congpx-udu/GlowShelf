// Sinh icon PWA 192/512 (PNG) không cần thư viện ảnh: tự mã hoá PNG bằng zlib.
// Thiết kế: nền hồng (#EC4899, màu primary) + chai/giọt sáng trắng ở giữa. Chạy: npm run gen:icons -w web
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [0xec, 0x48, 0x99];
const FG = [0xff, 0xf1, 0xf8];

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

/** Hình giọt serum: tròn dưới + đỉnh nhọn, toạ độ chuẩn hoá 0..1. Có 2 lớp: nền rộng an toàn cho maskable. */
function inDrop(x, y) {
  const cx = 0.5;
  const r = 0.2;
  const cy = 0.58;
  if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) return true;
  if (y >= 0.2 && y <= cy) {
    const half = (r * (y - 0.2)) / (cy - 0.2);
    return Math.abs(x - cx) <= half;
  }
  return false;
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let j = 0; j < size; j++) {
    raw[j * (size * 3 + 1)] = 0;
    for (let i = 0; i < size; i++) {
      // 3x3 supersampling cho cạnh mượt.
      let hit = 0;
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) hit += inDrop((i + (sx + 0.5) / 3) / size, (j + (sy + 0.5) / 3) / size) ? 1 : 0;
      const a = hit / 9;
      const o = j * (size * 3 + 1) + 1 + i * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(BG[k] * (1 - a) + FG[k] * a);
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

mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
for (const size of [192, 512]) {
  writeFileSync(new URL(`../public/icons/icon-${size}.png`, import.meta.url), png(size));
}
console.log('Đã tạo web/public/icons/icon-192.png và icon-512.png');
