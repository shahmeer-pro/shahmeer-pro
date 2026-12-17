import sharp from 'sharp';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function lerpHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/**
 * Builds 7 evenly-spaced accent shades from the 4 non-empty square colors.
 */
export function buildSevenShades(squares) {
  const stops = squares.slice(1); // 4 accent stops
  const shades = [];
  for (let i = 0; i < 7; i++) {
    const pos = (i / 6) * (stops.length - 1);
    const idx = Math.floor(pos);
    const frac = pos - idx;
    if (idx >= stops.length - 1) {
      shades.push(stops[stops.length - 1]);
    } else {
      shades.push(lerpHex(stops[idx], stops[idx + 1], frac));
    }
  }
  return shades;
}

/**
 * Reads the avatar image, crops to the face using sharp attention strategy,
 * resizes to 40x40 grayscale, and returns a 40x40 grid of luminance values + background mask.
 */
export async function loadAvatarGrid(avatarPath) {
  const { data } = await sharp(avatarPath)
    .resize(40, 40, {
      fit: 'cover',
      position: sharp.strategy.attention,
    })
    .greyscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const size = 40;
  const bgMask = new Uint8Array(size * size);

  // Flood-fill plain background from outer corners
  const corners = [0, size - 1, (size - 1) * size, size * size - 1];
  const queue = [];

  for (const c of corners) {
    if (bgMask[c]) continue;
    const seedLum = data[c];
    bgMask[c] = 1;
    queue.push({ idx: c, seed: seedLum });
  }

  let head = 0;
  while (head < queue.length) {
    const { idx, seed } = queue[head++];
    const x = idx % size;
    const y = (idx - x) / size;
    const neighbors = [];
    if (x > 0) neighbors.push(idx - 1);
    if (x < size - 1) neighbors.push(idx + 1);
    if (y > 0) neighbors.push(idx - size);
    if (y < size - 1) neighbors.push(idx + size);

    for (const n of neighbors) {
      if (bgMask[n]) continue;
      if (Math.abs(data[n] - seed) <= 22 && Math.abs(data[n] - data[idx]) <= 14) {
        bgMask[n] = 1;
        queue.push({ idx: n, seed });
      }
    }
  }

  // If flood-fill claimed too much (>60% of image), fall back to no background mask
  const bgCount = bgMask.reduce((a, b) => a + b, 0);
  if (bgCount > size * size * 0.6) {
    bgMask.fill(0);
  }

  return { size, luminance: data, bgMask };
}
