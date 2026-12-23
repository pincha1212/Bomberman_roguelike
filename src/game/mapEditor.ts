import {TileType,type CustomRailTile,type EditorRailKind} from './types';
export const CUSTOM_MAP_WIDTH=30,CUSTOM_MAP_HEIGHT=26;
export const MIN_CUSTOM_MAP_WIDTH=13,MIN_CUSTOM_MAP_HEIGHT=13;
export const MAX_CUSTOM_MAP_WIDTH=50,MAX_CUSTOM_MAP_HEIGHT=50;
export const CUSTOM_MAP_STORAGE_KEY='bombermanCustomMapV2';
export const LEGACY_CUSTOM_MAP_STORAGE_KEY='bombermanCustomMapV1';
export type TileRotation=0|1|2|3;
export interface CustomMapData {version:2;name:string;width:number;height:number;tiles:TileType[][];rotations:TileRotation[][];rails:CustomRailTile[];}
export interface MapStorage {getItem(key:string):string|null;setItem(key:string,value:string):void;}
function clampDimension(v:number,min:number,max:number):number{return Math.max(min,Math.min(max,Math.round(v)));}
export function getSpawnSafeTiles(width:number,height:number):Array<{x:number;y:number}>{
 const corners=[{x:1,y:1,dx:1,dy:1},{x:width-2,y:1,dx:-1,dy:1},{x:1,y:height-2,dx:1,dy:-1},{x:width-2,y:height-2,dx:-1,dy:-1}];
 const result:Array<{x:number;y:number}>=[];
 for(const c of corners)for(const p of [{x:c.x,y:c.y},{x:c.x+c.dx,y:c.y},{x:c.x,y:c.y+c.dy},{x:c.x+2*c.dx,y:c.y},{x:c.x,y:c.y+2*c.dy}])
  if(p.x>0&&p.y>0&&p.x<width-1&&p.y<height-1)result.push(p);
 return result;
}
export function isSpawnSafeTile(x:number,y:number,width:number,height:number):boolean{return getSpawnSafeTiles(width,height).some(p=>p.x===x&&p.y===y);}
function resolveStorage(storage?:MapStorage):MapStorage|null{if(storage)return storage;try{return typeof localStorage!=='undefined'?localStorage:null;}catch{return null;}}
function clearSpawnAreas(tiles:TileType[][],rotations:TileRotation[][]):void{
 const height=tiles.length,width=tiles[0]?.length??0;
 for(const p of getSpawnSafeTiles(width,height)){tiles[p.y][p.x]=TileType.EMPTY;rotations[p.y][p.x]=0;}
}
export function createDefaultCustomMap(requestedWidth=CUSTOM_MAP_WIDTH,requestedHeight=CUSTOM_MAP_HEIGHT):CustomMapData{
 const width=clampDimension(requestedWidth,MIN_CUSTOM_MAP_WIDTH,MAX_CUSTOM_MAP_WIDTH),height=clampDimension(requestedHeight,MIN_CUSTOM_MAP_HEIGHT,MAX_CUSTOM_MAP_HEIGHT);
 const tiles=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>{
  const border=x===0||y===0||x===width-1||y===height-1,pillar=x%2===0&&y%2===0;
  return border||pillar?TileType.WALL:TileType.EMPTY;
 }));
 const rotations=Array.from({length:height},()=>Array.from({length:width},()=>0 as TileRotation));
 clearSpawnAreas(tiles,rotations);
 return {version:2,name:'Mi mapa',width,height,tiles,rotations,rails:[]};
}
export function resizeCustomMap(value:CustomMapData,requestedWidth:number,requestedHeight:number):CustomMapData{
 const width=clampDimension(requestedWidth,MIN_CUSTOM_MAP_WIDTH,MAX_CUSTOM_MAP_WIDTH),height=clampDimension(requestedHeight,MIN_CUSTOM_MAP_HEIGHT,MAX_CUSTOM_MAP_HEIGHT);
 const tiles:TileType[][]=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>x===0||y===0||x===width-1||y===height-1?TileType.WALL:TileType.EMPTY));
 const rotations=Array.from({length:height},()=>Array.from({length:width},()=>0 as TileRotation));
 for(let y=0;y<Math.min(value.height,height);y++)for(let x=0;x<Math.min(value.width,width);x++){
  if(x===0||y===0||x===width-1||y===height-1)continue;
  let tile=value.tiles[y][x];
  if(tile===TileType.WALL&&((value.width<width&&x===value.width-1)||(value.height<height&&y===value.height-1)))tile=TileType.EMPTY;
  tiles[y][x]=tile;rotations[y][x]=value.rotations[y][x];
 }
 clearSpawnAreas(tiles,rotations);
 const rails=value.rails.filter(r=>r.gx>0&&r.gy>0&&r.gx<width-1&&r.gy<height-1&&tiles[r.gy]?.[r.gx]===TileType.EMPTY&&!isSpawnSafeTile(r.gx,r.gy,width,height)).map(r=>({...r}));
 return {version:2,name:value.name,width,height,tiles,rotations,rails};
}
function isEditorRailKind(v:unknown):v is EditorRailKind{return v==='straight'||v==='curve'||v==='fork'||v==='boost';}
export function normalizeCustomMapData(value:unknown):CustomMapData|null{
 if(!value||typeof value!=='object')return null;
 const c=value as {version?:number;name?:unknown;width?:number;height?:number;tiles?:unknown;rotations?:unknown;rails?:unknown},legacy=c.version===1,w=c.width,h=c.height;
 if((!legacy&&c.version!==2)||!Number.isInteger(w)||!Number.isInteger(h)||(w as number)<MIN_CUSTOM_MAP_WIDTH||(w as number)>MAX_CUSTOM_MAP_WIDTH||
  (h as number)<MIN_CUSTOM_MAP_HEIGHT||(h as number)>MAX_CUSTOM_MAP_HEIGHT||(legacy&&(w!==CUSTOM_MAP_WIDTH||h!==CUSTOM_MAP_HEIGHT))||
  !Array.isArray(c.tiles)||!Array.isArray(c.rotations)||c.tiles.length!==h||c.rotations.length!==h)return null;
 const tiles:TileType[][]=[],rotations:TileRotation[][]=[];
 for(let y=0;y<(h as number);y++){
  const tr=c.tiles[y],rr=c.rotations[y];if(!Array.isArray(tr)||!Array.isArray(rr)||tr.length!==w||rr.length!==w)return null;
  const t:TileType[]=[],r:TileRotation[]=[];
  for(let x=0;x<(w as number);x++){const tile=tr[x],rotation=rr[x];if(tile!==TileType.EMPTY&&tile!==TileType.WALL&&tile!==TileType.BLOCK)return null;if(!Number.isInteger(rotation)||rotation<0||rotation>3)return null;t.push(tile);r.push(rotation as TileRotation);}
  tiles.push(t);rotations.push(r);
 }
 const raw=legacy?[]:(c as {rails?:unknown}).rails;if(raw!==undefined&&!Array.isArray(raw))return null;
 const rails:CustomRailTile[]=[];
 for(const item of (Array.isArray(raw)?raw:[])){
  if(!item||typeof item!=='object')return null;const r=item as Partial<CustomRailTile>;
  if(!Number.isInteger(r.gx)||!Number.isInteger(r.gy)||(r.gx as number)<=0||(r.gy as number)<=0||(r.gx as number)>=(w as number)-1||(r.gy as number)>=(h as number)-1||
   !isEditorRailKind(r.kind)||!Number.isInteger(r.rotation)||(r.rotation as number)<0||(r.rotation as number)>3||tiles[r.gy as number]?.[r.gx as number]!==TileType.EMPTY||
   isSpawnSafeTile(r.gx as number,r.gy as number,w as number,h as number)||rails.some(q=>q.gx===r.gx&&q.gy===r.gy))return null;
  rails.push({gx:r.gx as number,gy:r.gy as number,kind:r.kind,rotation:r.rotation as TileRotation});
 }
 const name=typeof c.name==='string'?c.name.trim().slice(0,32):'';
 return {version:2,name:name||'Mi mapa',width:w as number,height:h as number,tiles,rotations,rails};
}
export function isCustomMapPlayable(value:unknown):boolean{
 const map=normalizeCustomMapData(value);return Boolean(map&&getSpawnSafeTiles(map.width,map.height).every(p=>map.tiles[p.y][p.x]===TileType.EMPTY&&!map.rails.some(r=>r.gx===p.x&&r.gy===p.y)));
}
export function saveCustomMap(value:unknown,storage?:MapStorage):boolean{
 const map=normalizeCustomMapData(value),target=resolveStorage(storage);if(!map||!target)return false;
 try{target.setItem(CUSTOM_MAP_STORAGE_KEY,JSON.stringify(map));return true;}catch{return false;}
}
export function loadSavedCustomMap(storage?:MapStorage):CustomMapData|null{
 const target=resolveStorage(storage);if(!target)return null;
 try{
  const current=target.getItem(CUSTOM_MAP_STORAGE_KEY);
  if(current){const parsed=normalizeCustomMapData(JSON.parse(current) as unknown);if(parsed)return parsed;}
  const legacy=target.getItem(LEGACY_CUSTOM_MAP_STORAGE_KEY);if(!legacy)return null;
  const migrated=normalizeCustomMapData(JSON.parse(legacy) as unknown);if(migrated)saveCustomMap(migrated,target);return migrated;
 }catch{return null;}
}
