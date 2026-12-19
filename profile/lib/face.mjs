import fs from 'node:fs';

/**
 * Reads the photo, crops it to the face and reduces it to a 40x40 grid.
 * Returns, per cell, a brightness 0..1 and whether the cell is part of the head (the rest is plain background).
 */
export async function loadFace(cfg) {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    throw new Error('sharp is not installed. Run "npm install" first.');
  }
  const { file, crop, head } = cfg.photo;
  if (!fs.existsSync(file)) throw new Error(`Photo not found: ${file}`);

  // Apply the EXIF orientation first so the crop coordinates match what you see.
  const upright = await sharp(file).rotate().toBuffer();
  const N = 40;
  const { data } = await sharp(upright)
    .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
    .resize(N * 4, N * 4, { fit: 'fill', kernel: 'lanczos3' })
    .greyscale()
    .clahe({ width: 8, height: 8, maxSlope: 3 }) // local contrast so eyes, nose and hairline show at 40x40
    .resize(N, N, { fit: 'fill', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lum = Array.from(data, (v) => v / 255);

  // Which cells are the person and which are plain background? Prefer a subject mask image
  // (white = person, same size as the photo); fall back to a simple ellipse around the head.
  let mask;
  if (cfg.photo.mask && fs.existsSync(cfg.photo.mask)) {
    const m = await sharp(cfg.photo.mask)
      .greyscale()
      .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
      .resize(N, N, { fit: 'fill', kernel: 'lanczos3' })
      .raw()
      .toBuffer();
    mask = Array.from(m, (v) => v > 120);
  } else {
    mask = lum.map((_, i) => {
      const x = ((i % N) + 0.5) / N;
      const y = (Math.floor(i / N) + 0.5) / N;
      return ((x - head.cx) / head.rx) ** 2 + ((y - head.cy) / head.ry) ** 2 <= 1;
    });
  }

  // Stretch contrast using only the cells inside the head.
  const inside = lum.filter((_, i) => mask[i]).sort((a, b) => a - b);
  const lo = inside[Math.floor(inside.length * 0.03)] ?? 0;
  const hi = inside[Math.floor(inside.length * 0.97)] ?? 1;
  const norm = lum.map((v) => Math.min(1, Math.max(0, (v - lo) / Math.max(0.001, hi - lo))));

  return { size: N, lum: norm, mask };
}

/** Seven levels (1..7) or 0 for background. `invert` flips the shades for dark mode. */
export function faceLevels(face, invert) {
  return face.lum.map((v, i) => {
    if (!face.mask[i]) return 0;
    const t = invert ? v : 1 - v; // light mode: dark features get the strongest shade
    return 1 + Math.min(6, Math.floor(Math.pow(t, 0.9) * 7));
  });
}
