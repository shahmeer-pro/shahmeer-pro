import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(__dirname, '../../node_modules/@fontsource/jetbrains-mono/files');

const fontCache = new Map();

async function loadFont(weight) {
  if (fontCache.has(weight)) return fontCache.get(weight);
  const file = path.join(FONT_DIR, `jetbrains-mono-latin-${weight}-normal.woff2`);
  const buf = await fs.readFile(file);
  fontCache.set(weight, buf);
  return buf;
}

/**
 * Subsets JetBrains Mono to only the characters used in `text` and returns
 * inline @font-face CSS rules with base64 woff2 data URIs.
 */
export async function embedFontCss(text, weights = [400, 700]) {
  const uniqueChars = Array.from(new Set(String(text || '') + ' ')).join('');
  const rules = [];

  for (const weight of weights) {
    const rawBuf = await loadFont(weight);
    const subsetBuf = await subsetFont(rawBuf, uniqueChars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(subsetBuf).toString('base64');
    rules.push(
      `@font-face {\n` +
      `  font-family: 'JetBrains Mono';\n` +
      `  font-style: normal;\n` +
      `  font-weight: ${weight};\n` +
      `  src: url(data:font/woff2;base64,${b64}) format('woff2');\n` +
      `}`
    );
  }

  return rules.join('\n');
}
