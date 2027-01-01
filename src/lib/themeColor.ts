import type { ThemePalette } from './constants';

const FALLBACK_PALETTE: ThemePalette = {
  accent: '#38bdf8',
  accentBright: '#a5f3fc',
  glassRgb: '10, 46, 78',
  edgeRgb: '165, 236, 255',
  tintRgb: '56, 189, 248',
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => clamp(x, 0, 255).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Samples a custom wallpaper DataURL on a tiny 16×16 offscreen canvas
 * and derives a harmonious dark liquid-glass palette so all containers
 * automatically match the user's chosen wallpaper color.
 */
export function extractPaletteFromImage(dataUrl: string): Promise<ThemePalette> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(FALLBACK_PALETTE);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max > 0 ? (max - min) / max : 0;
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          // Favor vivid mid-tones over near-black or pure-white pixels
          const weight = 0.25 + sat * 2.2 + (lum > 0.1 && lum < 0.85 ? 0.6 : 0);
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }

        if (weightSum === 0) return resolve(FALLBACK_PALETTE);
        const avgR = rSum / weightSum;
        const avgG = gSum / weightSum;
        const avgB = bSum / weightSum;
        const maxC = Math.max(avgR, avgG, avgB, 1);

        // Normalize bright accent while keeping glass tint dark & rich
        const boost = 225 / maxC;
        const accR = clamp(avgR * boost * 0.9 + 25, 90, 250);
        const accG = clamp(avgG * boost * 0.9 + 25, 90, 250);
        const accB = clamp(avgB * boost * 0.9 + 25, 90, 250);

        const brR = clamp(accR + (255 - accR) * 0.58, 170, 255);
        const brG = clamp(accG + (255 - accG) * 0.58, 170, 255);
        const brB = clamp(accB + (255 - accB) * 0.58, 170, 255);

        const glassR = clamp(avgR * 0.42 + 6, 8, 86);
        const glassG = clamp(avgG * 0.42 + 6, 8, 86);
        const glassB = clamp(avgB * 0.42 + 6, 8, 86);

        resolve({
          accent: rgbToHex(accR, accG, accB),
          accentBright: rgbToHex(brR, brG, brB),
          glassRgb: `${glassR}, ${glassG}, ${glassB}`,
          edgeRgb: `${brR}, ${brG}, ${brB}`,
          tintRgb: `${accR}, ${accG}, ${accB}`,
        });
      } catch {
        resolve(FALLBACK_PALETTE);
      }
    };
    img.onerror = () => resolve(FALLBACK_PALETTE);
    img.src = dataUrl;
  });
}
