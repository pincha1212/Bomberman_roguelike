import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  CASTLE_ARCH_ASSET_PATH,
  CASTLE_ARCH_REGIONS,
  CASTLE_ARCH_SHEET_HEIGHT,
  CASTLE_ARCH_SHEET_WIDTH,
  pickCastleArchCliffKey,
} from './castleArchitectureAtlas';

function decodePngRgb(filePath: string): { width: number; height: number; pixels: Buffer; bpp: number } {
  const buf = fs.readFileSync(filePath);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25];
  let pos = 8;
  const idats: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    if (type === 'IDAT') idats.push(buf.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[rowIn + i];
      const a = i >= bpp ? pixels[rowOut + i - bpp] : 0;
      const b = y > 0 ? pixels[rowOut - stride + i] : 0;
      const c = i >= bpp && y > 0 ? pixels[rowOut - stride + i - bpp] : 0;
      let v = x;
      if (filter === 1) v = (x + a) & 255;
      else if (filter === 2) v = (x + b) & 255;
      else if (filter === 3) v = (x + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        v = (x + pr) & 255;
      }
      pixels[rowOut + i] = v;
    }
  }
  return { width, height, pixels, bpp };
}

describe('castleArchitectureAtlas', () => {
  it('defines unique in-bounds architectural regions without overlap among primary slices', () => {
    const keys = new Set<string>();
    const primaries = CASTLE_ARCH_REGIONS.filter((r) => !r.isSubSlice);
    assert.equal(primaries.length, 11);

    for (const r of CASTLE_ARCH_REGIONS) {
      assert.equal(keys.has(r.key), false, `Duplicate key: ${r.key}`);
      keys.add(r.key);
      assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0);
      assert.ok(r.x + r.w <= CASTLE_ARCH_SHEET_WIDTH, `${r.key} exceeds width`);
      assert.ok(r.y + r.h <= CASTLE_ARCH_SHEET_HEIGHT, `${r.key} exceeds height`);
    }

    for (let i = 0; i < primaries.length; i++) {
      const r = primaries[i];
      for (let j = i + 1; j < primaries.length; j++) {
        const o = primaries[j];
        const overlapsX = r.x < o.x + o.w && r.x + r.w > o.x;
        const overlapsY = r.y < o.y + o.h && r.y + r.h > o.y;
        assert.equal(overlapsX && overlapsY, false, `${r.key} overlaps ${o.key}`);
      }
    }
  });

  it('matches actual decoded artwork pixels across every architectural slice in image_b8373ac6.png', () => {
    const absPath = path.resolve('public', CASTLE_ARCH_ASSET_PATH);
    const { width, height, pixels, bpp } = decodePngRgb(absPath);
    assert.equal(width, CASTLE_ARCH_SHEET_WIDTH);
    assert.equal(height, CASTLE_ARCH_SHEET_HEIGHT);

    const bgR = pixels[0];
    const bgG = pixels[1];
    const bgB = pixels[2];

    for (const region of CASTLE_ARCH_REGIONS) {
      let fgCount = 0;
      for (let y = region.y; y < region.y + region.h; y++) {
        for (let x = region.x; x < region.x + region.w; x++) {
          const idx = (y * width + x) * bpp;
          const diff = Math.max(
            Math.abs(pixels[idx] - bgR),
            Math.abs(pixels[idx + 1] - bgG),
            Math.abs(pixels[idx + 2] - bgB)
          );
          if (diff > 14) fgCount += 1;
        }
      }
      assert.ok(fgCount >= 1500, `Region ${region.key} has unexpectedly low foreground pixels (${fgCount})`);
    }
  });

  it('deterministically selects rock cliff variants across coordinates', () => {
    const valid = new Set(['cliffFace0', 'cliffFace1', 'cliffFace2']);
    for (let x = 0; x < 24; x++) {
      assert.ok(valid.has(pickCastleArchCliffKey(x, 18)));
    }
  });
});
