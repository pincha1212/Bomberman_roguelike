import test from 'node:test';
import assert from 'node:assert/strict';
import {TileType} from './types';
import {CUSTOM_MAP_STORAGE_KEY,LEGACY_CUSTOM_MAP_STORAGE_KEY,createDefaultCustomMap,isCustomMapPlayable,loadSavedCustomMap,normalizeCustomMapData,resizeCustomMap,saveCustomMap,type MapStorage} from './mapEditor';
function memoryStorage(initial:Record<string,string>={}):MapStorage{const values=new Map(Object.entries(initial));return{getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);}};}
test('default map dimensions, safe starts and empty rail layer',()=>{
 const map=createDefaultCustomMap();assert.equal(map.width,30);assert.equal(map.height,26);assert.equal(map.rails.length,0);
 assert.equal(map.tiles[1][1],TileType.EMPTY);assert.equal(map.tiles[1][2],TileType.EMPTY);assert.equal(map.tiles[2][1],TileType.EMPTY);assert.equal(isCustomMapPlayable(map),true);
});
test('accepts square, wide and tall maps between supported dimensions',()=>{
 const wide=createDefaultCustomMap(42,18),tall=createDefaultCustomMap(18,42),square=createDefaultCustomMap(20,20);
 assert.equal(normalizeCustomMapData(wide)?.width,42);assert.equal(normalizeCustomMapData(tall)?.height,42);assert.equal(normalizeCustomMapData(square)?.width,20);
 assert.equal(normalizeCustomMapData({...wide,width:12}),null);assert.equal(normalizeCustomMapData({...wide,height:51}),null);
});
test('rejects invalid terrain, rotation and track pieces',()=>{
 const map=createDefaultCustomMap();assert.ok(normalizeCustomMapData(map));assert.equal(normalizeCustomMapData({...map,tiles:[]}),null);
 const badTile=createDefaultCustomMap();badTile.tiles[5][5]=99 as TileType;assert.equal(normalizeCustomMapData(badTile),null);
 const badRotation=createDefaultCustomMap();badRotation.rotations[5][5]=4 as 0|1|2|3;assert.equal(normalizeCustomMapData(badRotation),null);
 const badRail=createDefaultCustomMap();badRail.rails.push({gx:5,gy:5,kind:'ramp' as never,rotation:0});assert.equal(normalizeCustomMapData(badRail),null);
 const wallRail=createDefaultCustomMap();wallRail.rails.push({gx:0,gy:5,kind:'straight',rotation:0});assert.equal(normalizeCustomMapData(wallRail),null);
});
test('terrain, rotation and rails persist together',()=>{
 const storage=memoryStorage(),map=createDefaultCustomMap();map.name='Fortaleza';map.tiles[5][5]=TileType.BLOCK;map.rotations[5][5]=3;map.rails.push({gx:7,gy:7,kind:'curve',rotation:2});
 assert.equal(saveCustomMap(map,storage),true);assert.ok(storage.getItem(CUSTOM_MAP_STORAGE_KEY));const loaded=loadSavedCustomMap(storage);assert.ok(loaded);
 assert.equal(loaded.name,'Fortaleza');assert.equal(loaded.tiles[5][5],TileType.BLOCK);assert.equal(loaded.rotations[5][5],3);assert.deepEqual(loaded.rails,[{gx:7,gy:7,kind:'curve',rotation:2}]);
});
test('legacy V1 map migrates to V2 without losing terrain',()=>{
 const original=createDefaultCustomMap(),{rails:_rails,...fields}=original,legacy={...fields,version:1};
 const storage=memoryStorage({[LEGACY_CUSTOM_MAP_STORAGE_KEY]:JSON.stringify(legacy)}),loaded=loadSavedCustomMap(storage);
 assert.ok(loaded);assert.equal(loaded.version,2);assert.deepEqual(loaded.rails,[]);assert.ok(storage.getItem(CUSTOM_MAP_STORAGE_KEY));
});
test('resizing preserves content, clips rails and clears new spawn routes',()=>{
 const map=createDefaultCustomMap();map.tiles[8][8]=TileType.BLOCK;map.rails.push({gx:9,gy:9,kind:'straight',rotation:1},{gx:27,gy:23,kind:'boost',rotation:1});
 const small=resizeCustomMap(map,20,18);assert.equal(small.width,20);assert.equal(small.height,18);assert.equal(small.tiles[8][8],TileType.BLOCK);
 assert.equal(small.rails.length,1);assert.equal(small.rails[0].gx,9);assert.equal(isCustomMapPlayable(small),true);
 const large=resizeCustomMap(small,36,32);assert.equal(large.width,36);assert.equal(large.height,32);assert.equal(large.tiles[8][8],TileType.BLOCK);assert.equal(large.tiles[17][19],TileType.EMPTY);
});
test('all four player spawn corridors are protected',()=>{
 const map=createDefaultCustomMap();map.tiles[1][2]=TileType.WALL;assert.equal(isCustomMapPlayable(map),false);
 const other=createDefaultCustomMap();other.tiles[1][other.width-2]=TileType.BLOCK;assert.equal(isCustomMapPlayable(other),false);
});
