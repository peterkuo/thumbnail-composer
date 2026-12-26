// Original icon for Thumbnail Composer: 16:9 frame, portrait cutout rim, headline bar.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(dst, src, a) {
  if (a <= 0) return dst;
  if (a >= 1) return src;
  const inv = 1 - a;
  return [
    Math.round(dst[0] * inv + src[0] * a),
    Math.round(dst[1] * inv + src[1] * a),
    Math.round(dst[2] * inv + src[2] * a)
  ];
}

function sdfRoundBox(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function smooth(edge, dist) {
  const t = Math.max(0, Math.min(1, 0.5 - dist / edge));
  return t;
}

const BG_TOP = [36, 61, 52];
const BG_BOT = [22, 36, 31];
const FRAME_BG = [26, 33, 38];
const FRAME_BORDER = [244, 242, 236];
const GOLD = [245, 196, 81];
const WHITE = [250, 249, 245];
const SIL = [52, 74, 68];

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const aa = Math.max(1.2, n * 0.008);
  for (let y = 0; y < n; y++) {
    const v = (y + 0.5) / n;
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      let col = blend(BG_TOP, BG_BOT, v);

      // 16:9 card outer frame
      const frameDist = sdfRoundBox(u, v, 0.5, 0.5, 0.37, 0.23, 0.045);
      const borderMask = smooth(aa / n, frameDist - 0.018);
      const innerMask = smooth(aa / n, frameDist);
      col = blend(col, FRAME_BORDER, borderMask);
      col = blend(col, FRAME_BG, innerMask);

      if (innerMask > 0.01) {
        // Soft studio glow behind subject on right side
        const glowD = Math.hypot((u - 0.67) * 1.1, v - 0.52);
        const glowA = Math.max(0, 1 - glowD / 0.26);
        col = blend(col, GOLD, glowA * glowA * 0.42 * innerMask);

        // Subject rim outline (head + shoulders)
        const headD = Math.hypot(u - 0.67, v - 0.45) - 0.095;
        const bodyD = Math.hypot((u - 0.67) * 0.72, (v - 0.73) * 0.92) - 0.145;
        const figD = Math.min(headD, bodyD);
        const rimD = Math.abs(figD) - 0.012;
        col = blend(col, WHITE, smooth(aa / n, figD - 0.022) * innerMask);
        col = blend(col, SIL, smooth(aa / n, figD) * innerMask);
        if (rimD < 0 && figD > 0) col = blend(col, WHITE, 0.9 * innerMask);

        // Clip bottom of subject inside frame
        const clipMask = smooth(aa / n, frameDist);
        if (clipMask < 1) {
          col = blend(blend(BG_TOP, BG_BOT, v), col, clipMask);
        }

        // Bold left headline bars + gold accent pill
        const pillD = sdfRoundBox(u, v, 0.275, 0.38, 0.085, 0.032, 0.015);
        col = blend(col, GOLD, smooth(aa / n, pillD) * innerMask);

        const bar1D = sdfRoundBox(u, v, 0.335, 0.485, 0.145, 0.038, 0.014);
        col = blend(col, WHITE, smooth(aa / n, bar1D) * innerMask);

        const bar2D = sdfRoundBox(u, v, 0.305, 0.59, 0.115, 0.034, 0.014);
        col = blend(col, WHITE, smooth(aa / n, bar2D) * 0.85 * innerMask);

        // Subtle timestamp badge safe-zone hint in bottom-right corner
        const tsD = sdfRoundBox(u, v, 0.77, 0.66, 0.055, 0.026, 0.008);
        col = blend(col, [12, 16, 18], smooth(aa / n, tsD) * 0.82 * innerMask);
      }

      const off = rowOff + 1 + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-{180,192,512}.png');
