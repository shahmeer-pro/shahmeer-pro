import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');

async function main() {
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith('.svg')).sort();
  if (files.length === 0) {
    throw new Error('No SVG files found in profile/cards/');
  }

  let failures = 0;
  for (const file of files) {
    const fullPath = path.join(CARDS_DIR, file);
    const content = await fs.readFile(fullPath, 'utf8');
    const errs = [];

    if (!content.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
      errs.push('Missing XML declaration');
    }
    if (!content.includes('<svg xmlns="http://www.w3.org/2000/svg"') || !content.trimEnd().endsWith('</svg>')) {
      errs.push('Invalid <svg> root');
    }
    if (/<script\b/i.test(content)) {
      errs.push('Contains forbidden <script> tag');
    }
    if (!content.includes('data:font/woff2;base64,')) {
      errs.push('Missing embedded base64 JetBrains Mono font');
    }
    if (!content.includes('prefers-reduced-motion')) {
      errs.push('Missing prefers-reduced-motion rule');
    }
    // Check for unescaped ampersands outside XML entities
    const unescapedAmp = content.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, '').includes('&');
    if (unescapedAmp) {
      errs.push('Contains unescaped & character');
    }

    if (errs.length > 0) {
      failures++;
      console.error(`FAIL ${file}: ${errs.join('; ')}`);
    }
  }

  if (failures > 0) {
    process.exit(1);
  }
  console.log(`Validated ${files.length} SVG cards: all valid.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
