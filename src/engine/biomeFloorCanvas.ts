import { type WallThemeId } from '../game/types';
import {
  BIOME_FLOOR_PALETTES,
  remapFloorPixel,
  type FloorPixelRemapOptions,
} from '../game/floorBiomePalette';

// Keyed strictly per sourceCanvas instance to prevent different 48x48 tiles
// from colliding and overwriting one another in cache.
const remappedCanvasCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

export function bakeRemappedFloorCanvas(
  sourceCanvas: HTMLCanvasElement,
  themeId: WallThemeId,
  options: FloorPixelRemapOptions = {}
): HTMLCanvasElement {
  if (themeId === 'stone' || !themeId) return sourceCanvas;
  const palette = BIOME_FLOOR_PALETTES[themeId];
  if (!palette) return sourceCanvas;

  const optsKey = `${themeId}|${options.preserveLava ? 1 : 0}|${options.isWaterTile ? 1 : 0}|${options.isWoodTile ? 1 : 0}`;
  let perSource = remappedCanvasCache.get(sourceCanvas);
  if (perSource) {
    const cached = perSource.get(optsKey);
    if (cached) return cached;
  } else {
    perSource = new Map<string, HTMLCanvasElement>();
    remappedCanvasCache.set(sourceCanvas, perSource);
  }

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx || w <= 0 || h <= 0) return sourceCanvas;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sourceCanvas, 0, 0);

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;
      const [nr, ng, nb, na] = remapFloorPixel(
        data[i],
        data[i + 1],
        data[i + 2],
        a,
        themeId,
        options
      );
      data[i] = nr;
      data[i + 1] = ng;
      data[i + 2] = nb;
      data[i + 3] = na;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    return sourceCanvas;
  }

  perSource.set(optsKey, canvas);
  return canvas;
}
