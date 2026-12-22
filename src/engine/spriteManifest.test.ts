import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
  BombVariantId,
  BossTypeId,
  CharacterId,
  EnemyTypeId,
  PetVariantId,
  PowerupId,
} from '../game/types';
import {
  AVATAR_BUST_HEIGHT,
  AVATAR_BUST_WIDTH,
  BOMB_VARIANT_SPRITE_SPECS,
  BOSS_SPRITE_MAP,
  CHARACTER_ATLAS_SPECS,
  ENEMY_SPRITE_MAP,
  EXPLOSION_SPRITE_CELL_MAP,
  MISSING_PICKUP_CELL_MAP,
  PET_VARIANT_SPRITE_MAP,
  POWERUP_SPRITE_SOURCE_MAP,
  computeCharacterBustCropRect,
  computeInsetQuadRect,
  extractHorizontalBlobBounds,
  findLargestOpaqueComponentBounds,
  getSpriteCoverageSummary,
  pickEvenlySpacedItems,
} from './spriteManifest';

const ALL_BOMB_VARIANTS: readonly BombVariantId[] = ['classic', 'pierce', 'cryo', 'cluster', 'remote'];
const ALL_POWERUPS: readonly PowerupId[] = [
  'BOMB_UP',
  'FIRE_UP',
  'SPEED_UP',
  'HEALTH_UP',
  'SHIELD_UP',
  'KICK',
  'GRAB',
  'THROW',
  'MOUNT_BEAST',
  'PET_EGG_AMBER',
  'PET_EGG_CRIMSON',
  'PET_EGG_CYAN',
  'PET_EGG_EMERALD',
  'VISION_UP',
  'BOMB_PACK_PIERCE',
  'BOMB_PACK_CRYO',
  'BOMB_PACK_CLUSTER',
  'BOMB_PACK_REMOTE',
];
const ALL_CHARACTERS: readonly CharacterId[] = ['classic', 'ignis', 'volt', 'titan'];
const ALL_PETS: readonly PetVariantId[] = ['amber', 'crimson', 'cyan', 'emerald'];
const ALL_ENEMIES: readonly EnemyTypeId[] = ['ARANA', 'ESCARABAJO', 'VOLADOR', 'DEATH_ECHO'];
const ALL_BOSSES: readonly BossTypeId[] = ['BOSS_ARANA', 'BOSS_HIELO', 'BOSS_VOLCAN', 'BOSS_MUSGO', 'BOSS_CORAL'];

describe('spriteManifest coverage', () => {
  it('maps every bomb variant, powerup, character, pet, enemy, boss, and explosion role', () => {
    for (const v of ALL_BOMB_VARIANTS) {
      assert.ok(BOMB_VARIANT_SPRITE_SPECS[v], `Missing bomb sprite spec for ${v}`);
      if (v !== 'classic') {
        assert.equal(BOMB_VARIANT_SPRITE_SPECS[v].sheet, 'special2x2');
        assert.ok(BOMB_VARIANT_SPRITE_SPECS[v].cell);
      }
    }

    for (const p of ALL_POWERUPS) {
      assert.ok(POWERUP_SPRITE_SOURCE_MAP[p], `Missing powerup sprite source for ${p}`);
      if (p.startsWith('BOMB_PACK_') || p.startsWith('PET_EGG_') || p === 'MOUNT_BEAST') {
        assert.equal(POWERUP_SPRITE_SOURCE_MAP[p].kind, 'atlas4x2');
        assert.ok(MISSING_PICKUP_CELL_MAP[p], `Missing cell entry for ${p}`);
      }
    }

    for (const c of ALL_CHARACTERS) {
      assert.ok(CHARACTER_ATLAS_SPECS[c], `Missing character atlas spec for ${c}`);
    }
    for (const p of ALL_PETS) {
      assert.ok(PET_VARIANT_SPRITE_MAP[p], `Missing pet sprite for ${p}`);
    }
    for (const e of ALL_ENEMIES) {
      assert.ok(ENEMY_SPRITE_MAP[e], `Missing enemy sprite for ${e}`);
    }
    for (const b of ALL_BOSSES) {
      assert.ok(BOSS_SPRITE_MAP[b], `Missing boss sprite for ${b}`);
    }

    assert.ok(EXPLOSION_SPRITE_CELL_MAP.center);
    assert.ok(EXPLOSION_SPRITE_CELL_MAP.beam);
    assert.ok(EXPLOSION_SPRITE_CELL_MAP.tip);
    assert.ok(EXPLOSION_SPRITE_CELL_MAP.cryoNova);

    const summary = getSpriteCoverageSummary();
    assert.equal(summary.bombs, 5);
    assert.equal(summary.powerups, 18);
    assert.equal(summary.characters, 4);
    assert.equal(summary.pets, 4);
    assert.equal(summary.enemies, 4);
    assert.equal(summary.bosses, 5);
    assert.equal(summary.explosions, 4);
  });

  it('findLargestOpaqueComponentBounds drops smaller caption blobs below an icon', () => {
    const w = 20;
    const h = 20;
    const alpha = new Uint8Array(w * h);
    // Main icon blob: 8x8 = 64px at (6..13, 2..9)
    for (let y = 2; y <= 9; y++) {
      for (let x = 6; x <= 13; x++) {
        alpha[y * w + x] = 255;
      }
    }
    // Disconnected text label blob below: 12x2 = 24px at (4..15, 14..15)
    for (let y = 14; y <= 15; y++) {
      for (let x = 4; x <= 15; x++) {
        alpha[y * w + x] = 255;
      }
    }
    const bounds = findLargestOpaqueComponentBounds(alpha, w, h, 20, 0, 0, w, h);
    assert.deepEqual(bounds, { minX: 6, minY: 2, maxX: 13, maxY: 9 });
  });

  it('extractHorizontalBlobBounds finds 6 sprites and pickEvenlySpacedItems selects 4 balanced frames', () => {
    const w = 60;
    const h = 10;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < 6; i++) {
      const startX = i * 10 + 1;
      for (let y = 1; y <= 8; y++) {
        for (let x = startX; x < startX + 6; x++) {
          alpha[y * w + x] = 255;
        }
      }
    }
    const blobs = extractHorizontalBlobBounds(alpha, w, h, 20, 0, h, 4, 4);
    assert.equal(blobs.length, 6);
    const chosen = pickEvenlySpacedItems(blobs, 4);
    assert.equal(chosen.length, 4);
    assert.equal(chosen[0].minX, 1);
    assert.equal(chosen[3].minX, 51);
  });

  it('computeInsetQuadRect excludes the center cross divider on all 4 quadrants', () => {
    const size = 1000;
    const tl = computeInsetQuadRect(size, size, 0, 0, 0.025);
    const tr = computeInsetQuadRect(size, size, 1, 0, 0.025);
    const bl = computeInsetQuadRect(size, size, 0, 1, 0.025);
    const br = computeInsetQuadRect(size, size, 1, 1, 0.025);

    assert.ok(tl.x + tl.w < 490);
    assert.ok(tl.y + tl.h < 490);
    assert.ok(tr.x > 510);
    assert.ok(bl.y > 510);
    assert.ok(br.x > 510 && br.y > 510);
  });

  it('computeCharacterBustCropRect matches 80x96 head-and-shoulders framing and trims legs', () => {
    const crop = computeCharacterBustCropRect(
      { minX: 100, minY: 20, maxX: 249, maxY: 269 },
      0.66
    );
    assert.equal(crop.y, 20);
    assert.equal(crop.h, 165); // 66% of 250px full height
    assert.ok(crop.y + crop.h < 200); // legs excluded
    const expectedAspect = AVATAR_BUST_WIDTH / AVATAR_BUST_HEIGHT;
    assert.ok(Math.abs(crop.w / crop.h - expectedAspect) < 0.02);
    // Horizontally centered on full sprite center (175)
    assert.ok(Math.abs(crop.x + crop.w / 2 - 175) <= 1);
  });
});
