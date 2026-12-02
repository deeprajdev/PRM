// Draws og-image.png (1200x630): dark background with the large PRM icon in the centre.
// No dependencies. Usage: node tools/make-og.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function inRoundRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const pulse = [[0.17, 0.30], [0.36, 0.30], [0.43, 0.17], [0.52, 0.42], [0.60, 0.30], [0.83, 0.30]];
const BG = hex('#0B0B0C');
// Colour of the icon at unit coords (x, y), or null outside the icon.
function iconAt(x, y) {
  let c = null;
  if (inRoundRect(x, y, 0.02, 0.02, 0.98, 0.98, 0.22)) c = hex('#161819'); // slightly lighter tile so it reads on the dark background
  if (inRoundRect(x, y, 0.17, 0.50, 0.47, 0.84, 0.07)) c = hex('#FFD84A');
  if (inRoundRect(x, y, 0.53, 0.50, 0.83, 0.84, 0.07)) c = hex('#6EE7B7');
  for (let i = 0; i < pulse.length - 1; i++) {
    if (distToSeg(x, y, ...pulse[i], ...pulse[i + 1]) < 0.035) c = hex('#E7E9EA');
  }
  return c;
}

const W = 1200, H = 630, ICON = 460;
const ox = (W - ICON) / 2, oy = (H - ICON) / 2;
const out = Buffer.alloc(W * H * 4);
const ss = 3;
for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
  let r = 0, g = 0, b = 0;
  for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
    const ux = (px + (sx + 0.5) / ss - ox) / ICON, uy = (py + (sy + 0.5) / ss - oy) / ICON;
    const c = iconAt(ux, uy) || BG;
    r += c[0]; g += c[1]; b += c[2];
  }
  const i = (py * W + px) * 4, n = ss * ss;
  out[i] = r / n; out[i + 1] = g / n; out[i + 2] = b / n; out[i + 3] = 255;
}
fs.writeFileSync(path.join(__dirname, '..', 'og-image.png'), png(W, H, out));
console.log('og-image.png written');
