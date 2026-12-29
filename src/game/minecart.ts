import {
  Direction,
  FloorLevel,
  GridPoint,
  MinecartEntity,
  CustomRailTile,
  TileType,
  RailKind,
  RailSegment,
  TILE_SIZE,
} from './types';
import { areOnSameFloor } from './platforms';
import {
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  isWalkableCrossingKey,
  isWaterSurfaceKey,
  resolveOrthoAutotile,
  type OrthoTileKey,
  type ResolvedOrthoTile,
} from '../engine/orthogonalAutotileAtlas';

export const MINECART_SIZE = 34;
export const MINECART_MAX_HP = 3;
export const MINECART_MAX_SPEED_PX = 276;
export const MINECART_BOOST_SPEED_MULT = 1.42;
export const MINECART_ARMOR_BREAK_SPEED_PX = 285;
export const MINECART_ACCEL_PX_S2 = 420;
export const MINECART_BRAKE_DECEL_PX_S2 = 640;
export const MINECART_IDLE_FRICTION_PX_S2 = 240;

const DIR_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export function railKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export function buildRailMap(rails: readonly RailSegment[]): Map<string, RailSegment> {
  const map=new Map<string,RailSegment>();
  for(const rail of rails)map.set(railKey(rail.gx,rail.gy),rail);
  return map;
}
const RAIL_DIRECTIONS:readonly Direction[]=['up','right','down','left'];
const RAIL_VECTORS:Record<Direction,{dx:number;dy:number}>={up:{dx:0,dy:-1},right:{dx:1,dy:0},down:{dx:0,dy:1},left:{dx:-1,dy:0}};
function rotateRailDirection(d:Direction,turns:number):Direction{return RAIL_DIRECTIONS[(RAIL_DIRECTIONS.indexOf(d)+turns)%4] as Direction;}
export function getEditorRailPorts(rail:CustomRailTile):Direction[]{
 if(rail.kind==='straight'||rail.kind==='boost')return rail.rotation%2===0?['up','down']:['left','right'];
 // Base fork matches editor glyph '┬' (down/left/right) and railDirectionsToEditorPiece rotation table.
 const base:Direction[]=rail.kind==='curve'?['up','right']:['down','left','right'];
 return base.map(d=>rotateRailDirection(d,rail.rotation));
}
export function pickRailWaterPlankKey(rail: CustomRailTile): OrthoTileKey {
  const ports = getEditorRailPorts(rail);
  const horiz = ports.includes('left') || ports.includes('right');
  const vert = ports.includes('up') || ports.includes('down');
  return vert && !horiz ? 'pathBridge_7' : 'pathBridge_6';
}
export function ensureWaterRailsHaveWalkablePlanks(params: {
  rails: readonly CustomRailTile[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles: readonly (readonly (string | null)[])[];
  platformOverlays: (OrthoTileKey | null)[][];
}): boolean {
  const { rails, voidMask, floorTiles, platformOverlays } = params;
  let changed = false;
  for (const rail of rails) {
    if (voidMask?.[rail.gy]?.[rail.gx]) continue;
    const fk = floorTiles[rail.gy]?.[rail.gx] ?? null;
    const ok = platformOverlays[rail.gy]?.[rail.gx] ?? null;
    if (isWaterSurfaceKey(fk) && !isWalkableCrossingKey(ok)) {
      if (!platformOverlays[rail.gy]) continue;
      platformOverlays[rail.gy][rail.gx] = pickRailWaterPlankKey(rail);
      changed = true;
    }
  }
  return changed;
}
export function directionsToOrthoMask(directions:readonly Direction[]):number{
 let mask=0;
 for(const d of directions){
  if(d==='up')mask|=ORTHO_DIR_N;
  else if(d==='right')mask|=ORTHO_DIR_E;
  else if(d==='down')mask|=ORTHO_DIR_S;
  else if(d==='left')mask|=ORTHO_DIR_W;
 }
 return mask;
}
/** Resolves the visual N/E/S/W connection bitmask for a gameplay RailSegment. */
export function resolveRailVisualMask(rail:RailSegment):number{
 if(rail.linkedConnections!==undefined){
  const active=[...rail.linkedConnections,...(rail.jumpConnections??[])];
  if(active.length>0)return directionsToOrthoMask(active);
 }
 return directionsToOrthoMask(rail.connections);
}
/** Resolves a gameplay RailSegment onto a real edge-to-edge pathRail_* sprite from the orthogonal tileset. */
export function resolveRailVisualTile(rail:RailSegment):ResolvedOrthoTile{
 const mask=resolveRailVisualMask(rail);
 return resolveOrthoAutotile('rail',mask,rail.gx,rail.gy);
}
/** Builds a flat track from editor pieces and leaves only intentional one-cell gaps jumpable. */
export function buildCustomMinecartTrackNetwork(customRails:readonly CustomRailTile[],floorTiles:readonly TileType[][]):{rails:RailSegment[];gapTiles:GridPoint[];spawnRails:RailSegment[]}{
 const byKey=new Map(customRails.map(r=>[railKey(r.gx,r.gy),r]));
 const basePorts=new Map(customRails.map(r=>[railKey(r.gx,r.gy),getEditorRailPorts(r)]));
 const ports=new Map<string,Direction[]>();
 for(const r of customRails){
  const k=railKey(r.gx,r.gy);
  const own=basePorts.get(k)??[];
  if(r.kind==='fork'&&RAIL_DIRECTIONS.every(d=>{
   const v=RAIL_VECTORS[d],nk=railKey(r.gx+v.dx,r.gy+v.dy),other=byKey.get(nk);
   return Boolean(other&&(other.kind==='fork'||(basePorts.get(nk)??[]).includes(OPPOSITE_DIR[d])));
  })){
   ports.set(k,[...RAIL_DIRECTIONS]);
  }else{
   ports.set(k,own);
  }
 }
 const gaps=new Map<string,GridPoint>();
 const rails=customRails.map((r):RailSegment=>{
  const own=ports.get(railKey(r.gx,r.gy))??getEditorRailPorts(r);
  const linked=own.filter(d=>{const v=RAIL_VECTORS[d],other=byKey.get(railKey(r.gx+v.dx,r.gy+v.dy));return Boolean(other&&(ports.get(railKey(other.gx,other.gy))??[]).includes(OPPOSITE_DIR[d]));});
  const jumps=own.filter(d=>{
   const v=RAIL_VECTORS[d],gx=r.gx+v.dx,gy=r.gy+v.dy;
   if(byKey.has(railKey(gx,gy))||floorTiles[gy]?.[gx]!==TileType.EMPTY)return false;
   const other=byKey.get(railKey(r.gx+2*v.dx,r.gy+2*v.dy));
   const connects=Boolean(other&&(ports.get(railKey(other.gx,other.gy))??[]).includes(OPPOSITE_DIR[d]));
   if(connects)gaps.set(railKey(gx,gy),{x:gx,y:gy});return connects;
  });
  return {gx:r.gx,gy:r.gy,kind:r.kind,connections:own,linkedConnections:linked,jumpConnections:jumps,elevation:0};
 });
 const railMap=buildRailMap(rails),visited=new Set<string>(),components:RailSegment[][]=[];
 for(const start of rails){
  const startKey=railKey(start.gx,start.gy);
  if(visited.has(startKey)||!(start.linkedConnections?.length||start.jumpConnections?.length))continue;
  const queue=[start],component:RailSegment[]=[];visited.add(startKey);
  while(queue.length){
   const node=queue.shift()!;component.push(node);
   const exits=[...(node.linkedConnections??[]),...(node.jumpConnections??[])];
   for(const d of exits){const v=RAIL_VECTORS[d],next=railMap.get(railKey(node.gx+v.dx,node.gy+v.dy))??railMap.get(railKey(node.gx+2*v.dx,node.gy+2*v.dy));if(!next)continue;
    const k=railKey(next.gx,next.gy);if(!visited.has(k)){visited.add(k);queue.push(next);}
   }
  }
  components.push(component);
 }
 components.sort((a,b)=>b.length-a.length);
 const component=components[0]??[],spawnRails:RailSegment[]=[];
 const spawnable=(r:RailSegment):RailSegment=>({...r,connections:[...(r.linkedConnections??[]),...(r.jumpConnections??[])]});
 if(component.length){const first=component[0];spawnRails.push(spawnable(first));const farthest=component.reduce((best,r)=>Math.hypot(r.gx-first.gx,r.gy-first.gy)>Math.hypot(best.gx-first.gx,best.gy-first.gy)?r:best,first);if(farthest!==first)spawnRails.push(spawnable(farthest));}
 return {rails,gapTiles:[...gaps.values()],spawnRails};
}

/**
 * Generates the standard flat perimeter railway loop. Ramps and elevated
 * viaduct rail pieces are removed; minecart jumping remains supported by
 * explicitly connected empty gaps in user-authored tracks.
 */
export function generateMinecartTrackNetwork(params:{width:number;height:number;isBoss:boolean;level?:number}):{rails:RailSegment[];gapTiles:GridPoint[];spawnRails:RailSegment[]} {
 const {width,height,level=1}=params;if(width<13||height<13)return{rails:[],gapTiles:[],spawnRails:[]};
 const biome=Math.floor((Math.max(1,level)-1)/4)%7;
 const minX=3,maxX=width-4-(width%2===0?1:0),minY=3,maxY=height-4-(height%2===0?1:0);
 if(maxX<=minX||maxY<=minY)return{rails:[],gapTiles:[],spawnRails:[]};
 const map=new Map<string,RailSegment>();
 const set=(gx:number,gy:number,kind:RailKind,connections:readonly Direction[])=>map.set(railKey(gx,gy),{gx,gy,kind,connections,elevation:0});
 set(minX,minY,'curve',['right','down']);set(maxX,minY,'curve',['left','down']);
 set(minX,maxY,'curve',['right','up']);set(maxX,maxY,'curve',['left','up']);
 for(let x=minX+1;x<maxX;x++){const boost=(biome===2||biome===5)&&(x===6||x===8);set(x,minY,boost?'boost':'straight',['left','right']);set(x,maxY,boost?'boost':'straight',['left','right']);}
 for(let y=minY+1;y<maxY;y++){set(minX,y,'straight',['up','down']);set(maxX,y,'straight',['up','down']);}
 // Keep the minecart's jump/collision mechanic active without adding a ramp or an elevated rail.
 const gapX=Math.floor((minX+maxX)/2);
 map.delete(railKey(gapX,minY));
 const launchRail=map.get(railKey(gapX-1,minY)),landingRail=map.get(railKey(gapX+1,minY));
 if(launchRail&&landingRail){launchRail.jumpConnections=['right'];landingRail.jumpConnections=['left'];}
 const rails=[...map.values()],spawnRails:RailSegment[]=[];const a=map.get(railKey(minX+1,minY)),b=map.get(railKey(maxX-1,maxY));if(a)spawnRails.push(a);if(b)spawnRails.push(b);
 return{rails,gapTiles:launchRail&&landingRail?[{x:gapX,y:minY}]:[],spawnRails};
}
/**
 * Returns every grid key that MUST remain free of interior walls, destructible blocks,
 * and trampolines so the track network and player corner access corridors stay 100% open.
 */
export function getReservedRailCorridorKeys(
  width: number,
  height: number,
  isBoss = false
): Set<string> {
  const { rails, gapTiles } = generateMinecartTrackNetwork({ width, height, isBoss });
  const keys = new Set<string>();
  for (const r of rails) {
    keys.add(railKey(r.gx, r.gy));
  }
  for (const g of gapTiles) {
    keys.add(railKey(g.x, g.y));
  }
  // Keep direct entry tiles from each player spawn corner to the perimeter loop clear
  if (width >= 15 && height >= 15) {
    const maxX = width - 4 - (width % 2 === 0 ? 1 : 0);
    const maxY = height - 4 - (height % 2 === 0 ? 1 : 0);
    const entries: GridPoint[] = [
      { x: 3, y: 2 },
      { x: 2, y: 3 },
      { x: maxX, y: 2 },
      { x: maxX + 1, y: 3 },
      { x: 3, y: maxY + 1 },
      { x: 2, y: maxY },
      { x: maxX, y: maxY + 1 },
      { x: maxX + 1, y: maxY },
    ];
    for (const pt of entries) {
      keys.add(railKey(pt.x, pt.y));
    }
  }
  return keys;
}

export function createMinecartEntity(
  id: string,
  rail: RailSegment,
  initialDir?: Direction,
  maxHp = MINECART_MAX_HP
): MinecartEntity {
  const x = rail.gx * TILE_SIZE + (TILE_SIZE - MINECART_SIZE) / 2;
  const y = rail.gy * TILE_SIZE + (TILE_SIZE - MINECART_SIZE) / 2;
  const dir = initialDir && rail.connections.includes(initialDir)
    ? initialDir
    : (rail.connections[0] ?? 'right');

  return {
    id,
    floorLevel: 0,
    x,
    y,
    gx: rail.gx,
    gy: rail.gy,
    width: MINECART_SIZE,
    height: MINECART_SIZE,
    dir,
    speedPxPerSec: 0,
    maxSpeedPxPerSec: MINECART_MAX_SPEED_PX,
    elevation: rail.elevation,
    isAirborne: false,
    airProgress: 0,
    airDurationMs: 0,
    airStartPx: x,
    airStartPy: y,
    airTargetPx: x,
    airTargetPy: y,
    maxArcHeight: 34,
    pitchRad: 0,
    wheelSpin: 0,
    riderPlayerId: null,
    ridingLockedDir: null,
    isBraking: false,
    brakeCooldownMs: 0,
    dismountLockMs: 0,
    hitFlashMs: 0,
    sparkCooldownMs: 0,
    hp: maxHp,
    maxHp,
  };
}

/**
 * Returns the set of tile keys currently occupied by intact ground-level minecarts.
 * Enemies treat these ground carts as solid walls.
 */
export function getMinecartObstacleTileKeys(
  minecarts: readonly MinecartEntity[],
  floorLevel: FloorLevel = 0
): Set<string> {
  const keys = new Set<string>();
  for (const cart of minecarts) {
    if (cart.hp <= 0 || (cart.floorLevel ?? 0) !== floorLevel) continue;
    if (cart.isAirborne || cart.elevation > 0) continue;
    const gx = Math.floor((cart.x + cart.width / 2) / TILE_SIZE);
    const gy = Math.floor((cart.y + cart.height / 2) / TILE_SIZE);
    keys.add(railKey(gx, gy));
  }
  return keys;
}

export function applyDamageToMinecart(
  cart: MinecartEntity,
  damage = 1
): { hit: boolean; destroyed: boolean; prevRiderId: string | null } {
  if (cart.hp <= 0 || damage <= 0) {
    return { hit: false, destroyed: cart.hp <= 0, prevRiderId: cart.riderPlayerId };
  }
  const prevRiderId = cart.riderPlayerId;
  cart.hp = Math.max(0, cart.hp - damage);
  cart.hitFlashMs = 260;
  const destroyed = cart.hp <= 0;
  if (destroyed) {
    cart.speedPxPerSec = 0;
    cart.riderPlayerId = null;
  }
  return { hit: true, destroyed, prevRiderId };
}

/**
 * Resolves enemy impact when ridden inside a Minecart:
 * - Standard 1 HP enemies (Araña / Volador): instant K.O., 0 rider damage, keeps rolling.
 * - 2 HP armored enemies (Escarabajo): at boosted armor-break speed, SHATTERS cleanly with
 *   0 rider damage & keeps rolling; at normal speed, K.O.s + 1 rider damage + recoil stop.
 * - > 2 HP / Mini-boss: heavy 3-dmg (boosted) or 2-dmg impact + 1 rider damage + recoil stop.
 */
export function resolveMinecartEnemyImpact(
  enemyHp: number,
  isMiniBoss = false,
  speedPxPerSec = 0
): {
  enemyDamage: number;
  enemyKilled: boolean;
  riderDamage: number;
  shouldRecoil: boolean;
  armorBreak: boolean;
} {
  const highSpeed = speedPxPerSec >= MINECART_ARMOR_BREAK_SPEED_PX;
  if (!isMiniBoss && enemyHp <= 1) {
    return {
      enemyDamage: 1,
      enemyKilled: true,
      riderDamage: 0,
      shouldRecoil: false,
      armorBreak: false,
    };
  }
  if (!isMiniBoss && enemyHp <= 2) {
    if (highSpeed) {
      return {
        enemyDamage: enemyHp,
        enemyKilled: true,
        riderDamage: 0,
        shouldRecoil: false,
        armorBreak: true,
      };
    }
    return {
      enemyDamage: enemyHp,
      enemyKilled: true,
      riderDamage: 1,
      shouldRecoil: true,
      armorBreak: false,
    };
  }
  const heavyDmg = highSpeed ? 3 : 2;
  return {
    enemyDamage: heavyDmg,
    enemyKilled: enemyHp <= heavyDmg,
    riderDamage: 1,
    shouldRecoil: true,
    armorBreak: highSpeed,
  };
}

export function getMinecartRamComboBonus(comboCount: number): number {
  const clamped = Math.min(5, Math.max(1, Math.trunc(comboCount)));
  return 100 * clamped;
}

/**
 * Resolves a head-on or overtaking collision between two intact ground-level minecarts.
 * Returns true when a metallic bounce occurred and both carts were separated & reversed.
 */
export function resolveMinecartVsMinecartBounce(
  cartA: MinecartEntity,
  cartB: MinecartEntity
): boolean {
  if (cartA.id === cartB.id) return false;
  if (cartA.hp <= 0 || cartB.hp <= 0) return false;
  if (cartA.isAirborne || cartB.isAirborne) return false;
  if (!areOnSameFloor(cartA.floorLevel, cartB.floorLevel)) return false;
  if (cartA.speedPxPerSec < 25 && cartB.speedPxPerSec < 25) return false;

  const dx = (cartB.x + cartB.width / 2) - (cartA.x + cartA.width / 2);
  const dy = (cartB.y + cartB.height / 2) - (cartA.y + cartA.height / 2);
  const minDist = (cartA.width + cartB.width) * 0.44;
  if (Math.hypot(dx, dy) > minDist) return false;

  const bumpSpeed = Math.max(95, Math.min(cartA.maxSpeedPxPerSec * 0.65, Math.max(cartA.speedPxPerSec, cartB.speedPxPerSec) * 0.6));
  cartA.dir = OPPOSITE_DIR[cartA.dir];
  cartB.dir = OPPOSITE_DIR[cartB.dir];
  cartA.speedPxPerSec = bumpSpeed;
  cartB.speedPxPerSec = bumpSpeed;
  cartA.hitFlashMs = Math.max(cartA.hitFlashMs, 140);
  cartB.hitFlashMs = Math.max(cartB.hitFlashMs, 140);

  // Separate slightly along their center line so they don't re-trigger immediately
  const dist = Math.max(1, Math.hypot(dx, dy));
  const push = Math.min(6, (minDist - dist) * 0.6 + 2);
  const nx = dx / dist;
  const ny = dy / dist;
  cartA.x -= nx * push;
  cartA.y -= ny * push;
  cartB.x += nx * push;
  cartB.y += ny * push;
  return true;
}

export interface MinecartCrashResult {
  crashed: true;
  prevRiderAId: string | null;
  prevRiderBId: string | null;
  mx: number;
  my: number;
}

/**
 * Resolves a collision between two intact ground-level minecarts by destroying BOTH
 * carts and clearing their riders so infinite bounce loops cannot occur.
 */
export function resolveMinecartVsMinecartCrash(
  cartA: MinecartEntity,
  cartB: MinecartEntity
): MinecartCrashResult | null {
  if (cartA.id === cartB.id) return null;
  if (cartA.hp <= 0 || cartB.hp <= 0) return null;
  if (cartA.isAirborne || cartB.isAirborne) return null;
  if (!areOnSameFloor(cartA.floorLevel, cartB.floorLevel)) return null;
  if (cartA.speedPxPerSec < 25 && cartB.speedPxPerSec < 25) return null;

  const acx = cartA.x + cartA.width / 2;
  const acy = cartA.y + cartA.height / 2;
  const bcx = cartB.x + cartB.width / 2;
  const bcy = cartB.y + cartB.height / 2;
  const minDist = (cartA.width + cartB.width) * 0.44;
  if (Math.hypot(bcx - acx, bcy - acy) > minDist) return null;

  const resA = applyDamageToMinecart(cartA, cartA.hp);
  const resB = applyDamageToMinecart(cartB, cartB.hp);
  return {
    crashed: true,
    prevRiderAId: resA.prevRiderId,
    prevRiderBId: resB.prevRiderId,
    mx: (acx + bcx) / 2,
    my: (acy + bcy) / 2,
  };
}

export interface RailChoiceResult {
  nextDir: Direction;
  shouldLaunch: boolean;
  targetGx: number;
  targetGy: number;
}

export function chooseNextRailDir(params: {
  rail: RailSegment;
  currentDir: Direction;
  desiredDir: Direction | null;
  railMap: ReadonlyMap<string, RailSegment>;
}): RailChoiceResult {
  const { rail, currentDir, desiredDir, railMap } = params;
  const vec = DIR_VECTORS[currentDir];

  // Check if moving forward hits a jump gap across 1 empty tile onto a landing rail (ramp <-> aerial)
  const frontExists = railMap.has(railKey(rail.gx + vec.dx, rail.gy + vec.dy));
  const landingRail = railMap.get(railKey(rail.gx + vec.dx * 2, rail.gy + vec.dy * 2));
  const adjacentRail=railMap.get(railKey(rail.gx+vec.dx,rail.gy+vec.dy));
  const adjacentConnects=Boolean(adjacentRail&&adjacentRail.connections.includes(OPPOSITE_DIR[currentDir]));
  const customJumpConnections=rail.jumpConnections;
  const isJumpLaunch=!adjacentConnects&&Boolean(landingRail)&&
    (customJumpConnections?customJumpConnections.includes(currentDir):((rail.kind==='ramp'&&rail.rampDir===currentDir)||rail.kind==='aerial'));

  if (isJumpLaunch && landingRail) {
    return {
      nextDir: currentDir,
      shouldLaunch: true,
      targetGx: landingRail.gx,
      targetGy: landingRail.gy,
    };
  }

  // Filter connections that actually exist on the track
  const validOutgoing=rail.connections.filter(d=>{
    const v=DIR_VECTORS[d],adj=railMap.get(railKey(rail.gx+v.dx,rail.gy+v.dy));
    if(adj)return rail.linkedConnections
      ? rail.linkedConnections.includes(d)&&adj.connections.includes(OPPOSITE_DIR[d])
      : adj.connections.includes(OPPOSITE_DIR[d]);
    if(rail.jumpConnections)return rail.jumpConnections.includes(d)&&Boolean(railMap.get(railKey(rail.gx+2*v.dx,rail.gy+2*v.dy)));
    return railMap.has(railKey(rail.gx+2*v.dx,rail.gy+2*v.dy))&&(rail.kind==='ramp'||rail.kind==='aerial');
  });

  if (validOutgoing.length === 0) {
    return { nextDir: OPPOSITE_DIR[currentDir], shouldLaunch: false, targetGx: rail.gx, targetGy: rail.gy };
  }

  const incomingOpposite = OPPOSITE_DIR[currentDir];

  // 1. Fork: prioritize non-reverse desiredDir if connected
  if (desiredDir && validOutgoing.includes(desiredDir) && desiredDir !== incomingOpposite) {
    return { nextDir: desiredDir, shouldLaunch: false, targetGx: rail.gx, targetGy: rail.gy };
  }

  // 2. Continue straight if valid
  if (validOutgoing.includes(currentDir)) {
    return { nextDir: currentDir, shouldLaunch: false, targetGx: rail.gx, targetGy: rail.gy };
  }

  // 3. Turn cleanly around a curve or fork (exclude incoming opposite if another turn exists)
  const nonReverse = validOutgoing.filter((d) => d !== incomingOpposite);
  if (nonReverse.length > 0) {
    if (desiredDir && nonReverse.includes(desiredDir)) {
      return { nextDir: desiredDir, shouldLaunch: false, targetGx: rail.gx, targetGy: rail.gy };
    }
    return { nextDir: nonReverse[0], shouldLaunch: false, targetGx: rail.gx, targetGy: rail.gy };
  }

  return { nextDir: validOutgoing[0], shouldLaunch: false, targetGx: rail.gx, targetGy: rail.gy };
}

export interface MinecartStepResult {
  launched: boolean;
  landed: boolean;
  emittedBrakeSpark: boolean;
  emittedRollSpark: boolean;
  emittedBoostBurst: boolean;
}

export function stepMinecartMovement(params: {
  cart: MinecartEntity;
  railMap: ReadonlyMap<string, RailSegment>;
  desiredDir: Direction | null;
  hasRider: boolean;
  dtMs: number;
}): MinecartStepResult {
  const { cart, railMap, desiredDir, hasRider, dtMs } = params;
  const result: MinecartStepResult = {
    launched: false,
    landed: false,
    emittedBrakeSpark: false,
    emittedRollSpark: false,
    emittedBoostBurst: false,
  };

  if (cart.hp <= 0 || dtMs <= 0) return result;
  const dtSec = dtMs / 1000;
  cart.hitFlashMs = Math.max(0, cart.hitFlashMs - dtMs);
  cart.dismountLockMs = Math.max(0, cart.dismountLockMs - dtMs);
  cart.brakeCooldownMs = Math.max(0, cart.brakeCooldownMs - dtMs);
  cart.sparkCooldownMs = Math.max(0, cart.sparkCooldownMs - dtMs);

  // 1. Airborne parabolic arc across ramp gaps
  if (cart.isAirborne) {
    cart.isBraking = false;
    const dur = Math.max(120, cart.airDurationMs);
    cart.airProgress = Math.min(1, cart.airProgress + dtMs / dur);
    const t = cart.airProgress;
    cart.x = cart.airStartPx + (cart.airTargetPx - cart.airStartPx) * t;
    cart.y = cart.airStartPy + (cart.airTargetPy - cart.airStartPy) * t;
    const arcDerivative = (1 - 2 * t) * 0.44;
    const sign = cart.dir === 'left' ? -1 : 1;
    cart.pitchRad = -arcDerivative * sign;
    cart.wheelSpin += cart.speedPxPerSec * dtSec * 0.08;

    if (t >= 1) {
      cart.isAirborne = false;
      cart.airProgress = 0;
      cart.pitchRad = 0;
      cart.x = cart.airTargetPx;
      cart.y = cart.airTargetPy;
      const landGx = Math.floor((cart.x + cart.width / 2) / TILE_SIZE);
      const landGy = Math.floor((cart.y + cart.height / 2) / TILE_SIZE);
      cart.gx = landGx;
      cart.gy = landGy;
      const landedRail = railMap.get(railKey(landGx, landGy));
      if (landedRail) {
        cart.elevation = landedRail.elevation;
      }
      result.landed = true;
    }
    return result;
  }

  // 2. Determine acceleration, braking, and steering on rail
  const currentTileCx = Math.floor((cart.x + cart.width / 2) / TILE_SIZE);
  const currentTileCy = Math.floor((cart.y + cart.height / 2) / TILE_SIZE);
  const currentRail = railMap.get(railKey(currentTileCx, currentTileCy));

  let wantsReverse = false;
  if (hasRider && desiredDir) {
    if (desiredDir === OPPOSITE_DIR[cart.dir]) {
      wantsReverse = true;
    } else if (cart.speedPxPerSec < 22 && currentRail && currentRail.connections.includes(desiredDir)) {
      cart.dir = desiredDir;
    }
  }

  if (wantsReverse && cart.speedPxPerSec > 18) {
    cart.isBraking = true;
    cart.speedPxPerSec = Math.max(0, cart.speedPxPerSec - MINECART_BRAKE_DECEL_PX_S2 * dtSec);
    if (cart.sparkCooldownMs <= 0) {
      cart.sparkCooldownMs = 70;
      result.emittedBrakeSpark = true;
    }
  } else {
    cart.isBraking = false;
    if (wantsReverse && cart.speedPxPerSec <= 18 && currentRail?.connections.includes(desiredDir!)) {
      cart.dir = desiredDir!;
      cart.speedPxPerSec = 55;
    } else if (hasRider) {
      if (cart.speedPxPerSec > cart.maxSpeedPxPerSec) {
        // Gentle turbo decay preserves boost-pad overspeed long enough for armor-breaking rams
        cart.speedPxPerSec = Math.max(cart.maxSpeedPxPerSec, cart.speedPxPerSec - 90 * dtSec);
      } else {
        cart.speedPxPerSec = Math.min(
          cart.maxSpeedPxPerSec,
          cart.speedPxPerSec + MINECART_ACCEL_PX_S2 * dtSec
        );
      }
    } else {
      cart.speedPxPerSec = Math.max(0, cart.speedPxPerSec - MINECART_IDLE_FRICTION_PX_S2 * dtSec);
    }
  }

  const totalDist = cart.speedPxPerSec * dtSec;
  if (totalDist <= 0.001) {
    cart.pitchRad = 0;
    return result;
  }

  const subSteps = Math.max(1, Math.ceil(totalDist / 5));
  const stepDist = totalDist / subSteps;

  for (let s = 0; s < subSteps; s++) {
    const cx = cart.x + cart.width / 2;
    const cy = cart.y + cart.height / 2;
    const gx = Math.floor(cx / TILE_SIZE);
    const gy = Math.floor(cy / TILE_SIZE);
    const rail = railMap.get(railKey(gx, gy));
    if (!rail) {
      cart.speedPxPerSec = 0;
      break;
    }

    cart.gx = gx;
    cart.gy = gy;
    cart.elevation = rail.elevation;

    const tileCenterX = (gx + 0.5) * TILE_SIZE;
    const tileCenterY = (gy + 0.5) * TILE_SIZE;
    const vec = DIR_VECTORS[cart.dir];

    // Axis-center stabilization perpendicular to travel direction
    if (vec.dx !== 0) {
      const diffY = tileCenterY - cy;
      cart.y += Math.sign(diffY) * Math.min(Math.abs(diffY), stepDist * 1.25);
    } else {
      const diffX = tileCenterX - cx;
      cart.x += Math.sign(diffX) * Math.min(Math.abs(diffX), stepDist * 1.25);
    }

    // Distance toward tile center along travel axis: > 0 means before center, <= 0 means passed center
    const signedToCenter = (tileCenterX - cx) * vec.dx + (tileCenterY - cy) * vec.dy;
    const willCrossCenter = signedToCenter >= 0 && signedToCenter <= stepDist + 0.5;

    if (willCrossCenter) {
      // Snap neatly onto rail tile center when transitioning direction or launching off a ramp
      const choice = chooseNextRailDir({
        rail,
        currentDir: cart.dir,
        desiredDir: hasRider ? desiredDir : null,
        railMap,
      });

      if (choice.shouldLaunch) {
        cart.x = tileCenterX - cart.width / 2;
        cart.y = tileCenterY - cart.height / 2;
        cart.isAirborne = true;
        cart.airProgress = 0;
        cart.airDurationMs = 360;
        cart.airStartPx = cart.x;
        cart.airStartPy = cart.y;
        cart.airTargetPx = choice.targetGx * TILE_SIZE + (TILE_SIZE - cart.width) / 2;
        cart.airTargetPy = choice.targetGy * TILE_SIZE + (TILE_SIZE - cart.height) / 2;
        cart.speedPxPerSec = Math.max(cart.speedPxPerSec, MINECART_MAX_SPEED_PX * 0.92);
        result.launched = true;
        break;
      }

      if (rail.kind === 'boost' && willCrossCenter) {
        cart.speedPxPerSec = Math.min(
          cart.maxSpeedPxPerSec * MINECART_BOOST_SPEED_MULT,
          cart.speedPxPerSec + 155
        );
        result.emittedRollSpark = true;
        result.emittedBoostBurst = true;
      }

      if (choice.nextDir !== cart.dir) {
        cart.x = tileCenterX - cart.width / 2;
        cart.y = tileCenterY - cart.height / 2;
        cart.dir = choice.nextDir;
        if (cart.sparkCooldownMs <= 0) {
          cart.sparkCooldownMs = 110;
          result.emittedRollSpark = true;
        }
      }
    }

    const activeVec = DIR_VECTORS[cart.dir];
    cart.x += activeVec.dx * stepDist;
    cart.y += activeVec.dy * stepDist;
    cart.wheelSpin += stepDist * 0.14;

    // Gentle incline pitch when riding ramps
    if (rail.kind === 'ramp' && rail.rampDir) {
      cart.pitchRad = rail.rampDir === 'right' ? -0.22 : 0.22;
    } else {
      cart.pitchRad = 0;
    }
  }

  return result;
}

export function findNearbyBoardableMinecart(params: {
  playerX: number;
  playerY: number;
  playerWidth: number;
  playerHeight: number;
  floorLevel?: FloorLevel;
  minecarts: readonly MinecartEntity[];
  maxDistPx?: number;
}): MinecartEntity | null {
  const { playerX, playerY, playerWidth, playerHeight, minecarts } = params;
  const floorLevel = params.floorLevel ?? 0;
  const maxDist = params.maxDistPx ?? 26;
  const pcx = playerX + playerWidth / 2;
  const pcy = playerY + playerHeight / 2;

  let best: MinecartEntity | null = null;
  let bestDist = maxDist;
  for (const cart of minecarts) {
    if (
      cart.hp <= 0 ||
      cart.riderPlayerId !== null ||
      cart.isAirborne ||
      cart.elevation > 0 ||
      !areOnSameFloor(cart.floorLevel, floorLevel)
    ) continue;
    if (cart.dismountLockMs > 0) continue;
    const ccx = cart.x + cart.width / 2;
    const ccy = cart.y + cart.height / 2;
    const dist = Math.hypot(ccx - pcx, ccy - pcy);
    if (dist <= bestDist) {
      bestDist = dist;
      best = cart;
    }
  }
  return best;
}

export const MINECART_MOUNT_INITIAL_SPEED_PX = 115;

/**
 * Returns the ground-level rail segment directly beneath the player's center,
 * or null when not standing on rails or on an elevated/secondary board.
 */
export function getRailSegmentAtPlayer(params: {
  playerX: number;
  playerY: number;
  playerWidth: number;
  playerHeight: number;
  railMap: ReadonlyMap<string, RailSegment>;
  floorLevel?: FloorLevel;
}): RailSegment | null {
  const floorLevel = params.floorLevel ?? 0;
  if (floorLevel !== 0) return null;
  const gx = Math.floor((params.playerX + params.playerWidth / 2) / TILE_SIZE);
  const gy = Math.floor((params.playerY + params.playerHeight / 2) / TILE_SIZE);
  return params.railMap.get(railKey(gx, gy)) ?? null;
}

/**
 * Finds the ground-level rail directly under the player or within `maxTileDist` tiles
 * (Chebyshev distance) so both players and bots can call a minecart when standing on or near rails.
 */
export function findNearestCallableRail(params: {
  playerX: number;
  playerY: number;
  playerWidth: number;
  playerHeight: number;
  railMap: ReadonlyMap<string, RailSegment>;
  floorLevel?: FloorLevel;
  maxTileDist?: number;
}): RailSegment | null {
  const floorLevel = params.floorLevel ?? 0;
  if (floorLevel !== 0) return null;
  const cx = params.playerX + params.playerWidth / 2;
  const cy = params.playerY + params.playerHeight / 2;
  const gx = Math.floor(cx / TILE_SIZE);
  const gy = Math.floor(cy / TILE_SIZE);
  const exact = params.railMap.get(railKey(gx, gy));
  if (exact) return exact;

  const maxDist = Math.max(0, Math.floor(params.maxTileDist ?? 1));
  if (maxDist === 0) return null;

  let best: RailSegment | null = null;
  let bestScore = Infinity;
  for (let dy = -maxDist; dy <= maxDist; dy++) {
    for (let dx = -maxDist; dx <= maxDist; dx++) {
      if (dx === 0 && dy === 0) continue;
      const rail = params.railMap.get(railKey(gx + dx, gy + dy));
      if (!rail) continue;
      const rcx = (rail.gx + 0.5) * TILE_SIZE;
      const rcy = (rail.gy + 0.5) * TILE_SIZE;
      const distSq = (rcx - cx) * (rcx - cx) + (rcy - cy) * (rcy - cy);
      if (distSq < bestScore) {
        bestScore = distSq;
        best = rail;
      }
    }
  }
  return best;
}

/**
 * Chooses the best initial travel direction when mounting a minecart on a rail tile.
 * Prefers the player's facing direction if it connects to a valid outgoing rail.
 */
export function pickInitialMinecartMountDir(
  rail: RailSegment,
  facingDir: Direction
): Direction {
  const outgoing =
    rail.linkedConnections !== undefined
      ? [...rail.linkedConnections, ...(rail.jumpConnections ?? [])]
      : rail.connections;
  if (outgoing.includes(facingDir)) return facingDir;
  if (outgoing.length > 0) return outgoing[0];
  if (rail.connections.includes(facingDir)) return facingDir;
  return rail.connections[0] ?? facingDir;
}

/**
 * Spawns and mounts a minecart directly on the player's current rail tile.
 * Used when the player presses E on rails instead of auto-spawning parked carts.
 */
export function mountMinecartOnRail(params: {
  id: string;
  playerId: string;
  rail: RailSegment;
  facingDir: Direction;
  floorLevel?: FloorLevel;
  maxHp?: number;
  initialSpeedPx?: number;
}): MinecartEntity {
  const dir = pickInitialMinecartMountDir(params.rail, params.facingDir);
  const cart = createMinecartEntity(params.id, params.rail, dir, params.maxHp ?? MINECART_MAX_HP);
  cart.floorLevel = params.floorLevel ?? 0;
  cart.riderPlayerId = params.playerId;
  cart.speedPxPerSec = params.initialSpeedPx ?? MINECART_MOUNT_INITIAL_SPEED_PX;
  return cart;
}

export interface BotMinecartRideProgress {
  elapsedMs: number;
  bestDist?: number;
  stallMs: number;
  recentTiles: string[];
}

export function shouldBotBoardMinecart(params: {
  rail: RailSegment;
  railMap: ReadonlyMap<string, RailSegment>;
  targetTile: GridPoint | null;
  targetKind?: string;
  hasDownedAlly?: boolean;
  dangerTiles?: ReadonlySet<string>;
}): boolean {
  const { rail, railMap, targetTile, targetKind, hasDownedAlly, dangerTiles } = params;
  if (hasDownedAlly || targetKind === 'rescue') return false;
  if (!targetTile) return false;
  if (rail.connections.length === 0) return false;

  const curKey = railKey(rail.gx, rail.gy);
  if (dangerTiles?.has(curKey)) return false;

  const curDist = Math.abs(rail.gx - targetTile.x) + Math.abs(rail.gy - targetTile.y);
  if (curDist <= 4) return false;

  // Explore connected rail component (bounded BFS) to verify the track isn't a tiny stub
  // and actually brings the bot closer to targetTile.
  const visited = new Set<string>([curKey]);
  const queue: Array<{ gx: number; gy: number; dist: number }> = [
    { gx: rail.gx, gy: rail.gy, dist: curDist },
  ];
  let bestRailDist = curDist;
  for (let head = 0; head < queue.length && visited.size < 28; head++) {
    const node = queue[head];
    const seg = railMap.get(railKey(node.gx, node.gy));
    if (!seg) continue;
    for (const conn of seg.connections) {
      const cv = DIR_VECTORS[conn];
      const nx = node.gx + cv.dx;
      const ny = node.gy + cv.dy;
      const nKey = railKey(nx, ny);
      if (visited.has(nKey)) continue;
      const nextSeg = railMap.get(nKey);
      if (!nextSeg) continue;
      visited.add(nKey);
      const d = Math.abs(nx - targetTile.x) + Math.abs(ny - targetTile.y);
      if (d < bestRailDist) bestRailDist = d;
      queue.push({ gx: nx, gy: ny, dist: d });
    }
  }

  if (visited.size < 3) return false;
  return bestRailDist <= curDist - 2;
}

export function getBotMinecartInput(params: {
  cart: MinecartEntity;
  railMap: ReadonlyMap<string, RailSegment>;
  targetTile: GridPoint | null;
  dangerTiles: ReadonlySet<string>;
  forceDismount?: boolean;
  dtMs?: number;
  rideProgress?: BotMinecartRideProgress;
}): {
  desiredDir: Direction | null;
  shouldDismount: boolean;
  exitReason?: 'off_rail' | 'forced' | 'arrived' | 'danger' | 'loop' | 'stall' | 'diverging' | 'timeout';
} {
  const { cart, railMap, targetTile, dangerTiles, forceDismount, dtMs = 0, rideProgress } = params;
  if (cart.isAirborne) {
    return { desiredDir: cart.dir, shouldDismount: false };
  }

  const gx = Math.floor((cart.x + cart.width / 2) / TILE_SIZE);
  const gy = Math.floor((cart.y + cart.height / 2) / TILE_SIZE);
  const rail = railMap.get(railKey(gx, gy));
  if (!rail) {
    return { desiredDir: null, shouldDismount: true, exitReason: 'off_rail' };
  }

  const curKey = railKey(gx, gy);
  const curOnSafeGround = cart.elevation === 0 && !dangerTiles.has(curKey);
  const vec = DIR_VECTORS[cart.dir];
  const nextGx = gx + vec.dx;
  const nextGy = gy + vec.dy;
  const nextKey = railKey(nextGx, nextGy);
  const distToTarget = targetTile ? Math.abs(gx - targetTile.x) + Math.abs(gy - targetTile.y) : Infinity;

  if (rideProgress) {
    rideProgress.elapsedMs += dtMs;
    const recent = rideProgress.recentTiles;
    const tileChanged = recent[0] !== curKey;
    if (tileChanged) {
      recent.unshift(curKey);
      if (recent.length > 8) recent.length = 8;
    }

    if (targetTile) {
      if (rideProgress.bestDist === undefined || distToTarget < rideProgress.bestDist) {
        rideProgress.bestDist = distToTarget;
        rideProgress.stallMs = 0;
      } else {
        rideProgress.stallMs += dtMs;
      }
    } else {
      rideProgress.stallMs += dtMs;
    }

    if (cart.speedPxPerSec < 16) {
      rideProgress.stallMs += dtMs * 1.4;
    }
  }

  if (curOnSafeGround) {
    // Immediate dismount when rescuing downed allies or otherwise forced off rails
    if (forceDismount) {
      return { desiredDir: null, shouldDismount: true, exitReason: 'forced' };
    }

    if (targetTile) {
      // Dismount smoothly 1-2 tiles away so bots walk straight onto target without overshooting
      if (distToTarget <= 2) {
        return { desiredDir: null, shouldDismount: true, exitReason: 'arrived' };
      }
      // If target is close (<= 6 tiles) and every rail branch moves farther away, dismount and walk directly
      if (distToTarget <= 6 && rail.connections.length > 0) {
        const minNeighborDist = rail.connections.reduce((best, conn) => {
          const cv = DIR_VECTORS[conn];
          return Math.min(best, Math.abs(gx + cv.dx - targetTile.x) + Math.abs(gy + cv.dy - targetTile.y));
        }, Infinity);
        if (minNeighborDist > distToTarget) {
          return { desiredDir: null, shouldDismount: true, exitReason: 'diverging' };
        }
      }
    }

    // Dodge imminent danger ahead if standing on safe ground tile
    if (dangerTiles.has(nextKey) && cart.speedPxPerSec < 140) {
      return { desiredDir: OPPOSITE_DIR[cart.dir], shouldDismount: true, exitReason: 'danger' };
    }

    // Anti-loop & stall detection: quickly exit minecart if oscillating, circling, stalled, or diverging
    if (rideProgress) {
      const recent = rideProgress.recentTiles;
      const isBounceLoop = recent.length >= 3 && recent[0] === recent[2];
      const curVisits = recent.filter((k) => k === curKey).length;
      if (isBounceLoop || curVisits >= 3) {
        return { desiredDir: null, shouldDismount: true, exitReason: 'loop' };
      }
      if (
        targetTile &&
        rideProgress.bestDist !== undefined &&
        distToTarget >= rideProgress.bestDist + 2 &&
        rideProgress.elapsedMs >= 650
      ) {
        return { desiredDir: null, shouldDismount: true, exitReason: 'diverging' };
      }
      if (rideProgress.stallMs >= 1350 || (cart.speedPxPerSec < 16 && rideProgress.elapsedMs >= 500)) {
        return { desiredDir: null, shouldDismount: true, exitReason: 'stall' };
      }
      if (rideProgress.elapsedMs >= 4200) {
        return { desiredDir: null, shouldDismount: true, exitReason: 'timeout' };
      }
    }
  }

  if (!targetTile) {
    return { desiredDir: cart.dir, shouldDismount: false };
  }

  // Evaluate each outgoing rail branch up to 3 rail steps ahead to avoid corner oscillation
  let bestDir: Direction = cart.dir;
  let bestScore = Infinity;
  for (const conn of rail.connections) {
    const cv = DIR_VECTORS[conn];
    const cx = gx + cv.dx;
    const cy = gy + cv.dy;
    const cKey = railKey(cx, cy);

    let lookX = cx;
    let lookY = cy;
    let prevDir: Direction = conn;
    let branchMinDist = Math.abs(cx - targetTile.x) + Math.abs(cy - targetTile.y);
    let branchDanger = dangerTiles.has(cKey) && cart.elevation === 0 ? 18 : 0;

    for (let step = 0; step < 2; step++) {
      const nextSeg = railMap.get(railKey(lookX, lookY));
      if (!nextSeg || nextSeg.connections.length === 0) break;
      const forwardOpts = nextSeg.connections.filter((d) => d !== OPPOSITE_DIR[prevDir]);
      const pickList = forwardOpts.length > 0 ? forwardOpts : nextSeg.connections;
      let chosenNext: Direction = pickList[0];
      let chosenScore = Infinity;
      for (const opt of pickList) {
        const ov = DIR_VECTORS[opt];
        const ox = lookX + ov.dx;
        const oy = lookY + ov.dy;
        const od = Math.abs(ox - targetTile.x) + Math.abs(oy - targetTile.y);
        if (od < chosenScore) {
          chosenScore = od;
          chosenNext = opt;
        }
      }
      const nv = DIR_VECTORS[chosenNext];
      lookX += nv.dx;
      lookY += nv.dy;
      prevDir = chosenNext;
      const d = Math.abs(lookX - targetTile.x) + Math.abs(lookY - targetTile.y);
      if (d < branchMinDist) branchMinDist = d;
      if (dangerTiles.has(railKey(lookX, lookY)) && cart.elevation === 0) {
        branchDanger += 6;
      }
    }

    const reversePenalty = conn === OPPOSITE_DIR[cart.dir] ? 2.6 : 0;
    const revisitPenalty = rideProgress?.recentTiles.includes(cKey) ? 2.2 : 0;
    const score = branchMinDist + branchDanger + reversePenalty + revisitPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestDir = conn;
    }
  }

  return { desiredDir: bestDir, shouldDismount: false };
}
