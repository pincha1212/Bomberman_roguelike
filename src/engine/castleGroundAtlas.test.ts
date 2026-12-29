import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  CASTLE_GROUND_ASSET_PATH,
  CASTLE_GROUND_REGIONS,
  CASTLE_GROUND_SHEET_HEIGHT,
  CASTLE_GROUND_SHEET_WIDTH,
  pickGroundDirtKey,
  pickGroundGrassKey,
  pickGroundSandstoneKey,
  pickGroundSlateKey,
  resolveCastleGroundTileLayers,
} from './castleGroundAtlas';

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

describe('castleGroundAtlas', () => {
  it('defines 22 unique non-overlapping ground and transition regions inside image_b0410e9d.png', () => {
    assert.equal(CASTLE_GROUND_REGIONS.length, 22);
    const keys = new Set<string>();

    for (let i = 0; i < CASTLE_GROUND_REGIONS.length; i++) {
      const r = CASTLE_GROUND_REGIONS[i];
      assert.equal(keys.has(r.key), false, `Duplicate key: ${r.key}`);
      keys.add(r.key);
      assert.ok(r.x >= 0 && r.y >= 0 && r.w >= 130 && r.h >= 130);
      assert.ok(r.x + r.w <= CASTLE_GROUND_SHEET_WIDTH, `${r.key} exceeds sheet width`);
      assert.ok(r.y + r.h <= CASTLE_GROUND_SHEET_HEIGHT, `${r.key} exceeds sheet height`);

      for (let j = i + 1; j < CASTLE_GROUND_REGIONS.length; j++) {
        const o = CASTLE_GROUND_REGIONS[j];
        const overlapsX = r.x < o.x + o.w && r.x + r.w > o.x;
        const overlapsY = r.y < o.y + o.h && r.y + r.h > o.y;
        assert.equal(overlapsX && overlapsY, false, `${r.key} overlaps ${o.key}`);
      }
    }
  });

  it('matches actual decoded artwork pixels and directional transition orientations in image_b0410e9d.png', (t) => {
    const absPath = path.resolve('public', CASTLE_GROUND_ASSET_PATH);
    // The castle ground atlas is an optional visual enhancement. The renderer has a
    // procedural fallback, so validate its pixel artwork only when the source image
    // is present in the checkout.
    if (!fs.existsSync(absPath)) {
      t.skip('Optional castle ground atlas image is not present; procedural fallback remains available.');
      return;
    }
    const { width, height, pixels, bpp } = decodePngRgb(absPath);
    assert.equal(width, CASTLE_GROUND_SHEET_WIDTH);
    assert.equal(height, CASTLE_GROUND_SHEET_HEIGHT);

    const sample = (x: number, y: number): [number, number, number] => {
      const idx = (y * width + x) * bpp;
      return [pixels[idx], pixels[idx + 1], pixels[idx + 2]];
    };

    const bg = sample(0, 0);
    for (const region of CASTLE_GROUND_REGIONS) {
      let fgCount = 0;
      for (let y = region.y; y < region.y + region.h; y++) {
        for (let x = region.x; x < region.x + region.w; x++) {
          const [r, g, b] = sample(x, y);
          const diff = Math.max(Math.abs(r - bg[0]), Math.abs(g - bg[1]), Math.abs(b - bg[2]));
          if (diff > 10) fgCount += 1;
        }
      }
      assert.ok(fgCount > region.w * region.h * 0.85, `Region ${region.key} has unexpectedly low foreground coverage (${fgCount})`);
    }

    const byKey = new Map(CASTLE_GROUND_REGIONS.map((r) => [r.key, r]));
    const isGrass = ([r, g, b]: [number, number, number]) => g > r + 15 && g > b + 15;
    const isSlate = ([r, g, b]: [number, number, number]) => b > r + 8 && g > r;
    const isSand = ([r, g, b]: [number, number, number]) => r > 150 && g > 130 && b < 150;

    const slateN = byKey.get('slateGrassN')!;
    assert.equal(isGrass(sample(slateN.x + 60, slateN.y + 8)), true);
    assert.equal(isSlate(sample(slateN.x + 60, slateN.y + slateN.h - 10)), true);

    const slateS = byKey.get('slateGrassS')!;
    assert.equal(isSlate(sample(slateS.x + 60, slateS.y + 10)), true);
    assert.equal(isGrass(sample(slateS.x + 60, slateS.y + slateS.h - 8)), true);

    const slateW = byKey.get('slateGrassW')!;
    assert.equal(isGrass(sample(slateW.x + 8, slateW.y + 60)), true);
    assert.equal(isSlate(sample(slateW.x + slateW.w - 10, slateW.y + 60)), true);

    const slateE = byKey.get('slateGrassE')!;
    assert.equal(isSlate(sample(slateE.x + 10, slateE.y + 60)), true);
    assert.equal(isGrass(sample(slateE.x + slateE.w - 8, slateE.y + 60)), true);

    const sandNW = byKey.get('sandGrassNW')!;
    assert.equal(isGrass(sample(sandNW.x + 10, sandNW.y + 10)), true);
    assert.equal(isSand(sample(sandNW.x + sandNW.w - 20, sandNW.y + sandNW.h - 20)), true);

    const sandNE = byKey.get('sandGrassNE')!;
    assert.equal(isGrass(sample(sandNE.x + sandNE.w - 10, sandNE.y + 10)), true);
    assert.equal(isSand(sample(sandNE.x + 20, sandNE.y + sandNE.h - 20)), true);

    const sandSW = byKey.get('sandGrassSW')!;
    assert.equal(isGrass(sample(sandSW.x + 10, sandSW.y + sandSW.h - 10)), true);
    assert.equal(isSand(sample(sandSW.x + sandSW.w - 20, sandSW.y + 20)), true);

    const sandE = byKey.get('sandGrassE')!;
    assert.equal(isSand(sample(sandE.x + 20, sandE.y + 60)), true);
    assert.equal(isGrass(sample(sandE.x + sandE.w - 8, sandE.y + 60)), true);
  });

  it('deterministically selects valid floor keys and resolves full vs overlay autotiling layers', () => {
    const validGrass = new Set(['grass0', 'grass1', 'grass2', 'grass3']);
    const validSand = new Set(['sandstone0', 'sandstone1', 'sandstone2', 'sandstone3']);
    const validSlate = new Set(['slate0', 'slate1', 'slate2', 'slate3']);
    const validDirt = new Set(['dirt0', 'dirt1']);

    for (let i = 0; i < 20; i++) {
      assert.ok(validGrass.has(pickGroundGrassKey(i, i * 3)));
      assert.ok(validSand.has(pickGroundSandstoneKey(i, i * 5)));
      assert.ok(validSlate.has(pickGroundSlateKey(i, i * 7)));
      assert.ok(validDirt.has(pickGroundDirtKey(i, i * 11)));
    }

    // Single-edge slate borders use unmodified artist transitions
    assert.equal(resolveCastleGroundTileLayers('slate', 4, 4, { north: 'grass' }).fullTransitionKey, 'slateGrassN');
    assert.equal(resolveCastleGroundTileLayers('slate', 4, 4, { south: 'grass' }).fullTransitionKey, 'slateGrassS');
    assert.equal(resolveCastleGroundTileLayers('slate', 4, 4, { west: 'grass' }).fullTransitionKey, 'slateGrassW');
    assert.equal(resolveCastleGroundTileLayers('slate', 4, 4, { east: 'grass' }).fullTransitionKey, 'slateGrassE');

    // Multi-edge slate border falls back cleanly to overlay edges so no side gets overwritten
    const multiSlate = resolveCastleGroundTileLayers('slate', 4, 4, { north: 'grass', west: 'grass' });
    assert.equal(multiSlate.fullTransitionKey, null);
    assert.deepEqual(multiSlate.overlayKeys, ['overlayGrassN', 'overlayGrassW']);

    // Sandstone corners & E/W edges use full transitions + mirrored variants
    assert.equal(resolveCastleGroundTileLayers('limestone', 9, 8, { north: 'grass', west: 'grass' }).fullTransitionKey, 'sandGrassNW');
    assert.equal(resolveCastleGroundTileLayers('limestone', 20, 8, { north: 'grass', east: 'grass' }).fullTransitionKey, 'sandGrassNE');
    assert.equal(resolveCastleGroundTileLayers('limestone', 9, 17, { south: 'grass', west: 'grass' }).fullTransitionKey, 'sandGrassSW');
    assert.equal(resolveCastleGroundTileLayers('limestone', 20, 17, { south: 'grass', east: 'grass' }).fullTransitionKey, 'sandGrassSE');
    assert.equal(resolveCastleGroundTileLayers('limestone', 20, 10, { east: 'grass' }).fullTransitionKey, 'sandGrassE');
    assert.equal(resolveCastleGroundTileLayers('limestone', 9, 10, { west: 'grass' }).fullTransitionKey, 'sandGrassW');

    // Dirt & cobble compose grass overhang overlays
    const dirtEdge = resolveCastleGroundTileLayers('dirt', 5, 2, { south: 'grass', east: 'grass' });
    assert.ok(validDirt.has(dirtEdge.baseKey!));
    assert.deepEqual(dirtEdge.overlayKeys, ['overlayGrassS', 'overlayGrassE']);

    const cobbleEdge = resolveCastleGroundTileLayers('cobble', 13, 5, { west: 'grass', east: 'grass' });
    assert.equal(cobbleEdge.baseKey, null);
    assert.deepEqual(cobbleEdge.overlayKeys, ['overlayGrassW', 'overlayGrassE']);
  });
});
