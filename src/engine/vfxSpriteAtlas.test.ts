import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SMOKE_SEQUENCE_ROLES,
  VFX_SPRITE_CELL_MAP,
  VFX_SPRITE_ROLES,
  parseVfxColor,
  resolveSmokeFrameIndex,
} from './vfxSpriteManifest';

describe('vfxSpriteAtlas metadata & helpers', () => {
  it('defines all 12 expected pixel-art VFX sprite roles across 3 2x2 sheets', () => {
    assert.equal(VFX_SPRITE_ROLES.length, 12);
    const sheets = new Set(VFX_SPRITE_ROLES.map((r) => VFX_SPRITE_CELL_MAP[r].sheet));
    assert.deepEqual([...sheets].sort(), ['rings', 'smoke', 'sparks']);

    for (const role of VFX_SPRITE_ROLES) {
      const spec = VFX_SPRITE_CELL_MAP[role];
      assert.ok(spec.cell.col === 0 || spec.cell.col === 1);
      assert.ok(spec.cell.row === 0 || spec.cell.row === 1);
      assert.ok(spec.bakeSize >= 32);
    }
  });

  it('maps smoke lifetime progress cleanly across all 4 dissipation frames', () => {
    assert.equal(SMOKE_SEQUENCE_ROLES.length, 4);
    assert.equal(resolveSmokeFrameIndex(-0.5), 0);
    assert.equal(resolveSmokeFrameIndex(0), 0);
    assert.equal(resolveSmokeFrameIndex(0.26), 1);
    assert.equal(resolveSmokeFrameIndex(0.55), 2);
    assert.equal(resolveSmokeFrameIndex(0.9), 3);
    assert.equal(resolveSmokeFrameIndex(1.4), 3);
  });

  it('parses hex, short hex, and rgb color strings accurately', () => {
    assert.deepEqual(parseVfxColor('#fb923c'), [251, 146, 60]);
    assert.deepEqual(parseVfxColor('#f0a'), [255, 0, 170]);
    assert.deepEqual(parseVfxColor('rgba(56, 189, 248, 0.5)'), [56, 189, 248]);
    assert.deepEqual(parseVfxColor('invalid'), [255, 255, 255]);
  });
});
