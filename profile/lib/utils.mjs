import { createHash } from 'node:crypto';

/**
 * Escapes special XML characters so text is safe inside SVG elements.
 */
export function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Deterministic 7-character git-like short hash from input text.
 */
export function shortHash(text) {
  return createHash('sha256').update(String(text)).digest('hex').slice(0, 7);
}

/**
 * Deterministic PRNG (mulberry32) so card animations and grids are reproducible.
 */
export function createRng(seedInput) {
  let seed = 0;
  const str = String(seedInput);
  for (let i = 0; i < str.length; i++) {
    seed = (seed * 31 + str.charCodeAt(i)) >>> 0;
  }
  if (seed === 0) seed = 0x9e3779b9;

  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Formats an integer with commas.
 */
export function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

/**
 * Wraps text into lines of at most `maxChars` characters.
 */
export function wrapText(text, maxChars, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? last.slice(0, maxChars - 1).trimEnd() + '…' : last;
  }
  return lines;
}

/**
 * Generates CSS keyframe classes for staggered square pop-in animations.
 * Cycle is 12s: build (0% -> 24%), hold (24% -> 86%), clear (86% -> 94%), pause (94% -> 100%).
 * Resting state without animation is fully visible (opacity: 1, scale: 1).
 */
export function buildStaggerCss(bucketCount = 24, prefix = 'pop') {
  const rules = [];
  for (let i = 0; i < bucketCount; i++) {
    const startPct = +(0.5 + (i / Math.max(1, bucketCount - 1)) * 18.5).toFixed(2);
    const endPct = +(startPct + 4.5).toFixed(2);
    const kfName = `${prefix}Kf${i}`;
    rules.push(
      `.${prefix}-${i} { transform-box: fill-box; transform-origin: center; animation: ${kfName} 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; }\n` +
      `@keyframes ${kfName} {\n` +
      `  0%, ${startPct}% { opacity: 0; transform: scale(0.35); }\n` +
      `  ${endPct}%, 86% { opacity: 1; transform: scale(1); }\n` +
      `  93%, 100% { opacity: 0; transform: scale(0.35); }\n` +
      `}`
    );
  }
  return rules.join('\n');
}

/**
 * Common base CSS for all SVG cards (font, reduced-motion, crisp text).
 */
export function baseCardCss(fontFaceCss) {
  return `
${fontFaceCss}
text {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}
`.trim();
}

/**
 * Wraps card content in a valid SVG 1.1/2 root with rounded border background.
 */
export function wrapSvg({ width, height, theme, css, body, title }) {
  const titleEl = title ? `<title>${escapeXml(title)}</title>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title || 'Profile card')}">
  ${titleEl}
  <style>
    ${css}
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>
  ${body}
</svg>
`;
}
