export type StealthSubjectKind =
  | 'self_or_ally'
  | 'ally_stealth'
  | 'rival_player'
  | 'monster'
  | 'boss_or_miniboss'
  | 'mount_loose'
  | 'hazard';

export type StealthVisibilityMode = 'hidden' | 'silhouette' | 'clear';

export interface StealthVisibilityResult {
  mode: StealthVisibilityMode;
  silhouetteAlpha: number;
  showBeastCrest: boolean;
  crestAlpha: number;
}

export interface StealthObserverPoint {
  x: number;
  y: number;
}

export const STEALTH_REVEAL_RADIUS_TILES = 3.0;
export const STEALTH_SELF_ALPHA_IDLE = 0.20;
export const STEALTH_SELF_ALPHA_RUSTLING = 0.26;
export const STEALTH_ALLY_ALPHA_IDLE = 0.48;
export const STEALTH_ALLY_ALPHA_RUSTLING = 0.58;
export const STEALTH_ENTITY_ALPHA_IDLE = 0.16;
export const STEALTH_ENTITY_ALPHA_RUSTLING = 0.22;
export const STEALTH_HAZARD_SILHOUETTE_ALPHA = 0.22;
export const STEALTH_BEAST_CREST_ALPHA = 0.90;

/**
 * Returns the Euclidean distance (in tiles) from a world position to the closest
 * vision-sharing observer who is currently inside intact stealth vegetation.
 * Returns Infinity when no vision-sharing observer is inside vegetation.
 */
export function getNearestStealthObserverDistanceTiles(
  targetX: number,
  targetY: number,
  stealthObservers: readonly StealthObserverPoint[],
  tileSize: number
): number {
  if (stealthObservers.length === 0 || tileSize <= 0) return Infinity;
  let bestPx = Infinity;
  for (let i = 0; i < stealthObservers.length; i++) {
    const obs = stealthObservers[i];
    const dist = Math.hypot(targetX - obs.x, targetY - obs.y);
    if (dist < bestPx) bestPx = dist;
  }
  return bestPx / tileSize;
}

/**
 * Single source of truth for stealth vegetation visibility.
 *
 * Rules:
 * - Vegetation canopy itself always renders at 100% opacity.
 * - Self / vision-sharing allies inside vegetation render as a faint silhouette over the canopy.
 * - Teammate Bomberman in Infection mode (`ally_stealth`) are always visible to each other inside bushes.
 * - Rival Bombermen & regular monsters inside vegetation are completely hidden unless an observer
 *   is ALSO inside intact vegetation and within <= 3.0 tiles (then shown as a faint silhouette).
 * - Bosses, mini-bosses, and mounts always peek their upper crest above the canopy; their body
 *   follows the same faint silhouette rule when an observer is inside and close.
 * - Bombs, flames, and traps inside vegetation show a faint silhouette from outside (or > 3.0 tiles)
 *   and become clearly visible when an observer is inside and within <= 3.0 tiles.
 */
export function resolveStealthVisibility(params: {
  subject: StealthSubjectKind;
  observerInStealth: boolean;
  nearestStealthObserverDistTiles: number;
  targetRustling?: boolean;
  strictStealth?: boolean;
}): StealthVisibilityResult {
  const {
    subject,
    observerInStealth,
    nearestStealthObserverDistTiles,
    targetRustling = false,
    strictStealth = false,
  } = params;

  const isCloseInside =
    observerInStealth &&
    Number.isFinite(nearestStealthObserverDistTiles) &&
    nearestStealthObserverDistTiles <= STEALTH_REVEAL_RADIUS_TILES;

  if (subject === 'self_or_ally') {
    return {
      mode: 'silhouette',
      silhouetteAlpha: targetRustling ? STEALTH_SELF_ALPHA_RUSTLING : STEALTH_SELF_ALPHA_IDLE,
      showBeastCrest: false,
      crestAlpha: 0,
    };
  }

  if (subject === 'ally_stealth') {
    return {
      mode: 'silhouette',
      silhouetteAlpha: targetRustling ? STEALTH_ALLY_ALPHA_RUSTLING : STEALTH_ALLY_ALPHA_IDLE,
      showBeastCrest: false,
      crestAlpha: 0,
    };
  }

  if (subject === 'hazard') {
    if (isCloseInside) {
      return {
        mode: 'clear',
        silhouetteAlpha: 1,
        showBeastCrest: false,
        crestAlpha: 0,
      };
    }
    return {
      mode: 'silhouette',
      silhouetteAlpha: STEALTH_HAZARD_SILHOUETTE_ALPHA,
      showBeastCrest: false,
      crestAlpha: 0,
    };
  }

  if (subject === 'boss_or_miniboss' || subject === 'mount_loose') {
    if (isCloseInside) {
      return {
        mode: 'silhouette',
        silhouetteAlpha: targetRustling ? STEALTH_ENTITY_ALPHA_RUSTLING : STEALTH_ENTITY_ALPHA_IDLE,
        showBeastCrest: true,
        crestAlpha: STEALTH_BEAST_CREST_ALPHA,
      };
    }
    return {
      mode: 'hidden',
      silhouetteAlpha: 0,
      showBeastCrest: true,
      crestAlpha: STEALTH_BEAST_CREST_ALPHA,
    };
  }

  // 'rival_player' | 'monster'
  if (strictStealth && subject === 'rival_player') {
    return {
      mode: 'hidden',
      silhouetteAlpha: 0,
      showBeastCrest: false,
      crestAlpha: 0,
    };
  }
  if (isCloseInside) {
    return {
      mode: 'silhouette',
      silhouetteAlpha: targetRustling ? STEALTH_ENTITY_ALPHA_RUSTLING : STEALTH_ENTITY_ALPHA_IDLE,
      showBeastCrest: false,
      crestAlpha: 0,
    };
  }
  return {
    mode: 'hidden',
    silhouetteAlpha: 0,
    showBeastCrest: false,
    crestAlpha: 0,
  };
}
