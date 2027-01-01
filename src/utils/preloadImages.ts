import { ALL_WORKOUT_SPLITS } from '../services/workoutSplitsService';

let preloaded = false;
const retainedImages: HTMLImageElement[] = [];

/**
 * Eagerly preloads and decodes all 18 bundled workout split images at startup
 * so cards and session heroes paint immediately with no lazy loading or flash.
 */
export function preloadSplitImages(): void {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;

  const uniqueUrls = Array.from(new Set(ALL_WORKOUT_SPLITS.map((item) => item.image)));
  for (const url of uniqueUrls) {
    const img = new Image();
    img.decoding = 'sync';
    img.src = url;
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {
        // Ignore decode errors on non-critical preload
      });
    }
    retainedImages.push(img);
  }
}
