import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  CASTLE_TILESET_ASSET_PATH,
  CASTLE_TILESET_REGIONS,
  CASTLE_TILESET_SHEET_HEIGHT,
  CASTLE_TILESET_SHEET_WIDTH,
  getGrassEdgeKeysForNeighbors,
  keyDarkGrayBackgroundRgba,
  keySlateSideFromEdgeOverlayRgba,
  pickCastleCliffKey,
  pickCastleDestructibleKey,
  pickCastleGrassKey,
  pickCastlePillarKey,
  pickCastleSandstoneKey,
  pickCastleSlateKey,
} from './castleTilesetAtlas';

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

describe('castleTilesetAtlas', () => {
  it('defines 34 unique non-overlapping regions inside the real tileset sheet', () => {
    assert.equal(CASTLE_TILESET_REGIONS.length, 34);
    const keys = new Set<string>();

    for (let i = 0; i < CASTLE_TILESET_REGIONS.length; i++) {
      const r = CASTLE_TILESET_REGIONS[i];
      assert.equal(keys.has(r.key), false, `Duplicate key: ${r.key}`);
      keys.add(r.key);
      assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0);
      assert.ok(r.x + r.w <= CASTLE_TILESET_SHEET_WIDTH, `${r.key} exceeds sheet width`);
      assert.ok(r.y + r.h <= CASTLE_TILESET_SHEET_HEIGHT, `${r.key} exceeds sheet height`);

      for (let j = i + 1; j < CASTLE_TILESET_REGIONS.length; j++) {
        const o = CASTLE_TILESET_REGIONS[j];
        const overlapsX = r.x < o.x + o.w && r.x + r.w > o.x;
        const overlapsY = r.y < o.y + o.h && r.y + r.h > o.y;
        assert.equal(overlapsX && overlapsY, false, `${r.key} overlaps ${o.key}`);
      }
    }
  });

  it('matches actual pixel dimensions and non-empty artwork across all 34 sliced regions of image_d12985ce.png', () => {
    const absPath = path.resolve('public', CASTLE_TILESET_ASSET_PATH);
    const { width, height, pixels, bpp } = decodePngRgb(absPath);
    assert.equal(width, CASTLE_TILESET_SHEET_WIDTH);
    assert.equal(height, CASTLE_TILESET_SHEET_HEIGHT);

    const bgR = pixels[0];
    const bgG = pixels[1];
    const bgB = pixels[2];

    for (const region of CASTLE_TILESET_REGIONS) {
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
      assert.ok(fgCount >= 200, `Region ${region.key} has unexpectedly low foreground pixels (${fgCount})`);
    }
  });

  it('keys out dark gray background while preserving dark outlines and puddles', () => {
    const w = 6;
    const h = 6;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      data[i * 4] = 37;
      data[i * 4 + 1] = 40;
      data[i * 4 + 2] = 47;
      data[i * 4 + 3] = 255;
    }
    // Draw a 2x2 dark outline + puddle center at (2..3, 2..3)
    const setPx = (x: number, y: number, r: number, g: number, b: number) => {
      const pi = (y * w + x) * 4;
      data[pi] = r;
      data[pi + 1] = g;
      data[pi + 2] = b;
    };
    setPx(2, 2, 18, 20, 22);
    setPx(3, 2, 18, 20, 22);
    setPx(2, 3, 52, 70, 75);
    setPx(3, 3, 52, 70, 75);

    const bounds = keyDarkGrayBackgroundRgba(data, w, h, { bgRgb: [37, 40, 47], tolerance: 12 });
    assert.deepEqual(bounds, { minX: 2, minY: 2, maxX: 3, maxY: 3 });
    assert.equal(data[3], 0); // top-left corner cleared
    assert.equal(data[(2 * w + 2) * 4 + 3], 255); // dark outline kept
    assert.equal(data[(3 * w + 3) * 4 + 3], 255); // puddle pixel kept
  });

  it('keys slate half from Row 2 edge overlays while preserving grass overhang', () => {
    const w = 4;
    const h = 10;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pi = (y * w + x) * 4;
        if (y < 3) {
          // vibrant grass
          data[pi] = 101;
          data[pi + 1] = 139;
          data[pi + 2] = 63;
        } else {
          // blue-gray slate
          data[pi] = 78;
          data[pi + 1] = 97;
          data[pi + 2] = 110;
        }
        data[pi + 3] = 255;
      }
    }
    keySlateSideFromEdgeOverlayRgba(data, w, h, 'bottom');
    assert.equal(data[(1 * w + 1) * 4 + 3], 255); // grass top stays opaque
    assert.equal(data[(8 * w + 1) * 4 + 3], 0); // slate bottom becomes transparent
  });

  it('deterministically selects valid floor, cliff, pillar, block, and grass-edge keys', () => {
    const validGrass = new Set(['grass0', 'grass1', 'grass2', 'grass3']);
    const validSlate = new Set(['slate0', 'slate1']);
    const validSand = new Set(['sandstone0', 'sandstone1', 'sandstoneGrid']);
    const validCliff = new Set(['cliff0', 'cliff1', 'cliff2']);
    const validPillar = new Set(['pillar0', 'pillar1']);
    const validBlock = new Set(['crate0', 'crate1', 'brickBlock', 'barrel']);

    for (let i = 0; i < 16; i++) {
      assert.ok(validGrass.has(pickCastleGrassKey(i, i * 3)));
      assert.ok(validSlate.has(pickCastleSlateKey(i, i * 5)));
      assert.ok(validSand.has(pickCastleSandstoneKey(i, i * 7)));
      assert.ok(validCliff.has(pickCastleCliffKey(i, 18)));
      assert.ok(validPillar.has(pickCastlePillarKey(i, i + 2)));
      assert.ok(validBlock.has(pickCastleDestructibleKey(i, i * 2, 99)));
    }

    assert.deepEqual(
      getGrassEdgeKeysForNeighbors({ north: 'grass', west: 'grass', south: 'slate', east: 'cobble' }),
      ['edgeGrassTop', 'edgeGrassLeft']
    );
  });
});
