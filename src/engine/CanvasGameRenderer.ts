import { CLASSIC_ARENA_PALETTE, getWorldBiomeByTheme } from '../game/powerups';
import {
  BombEntity,
  BossEntity,
  CameraMode,
  CollapseBlock,
  EnemyEntity,
  ExplosionEntity,
  FloatingText,
  GamePhase,
  ItemPickup,
  PlayerState,
  QualityLevel,
  TILE_SIZE,
  TileType,
  TrampolineEntity,
  WallThemeId,
} from '../game/types';
import {
  drawBlockTile2D,
  drawBomb2D,
  drawBoss2D,
  drawDirtTile2D,
  drawEnemy2D,
  drawExplosion2D,
  drawFloaters2D,
  drawFloorTile2D,
  drawPickup2D,
  drawPlayer2D,
  drawRoundedRect,
  drawTrampoline2D,
  drawWallTile2D,
  getTerrainSpriteVersion,
} from './sprites2d';

export interface RenderFrameInput {
  phase: GamePhase;
  cameraMode: CameraMode;
  tiles: TileType[][];
  dirtTiles?: boolean[][];
  gridRevision: number;
  mapSalt?: number;
  wallTheme?: WallThemeId;
  bombs: BombEntity[];
  explosions: ExplosionEntity[];
  items: ItemPickup[];
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  player: PlayerState;
  fallingBlocks: CollapseBlock[];
  floaters: FloatingText[];
  trampolines: TrampolineEntity[];
  shakeTrauma: number;
  animTimeMs: number;
  dtSec: number;
  quality: QualityLevel;
}

const TERRAIN_PADDING_TILES = 4;
const TERRAIN_PADDING_PX = TERRAIN_PADDING_TILES * TILE_SIZE;

interface Particle2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ay?: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export class CanvasGameRenderer {
  private mountEl: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private terrainCanvas: HTMLCanvasElement;
  private terrainCtx: CanvasRenderingContext2D;
  private resizeObserver: ResizeObserver;
  private resizeBound: () => void;
  private rafId: number | null = null;

  private viewportW = 1280;
  private viewportH = 720;
  private dpr = 1;

  private cachedTerrainRevision = -1;
  private cachedTerrainSpriteVersion = -1;
  private cachedMapSalt = 0;
  private cachedWallTheme: WallThemeId = 'stone';
  private cachedGridW = 0;
  private cachedGridH = 0;
  private cachedBgGrad: CanvasGradient | null = null;
  private cachedBgTheme: WallThemeId = 'stone';
  private cachedBgW = 0;
  private cachedBgH = 0;

  private camX = 360;
  private camY = 360;
  private camZoom = 1;

  private particles: Particle2D[] = [];

  constructor(mountEl: HTMLElement) {
    this.mountEl = mountEl;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'arcade-canvas block w-full h-full';
    this.canvas.setAttribute('aria-label', 'Tablero de Bomberman Arcade 2D');
    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this.terrainCanvas = document.createElement('canvas');
    const tCtx = this.terrainCanvas.getContext('2d');
    if (!tCtx) {
      throw new Error('Offscreen 2D canvas context unavailable');
    }
    tCtx.imageSmoothingEnabled = false;
    this.terrainCtx = tCtx;

    this.resizeBound = () => this.handleResize();
    this.handleResize();
    this.resizeObserver = new ResizeObserver(this.resizeBound);
    this.resizeObserver.observe(this.mountEl);
    window.addEventListener('resize', this.resizeBound);
  }

  private handleResize(): void {
    const rect = this.mountEl.getBoundingClientRect();
    const winW = window.innerWidth || 1280;
    const winH = window.innerHeight || 720;
    const w = Math.max(320, Math.floor(rect.width > 0 ? Math.min(rect.width, winW) : winW));
    const h = Math.max(240, Math.floor(rect.height > 0 ? Math.min(rect.height, winH) : winH));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);

    this.viewportW = w;
    this.viewportH = h;
    this.dpr = dpr;

    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private timerId: number | null = null;
  private lastLoopMs = 0;

  public scheduleNextFrame(cb: (nowMs: number) => void): void {
    const now = performance.now();
    const elapsed = now - this.lastLoopMs;
    this.lastLoopMs = now;
    if (elapsed < 14) {
      this.timerId = window.setTimeout(() => {
        this.timerId = null;
        this.rafId = window.requestAnimationFrame(cb);
      }, 16);
    } else {
      this.rafId = window.requestAnimationFrame(cb);
    }
  }

  public cancelScheduledFrame(): void {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public dispose(): void {
    this.cancelScheduledFrame();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.resizeBound);
    this.particles = [];
    if (this.canvas.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.canvas);
    }
  }

  public invalidateTerrain(): void {
    this.cachedTerrainRevision = -1;
  }

  public updateTerrainTile(
    gx: number,
    gy: number,
    tiles: TileType[][],
    mapSalt = 0,
    dirtTiles?: boolean[][],
    wallTheme: WallThemeId = 'stone'
  ): void {
    const tCtx = this.terrainCtx;
    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;

    const minX = Math.max(0, gx - 1);
    const maxX = Math.min(gridW - 1, gx + 1);
    const minY = Math.max(0, gy - 1);
    const maxY = Math.min(gridH - 1, gy + 1);

    tCtx.save();
    tCtx.translate(TERRAIN_PADDING_PX, TERRAIN_PADDING_PX);
    tCtx.beginPath();
    tCtx.rect(
      minX * TILE_SIZE,
      minY * TILE_SIZE,
      (maxX - minX + 1) * TILE_SIZE,
      (maxY - minY + 1) * TILE_SIZE
    );
    tCtx.clip();

    tCtx.clearRect(
      minX * TILE_SIZE,
      minY * TILE_SIZE,
      (maxX - minX + 1) * TILE_SIZE,
      (maxY - minY + 1) * TILE_SIZE
    );

    // Pass 1: Biome-tinted grass base
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        drawFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme);
      }
    }

    // Pass 2: Dirt remains (include 1 extra ring so overlapping dirt edges stay continuous)
    if (dirtTiles) {
      const dMinX = Math.max(0, minX - 1);
      const dMaxX = Math.min(gridW - 1, maxX + 1);
      const dMinY = Math.max(0, minY - 1);
      const dMaxY = Math.min(gridH - 1, maxY + 1);
      for (let ty = dMinY; ty <= dMaxY; ty++) {
        for (let tx = dMinX; tx <= dMaxX; tx++) {
          if (dirtTiles[ty]?.[tx] && tiles[ty][tx] !== TileType.WALL) {
            drawDirtTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE);
          }
        }
      }
    }

    // Pass 3: Walls and destructible blocks
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const tileType = tiles[ty][tx];
        if (tileType === TileType.WALL) {
          drawWallTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, CLASSIC_ARENA_PALETTE, tiles, wallTheme);
        } else if (tileType === TileType.BLOCK) {
          drawBlockTile2D(tCtx, tx * TILE_SIZE, ty * TILE_SIZE, CLASSIC_ARENA_PALETTE, tx, ty, mapSalt);
        }
      }
    }

    tCtx.restore();
  }

  public clearParticles(): void {
    this.particles = [];
  }

  public spawnBurstPx(px: number, py: number, colorHex: string, count: number, speedScale = 1): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (65 + Math.random() * 135) * speedScale;
      const maxLife = 0.24 + Math.random() * 0.24;
      this.particles.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3.5,
        color: colorHex,
        life: maxLife,
        maxLife,
      });
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  public spawnVentEmbersPx(px: number, py: number, count: number, intense = false): void {
    const palette = ['#fb923c', '#facc15', '#f97316', '#ffedd5'];
    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * (intense ? 26 : 18);
      const speedX = (Math.random() - 0.5) * (intense ? 46 : 24);
      const speedY = -(intense ? 75 + Math.random() * 95 : 28 + Math.random() * 44);
      const maxLife = intense ? 0.34 + Math.random() * 0.28 : 0.28 + Math.random() * 0.24;
      this.particles.push({
        x: px + spreadX,
        y: py - Math.random() * 6,
        vx: speedX,
        vy: speedY,
        ay: intense ? -65 : -35,
        size: intense ? 2 + Math.random() * 2 : 1.6 + Math.random() * 1.4,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: maxLife,
        maxLife,
      });
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  private ensureTerrainCache(
    tiles: TileType[][],
    gridRevision: number,
    mapSalt = 0,
    dirtTiles?: boolean[][],
    wallTheme: WallThemeId = 'stone'
  ): void {
    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;

    const spriteVersion = getTerrainSpriteVersion();
    if (
      this.cachedTerrainRevision === gridRevision &&
      this.cachedTerrainSpriteVersion === spriteVersion &&
      this.cachedMapSalt === mapSalt &&
      this.cachedWallTheme === wallTheme &&
      this.cachedGridW === gridW &&
      this.cachedGridH === gridH
    ) {
      return;
    }

    this.cachedTerrainRevision = gridRevision;
    this.cachedTerrainSpriteVersion = spriteVersion;
    this.cachedMapSalt = mapSalt;
    this.cachedWallTheme = wallTheme;
    this.cachedGridW = gridW;
    this.cachedGridH = gridH;

    const worldW = gridW * TILE_SIZE;
    const worldH = gridH * TILE_SIZE;
    const canvasW = worldW + TERRAIN_PADDING_PX * 2;
    const canvasH = worldH + TERRAIN_PADDING_PX * 2;
    if (this.terrainCanvas.width !== canvasW || this.terrainCanvas.height !== canvasH) {
      this.terrainCanvas.width = canvasW;
      this.terrainCanvas.height = canvasH;
    }

    const tCtx = this.terrainCtx;
    tCtx.clearRect(0, 0, canvasW, canvasH);
    tCtx.save();
    tCtx.translate(TERRAIN_PADDING_PX, TERRAIN_PADDING_PX);

    // Pass 1: Biome-tinted grass sprite field covers the entire arena and outer meadow border seamlessly.
    for (let gy = -TERRAIN_PADDING_TILES; gy < gridH + TERRAIN_PADDING_TILES; gy++) {
      for (let gx = -TERRAIN_PADDING_TILES; gx < gridW + TERRAIN_PADDING_TILES; gx++) {
        drawFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme);
      }
    }

    // Pass 2: Explosion-scorched dirt remains sit over grass and merge organically across blasted tiles.
    if (dirtTiles) {
      for (let gy = 0; gy < gridH; gy++) {
        for (let gx = 0; gx < gridW; gx++) {
          if (dirtTiles[gy]?.[gx] && tiles[gy][gx] !== TileType.WALL) {
            drawDirtTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE);
          }
        }
      }
    }

    // Pass 3: Walls and destructible blocks sit cleanly on top of grass/dirt.
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        const tile = tiles[gy][gx];
        if (tile === TileType.WALL) {
          drawWallTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, tiles, wallTheme);
        } else if (tile === TileType.BLOCK) {
          drawBlockTile2D(tCtx, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, gx, gy, mapSalt);
        }
      }
    }
    tCtx.restore();
  }

  private updateParticles(dtSec: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dtSec;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (p.ay) {
        p.vy += p.ay * dtSec;
      }
      p.vx *= Math.max(0, 1 - 4.5 * dtSec);
      p.vy *= Math.max(0, 1 - 4.5 * dtSec);
    }
  }

  private updateCamera2D(
    phase: GamePhase,
    cameraMode: CameraMode,
    player: PlayerState,
    worldW: number,
    worldH: number,
    dtSec: number,
    hasBossHud: boolean
  ): { topInset: number } {
    const topHudMargin = phase === 'playing' ? (hasBossHud ? 104 : 74) : 16;
    const sidePad = this.viewportW < 640 ? 10 : 28;
    const bottomPad = this.viewportW < 640 ? 16 : 24;

    const availW = Math.max(200, this.viewportW - sidePad * 2);
    const availH = Math.max(200, this.viewportH - topHudMargin - bottomPad);
    const fitZoom = Math.min(availW / worldW, availH / worldH);

    if (phase === 'title') {
      this.camZoom += (fitZoom * 1.03 - this.camZoom) * Math.min(1, dtSec * 8);
      this.camX += (worldW * 0.45 - this.camX) * Math.min(1, dtSec * 6);
      this.camY += (worldH * 0.5 - this.camY) * Math.min(1, dtSec * 6);
      return { topInset: 0 };
    }

    if (cameraMode === 'action') {
      const targetZoom = Math.max(fitZoom * 1.48, Math.min(1.65, fitZoom * 1.6));
      const px = player.x + player.width / 2;
      const py = player.y + player.height / 2;
      const halfVisW = availW / (2 * targetZoom);
      const halfVisH = availH / (2 * targetZoom);

      const clampedX =
        halfVisW * 2 >= worldW ? worldW / 2 : Math.max(halfVisW, Math.min(worldW - halfVisW, px));
      const clampedY =
        halfVisH * 2 >= worldH ? worldH / 2 : Math.max(halfVisH, Math.min(worldH - halfVisH, py));

      const smooth = Math.min(1, dtSec * 9.5);
      this.camZoom += (targetZoom - this.camZoom) * smooth;
      this.camX += (clampedX - this.camX) * smooth;
      this.camY += (clampedY - this.camY) * smooth;
      return { topInset: topHudMargin - bottomPad };
    }

    const smooth = Math.min(1, dtSec * 10);
    this.camZoom += (fitZoom - this.camZoom) * smooth;
    this.camX += (worldW / 2 - this.camX) * smooth;
    this.camY += (worldH / 2 - this.camY) * smooth;
    return { topInset: topHudMargin - bottomPad };
  }

  public render(input: RenderFrameInput): void {
    const {
      phase,
      cameraMode,
      tiles,
      dirtTiles,
      gridRevision,
      mapSalt = 0,
      wallTheme = 'stone',
      bombs,
      explosions,
      items,
      enemies,
      boss,
      player,
      fallingBlocks,
      floaters,
      trampolines,
      shakeTrauma,
      animTimeMs,
      dtSec,
    } = input;

    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;

    const worldW = gridW * TILE_SIZE;
    const worldH = gridH * TILE_SIZE;

    this.ensureTerrainCache(tiles, gridRevision, mapSalt, dirtTiles, wallTheme);
    this.updateParticles(dtSec);
    const { topInset } = this.updateCamera2D(
      phase,
      cameraMode,
      player,
      worldW,
      worldH,
      dtSec,
      Boolean(boss && !boss.defeated)
    );

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. World biome deep arena backdrop
    const biome = getWorldBiomeByTheme(wallTheme);
    ctx.fillStyle = biome.backdropColor || CLASSIC_ARENA_PALETTE.background;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    if (
      !this.cachedBgGrad ||
      this.cachedBgTheme !== wallTheme ||
      this.cachedBgW !== this.viewportW ||
      this.cachedBgH !== this.viewportH
    ) {
      const bgGrad = ctx.createRadialGradient(
        this.viewportW / 2,
        this.viewportH / 2,
        40,
        this.viewportW / 2,
        this.viewportH / 2,
        Math.max(this.viewportW, this.viewportH) * 0.7
      );
      bgGrad.addColorStop(0, biome.backdropGlow || 'rgba(34, 197, 94, 0.10)');
      bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
      this.cachedBgGrad = bgGrad;
      this.cachedBgTheme = wallTheme;
      this.cachedBgW = this.viewportW;
      this.cachedBgH = this.viewportH;
    }
    ctx.fillStyle = this.cachedBgGrad;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    // 2. Camera transform + trauma screen shake
    const shakeMag = shakeTrauma * shakeTrauma * 11;
    const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const centerScreenX = this.viewportW / 2 + shakeX;
    const centerScreenY = this.viewportH / 2 + topInset * 0.5 + shakeY;

    ctx.translate(centerScreenX, centerScreenY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // Soft arena shadow sits below the terrain, so it cannot cover gameplay tiles.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    drawRoundedRect(ctx, -6, -6, worldW + 12, worldH + 14, 10);
    ctx.fill();

    // 3. Cached static tiles plus the surrounding grass field.
    ctx.drawImage(this.terrainCanvas, -TERRAIN_PADDING_PX, -TERRAIN_PADDING_PX);

    // 3b. Trampolines (Trampolines / Vents / Springs)
    for (const t of trampolines) {
      drawTrampoline2D(ctx, t.gx * TILE_SIZE, t.gy * TILE_SIZE, t.phase, animTimeMs);
    }

    // 4. Revealed Powerups & Spotted Beast Eggs
    for (const item of items) {
      if (tiles[item.gy]?.[item.gx] !== TileType.BLOCK) {
        drawPickup2D(ctx, item, animTimeMs);
      }
    }

    // 5. Grounded & sliding bombs
    for (const bomb of bombs) {
      if (bomb.state !== 'CARRIED' && bomb.state !== 'THROWN') {
        drawBomb2D(ctx, bomb, player, animTimeMs);
      }
    }

    // 6. Explosions
    for (const exp of explosions) {
      drawExplosion2D(ctx, exp);
    }

    // 7. Enemies, Boss, Player (drawn after grounded bombs/flames; when jumping, player floats clearly above!)
    for (const enemy of enemies) {
      drawEnemy2D(ctx, enemy, animTimeMs);
    }
    if (boss) {
      drawBoss2D(ctx, boss, animTimeMs);
    }
    if (phase !== 'title') {
      drawPlayer2D(ctx, player, animTimeMs);
    }

    // 8. Carried & airborne thrown bombs render on top of player/arena
    for (const bomb of bombs) {
      if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') {
        drawBomb2D(ctx, bomb, player, animTimeMs);
      }
    }

    // 9. Falling Collapse Monoliths
    for (const fb of fallingBlocks) {
      const px = fb.gx * TILE_SIZE;
      const py = fb.gy * TILE_SIZE;
      const dropOffset = (1 - fb.progress) * 90;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.35 + fb.progress * 0.65);
      drawWallTile2D(ctx, fb.gx, fb.gy, px, py - dropOffset, CLASSIC_ARENA_PALETTE, tiles, wallTheme);
      ctx.restore();
    }

    // 10. Particle bursts
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 11. Floating combat/pickup text
    drawFloaters2D(ctx, floaters);

    ctx.restore();
  }
}
