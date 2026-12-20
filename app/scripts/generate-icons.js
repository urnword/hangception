'use strict';

// Generates app/assets/icons/icon.png (512x512) and app/assets/icons/icon.ico
// (16, 32, 48, 64, 128, 256 px PNG-encoded frames) using pure Node.js (zero dependencies).
// Visual: Hackception particle orb + thin hairline ring on --bg (#070b12).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.resolve(__dirname, '..', 'assets', 'icons');
const BG = [7, 11, 18]; // #070b12
const ACCENT = [123, 224, 214]; // #7be0d6
const LINE = [29, 42, 58]; // #1d2a3a

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// CRC32 table for PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter type None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeICO(frames) {
  const count = frames.length;
  const header = Buffer.alloc(6 + count * 16);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  let offset = header.length;
  const payloads = [];
  for (let i = 0; i < count; i++) {
    const { size, png } = frames[i];
    const entryOff = 6 + i * 16;
    header[entryOff] = size >= 256 ? 0 : size;
    header[entryOff + 1] = size >= 256 ? 0 : size;
    header[entryOff + 2] = 0; // color palette
    header[entryOff + 3] = 0; // reserved
    header.writeUInt16LE(1, entryOff + 4); // planes
    header.writeUInt16LE(32, entryOff + 6); // bpp
    header.writeUInt32LE(png.length, entryOff + 8);
    header.writeUInt32LE(offset, entryOff + 12);
    offset += png.length;
    payloads.push(png);
  }
  return Buffer.concat([header, ...payloads]);
}

function renderIconRGBA(size) {
  // Accumulate in linear-ish float RGB for clean additive particle glow
  const rBuf = new Float32Array(size * size);
  const gBuf = new Float32Array(size * size);
  const bBuf = new Float32Array(size * size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const scale = size / 512;

  // 1. Background + subtle central radial glow + hairline segmented ring
  const glowRadius = size * 0.34;
  const ringRadius = size * 0.405;
  const ringHalfW = Math.max(0.85, 2.3 * scale);
  const segCount = 9;
  const sliceRad = (Math.PI * 2) / segCount;
  const gapHalfRad = (6.5 * Math.PI) / 180 / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      const idx = y * size + x;

      // Soft central teal aura on --bg
      const tGlow = Math.max(0, 1 - dist / glowRadius);
      const glow = tGlow * tGlow * 0.28;

      let r = BG[0] + ACCENT[0] * glow;
      let g = BG[1] + ACCENT[1] * glow;
      let b = BG[2] + ACCENT[2] * glow;

      // Thin hairline ring around orb (9 segments, 7 active in --accent, 2 used in --line)
      const ringDist = Math.abs(dist - ringRadius);
      if (ringDist < ringHalfW + 1.2) {
        let ang = Math.atan2(dy, dx) + Math.PI * 0.5;
        if (ang < 0) ang += Math.PI * 2;
        const segIdx = Math.floor(ang / sliceRad) % segCount;
        const localAng = ang - segIdx * sliceRad;
        const edgeAng = Math.min(localAng, sliceRad - localAng);
        const aaRadial = Math.max(0, Math.min(1, (ringHalfW + 0.9 - ringDist) / 1.4));
        const aaAngle = Math.max(0, Math.min(1, ((edgeAng - gapHalfRad) * ringRadius) / 1.4));
        const ringAlpha = aaRadial * aaAngle;

        if (ringAlpha > 0.001) {
          const active = segIdx < 7;
          const col = active ? ACCENT : LINE;
          const strength = active ? 0.88 : 0.9;
          const a = ringAlpha * strength;
          r = r * (1 - a) + col[0] * a;
          g = g * (1 - a) + col[1] * a;
          b = b * (1 - a) + col[2] * a;
        }
      }

      rBuf[idx] = r;
      gBuf[idx] = g;
      bBuf[idx] = b;
    }
  }

  // 2. Additive Fibonacci particle sphere (same visual language as renderer/orb.js)
  const rand = mulberry32(42197);
  const particleCount = size >= 128 ? 1450 : 650;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const sphereR = size * 0.255;

  for (let i = 0; i < particleCount; i++) {
    const yBase = 1 - (i / Math.max(1, particleCount - 1)) * 2;
    const radY = Math.sqrt(Math.max(0, 1 - yBase * yBase));
    const theta = goldenAngle * i + (rand() - 0.5) * 0.26;

    let nx = Math.cos(theta) * radY;
    let ny = yBase + (rand() - 0.5) * 0.06;
    let nz = Math.sin(theta) * radY;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    const rJit = ((rand() + rand() + rand()) / 1.5 - 1.0) * 0.14;
    const phase = rand() * Math.PI * 2;
    const sizeW = 0.72 + rand() * 0.75;

    // Gentle noise displacement
    const dispX = Math.sin(ny * 2.8 + phase) * Math.cos(nz * 2.2) * 0.075;
    const dispY = Math.sin(nz * 2.6 + phase * 0.7) * Math.cos(nx * 2.3) * 0.075;
    const dispZ = Math.sin(nx * 2.9 - phase * 0.5) * Math.cos(ny * 2.1) * 0.075;

    const rad = 1 + rJit;
    const px = nx * rad + dispX;
    const py = ny * rad + dispY;
    const pz = nz * rad + dispZ;

    // Slight tilt
    const tilt = 0.22;
    const ry = py * Math.cos(tilt) - pz * Math.sin(tilt);
    const rz = py * Math.sin(tilt) + pz * Math.cos(tilt);

    const persp = 2.15 / (3.1 - rz);
    const sx = cx + px * persp * sphereR;
    const sy = cy - ry * persp * sphereR;

    const depth = Math.max(0, Math.min(1, (rz + 1.1) / 2.2));
    const alpha = (0.22 + 0.78 * depth) * (size >= 128 ? 0.68 : 0.85);
    const dotR = Math.max(0.75, 2.35 * scale * sizeW * (0.68 + 0.48 * depth) * persp);

    const coreLift = Math.min(0.45, depth * 0.36);
    const pr = ACCENT[0] + (235 - ACCENT[0]) * coreLift;
    const pg = ACCENT[1] + (248 - ACCENT[1]) * coreLift;
    const pb = ACCENT[2] + (252 - ACCENT[2]) * coreLift;

    const minX = Math.max(0, Math.floor(sx - dotR - 1));
    const maxX = Math.min(size - 1, Math.ceil(sx + dotR + 1));
    const minY = Math.max(0, Math.floor(sy - dotR - 1));
    const maxY = Math.min(size - 1, Math.ceil(sy + dotR + 1));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy) / dotR;
        if (d >= 1) continue;
        const falloff = Math.exp(-d * d * 3.4) * (1 - d);
        const a = alpha * falloff;
        const idx = y * size + x;
        rBuf[idx] += pr * a;
        gBuf[idx] += pg * a;
        bBuf[idx] += pb * a;
      }
    }
  }

  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    rgba[o] = Math.min(255, Math.max(0, Math.round(rBuf[i])));
    rgba[o + 1] = Math.min(255, Math.max(0, Math.round(gBuf[i])));
    rgba[o + 2] = Math.min(255, Math.max(0, Math.round(bBuf[i])));
    rgba[o + 3] = 255;
  }
  return rgba;
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 512x512 master PNG (Linux / window icon)
  const png512 = encodePNG(512, 512, renderIconRGBA(512));
  const pngPath = path.join(OUT_DIR, 'icon.png');
  fs.writeFileSync(pngPath, png512);
  console.log(`Generated ${pngPath} (${png512.length} bytes)`);

  // Multi-size Windows ICO (16..256 px PNG-compressed ICO entries)
  const icoSizes = [16, 32, 48, 64, 128, 256];
  const frames = icoSizes.map((sz) => ({
    size: sz,
    png: encodePNG(sz, sz, renderIconRGBA(sz)),
  }));
  const icoBuf = encodeICO(frames);
  const icoPath = path.join(OUT_DIR, 'icon.ico');
  fs.writeFileSync(icoPath, icoBuf);
  console.log(`Generated ${icoPath} (${icoBuf.length} bytes, sizes: ${icoSizes.join(', ')})`);
}

main();
