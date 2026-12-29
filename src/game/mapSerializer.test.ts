import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeCustomMapFromFirestore,
  decodeMapShareCode,
  encodeCustomMapForFirestore,
  encodeMapShareCode,
  exportMapToJson,
  importMapFromJson,
} from './mapSerializer';
import { type CustomMapData, createEmptyFloorGrid, createEmptyRotationGrid, createEmptyVoidMask } from './mapEditor';
import { MATCH_RULESET_PRESETS } from './modes';
import { TileType } from './types';

function makeSampleMap(): CustomMapData {
  const width = 15;
  const height = 13;
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return TileType.WALL;
      if (x % 2 === 0 && y % 2 === 0) return TileType.WALL;
      if (x === 7 && y === 6) return TileType.BLOCK;
      return TileType.EMPTY;
    })
  );
  const floorTiles = createEmptyFloorGrid(width, height);
  floorTiles[3][3] = 'pathDirt_0';
  floorTiles[3][4] = 'pathDirt_0';
  return {
    version: 3,
    name: 'Ciudadela Prueba',
    width,
    height,
    tiles,
    rotations: createEmptyRotationGrid(width, height),
    floorTiles,
    floorRotations: createEmptyRotationGrid(width, height),
    voidMask: createEmptyVoidMask(width, height),
    rails: [{ gx: 5, gy: 5, kind: 'straight', rotation: 0 }],
    wallTheme: 'stone',
    props: [
      { gx: 3, gy: 3, kind: 'lantern', variant: 1 },
      { gx: 9, gy: 5, kind: 'bush', variant: 2 },
    ],
    defaultRules: MATCH_RULESET_PRESETS.blitz.config,
  };
}

test('Firestore native serializer round-trips map geometry, props, rails, and rulesets without JSON strings', () => {
  const original = makeSampleMap();
  const encoded = encodeCustomMapForFirestore(original);
  assert.equal(Array.isArray(encoded.tilesRows), true);
  assert.equal(encoded.tilesRows.length, original.height);
  assert.equal(encoded.floorPalette.includes('pathDirt_0'), true);
  assert.equal(encoded.props.length, 2);
  assert.equal(encoded.defaultRules?.presetId, 'blitz');

  const decoded = decodeCustomMapFromFirestore(encoded, original.name);
  assert.ok(decoded);
  assert.equal(decoded.name, original.name);
  assert.equal(decoded.width, original.width);
  assert.equal(decoded.height, original.height);
  assert.equal(decoded.tiles[6][7], TileType.BLOCK);
  assert.equal(decoded.floorTiles[3][3], 'pathDirt_0');
  assert.equal(decoded.rails.length, 1);
  assert.equal(decoded.props?.length, 2);
  assert.equal(decoded.props?.[0].kind, 'lantern');
  assert.equal(decoded.defaultRules?.matchDurationSec, 60);
});

test('share code encoder/decoder round-trips cleanly with BMB1 prefix', () => {
  const original = makeSampleMap();
  const code = encodeMapShareCode(original);
  assert.equal(code.startsWith('BMB1:'), true);

  const decoded = decodeMapShareCode(code);
  assert.ok(decoded);
  assert.equal(decoded.name, original.name);
  assert.equal(decoded.rails.length, 1);
  assert.equal(decoded.props?.length, 2);
  assert.equal(decoded.defaultRules?.presetId, 'blitz');
});

test('decodeMapShareCode safely returns null on invalid input', () => {
  assert.equal(decodeMapShareCode(''), null);
  assert.equal(decodeMapShareCode('BMB1:not-valid-base64!!!'), null);
});

test('JSON export/import preserves custom map data', () => {
  const original = makeSampleMap();
  const json = exportMapToJson(original);
  const imported = importMapFromJson(json);
  assert.ok(imported);
  assert.equal(imported.name, original.name);
  assert.equal(imported.props?.length, 2);
});

test('Firestore serializer and share codes round-trip global floorTheme and per-cell floorThemes compactly', () => {
  const original = makeSampleMap();
  original.floorTheme = 'sandstone';
  original.wallTheme = 'obsidian';
  original.floorThemes = Array.from({ length: original.height }, () =>
    Array.from({ length: original.width }, () => null)
  );
  original.floorThemes[3][3] = 'coral';
  original.floorThemes[3][4] = 'ice';

  const encoded = encodeCustomMapForFirestore(original);
  assert.equal(encoded.floorTheme, 'sandstone');
  assert.equal(encoded.wallTheme, 'obsidian');
  assert.deepEqual(encoded.floorThemePalette, ['coral', 'ice']);
  assert.equal(encoded.floorThemeRows?.length, original.height);

  const decoded = decodeCustomMapFromFirestore(encoded, original.name);
  assert.ok(decoded);
  assert.equal(decoded.floorTheme, 'sandstone');
  assert.equal(decoded.wallTheme, 'obsidian');
  assert.equal(decoded.floorThemes?.[3]?.[3], 'coral');
  assert.equal(decoded.floorThemes?.[3]?.[4], 'ice');
  assert.equal(decoded.floorThemes?.[5]?.[5], null);

  const shareCode = encodeMapShareCode(original);
  const decodedShare = decodeMapShareCode(shareCode);
  assert.ok(decodedShare);
  assert.equal(decodedShare.floorTheme, 'sandstone');
  assert.equal(decodedShare.floorThemes?.[3]?.[3], 'coral');

  // Backward compatibility: omitting floorTheme fields still decodes cleanly
  const legacyEncoded = { ...encoded };
  delete legacyEncoded.floorTheme;
  delete legacyEncoded.floorThemePalette;
  delete legacyEncoded.floorThemeRows;
  const legacyDecoded = decodeCustomMapFromFirestore(legacyEncoded, 'Legacy');
  assert.ok(legacyDecoded);
  assert.equal(legacyDecoded.floorTheme, undefined);
  assert.equal(legacyDecoded.floorThemes, undefined);
});

test('Firestore, share codes, and JSON round-trip spell_mage trap with its initial mageSpellKind', () => {
  const original = makeSampleMap();
  original.traps = [
    { gx: 5, gy: 5, kind: 'spell_mage', mageSpellKind: 'silence_field' },
    { gx: 9, gy: 7, kind: 'turret', dir: 'left' },
  ];

  const fsEncoded = encodeCustomMapForFirestore(original);
  const fsDecoded = decodeCustomMapFromFirestore(fsEncoded, original.name);
  assert.ok(fsDecoded);
  assert.equal(fsDecoded.traps?.length, 2);
  assert.deepEqual(fsDecoded.traps?.[0], { gx: 5, gy: 5, kind: 'spell_mage', mageSpellKind: 'silence_field' });

  const shareDecoded = decodeMapShareCode(encodeMapShareCode(original));
  assert.ok(shareDecoded);
  assert.deepEqual(shareDecoded.traps?.[0], { gx: 5, gy: 5, kind: 'spell_mage', mageSpellKind: 'silence_field' });

  const jsonDecoded = importMapFromJson(exportMapToJson(original));
  assert.ok(jsonDecoded);
  assert.deepEqual(jsonDecoded.traps?.[0], { gx: 5, gy: 5, kind: 'spell_mage', mageSpellKind: 'silence_field' });
});

