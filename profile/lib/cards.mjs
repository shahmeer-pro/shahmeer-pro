import {
  escapeXml,
  shortHash,
  createRng,
  formatNumber,
  wrapText,
  buildStaggerCss,
  baseCardCss,
  wrapSvg,
} from './utils.mjs';
import { embedFontCss } from './font.mjs';
import { renderIconSvg } from './icons.mjs';
import { renderPixelTextMatrix } from './pixel-font.mjs';
import { buildSevenShades } from './avatar.mjs';

function sampleBadge(theme, x, y) {
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="94" height="22" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
      <text x="47" y="15" text-anchor="middle" font-size="10.5" font-weight="700" fill="${theme.secondaryText}">Sample data</text>
    </g>
  `;
}

/**
 * 1. Header Card (1280x420)
 */
export async function renderHeaderCard({ config, avatarGrid, data, theme, mode }) {
  const width = 1280;
  const height = 420;
  const shades = buildSevenShades(theme.squares);
  const nameMatrix = renderPixelTextMatrix(config.headerName || 'MEER');

  const textForFont = [
    config.role,
    config.location,
    `@${config.githubUsername}`,
  ].join('');
  const fontCss = await embedFontCss(textForFont, [400, 700]);

  // Avatar 40x40 grid on the left
  const avSize = avatarGrid.size;
  const avPitch = 8.5;
  const avSquare = 7;
  const avX0 = 44;
  const avY0 = 41;
  const avSquares = [];

  for (let y = 0; y < avSize; y++) {
    for (let x = 0; x < avSize; x++) {
      const idx = y * avSize + x;
      const isBg = avatarGrid.bgMask[idx] === 1;
      let fill = theme.squares[0];
      if (!isBg) {
        const lum = avatarGrid.luminance[idx] / 255;
        // Flip shades between light and dark mode so it always reads as a face
        const shadeFloat = mode === 'light' ? (1 - lum) * 6 : lum * 6;
        const shadeIdx = Math.max(0, Math.min(6, Math.round(shadeFloat)));
        fill = shades[shadeIdx];
      }
      const bucket = Math.floor(((x + y) / (avSize * 2 - 2)) * 23);
      const px = +(avX0 + x * avPitch).toFixed(1);
      const py = +(avY0 + y * avPitch).toFixed(1);
      avSquares.push(
        `<rect class="pop-${bucket}" x="${px}" y="${py}" width="${avSquare}" height="${avSquare}" rx="2" fill="${fill}"/>`
      );
    }
  }

  // Name pixel grid on the right backed by the real 53-week contribution graph
  const nameRows = nameMatrix.length; // 7
  const nameCols = nameMatrix[0].length;
  const weeks = data?.calendar?.weeks || [];
  const gridCols = Math.max(53, nameCols + 4);
  const gridRows = 9; // 1 padding row top + 7 contribution days + 1 padding row bottom
  const padLeft = Math.floor((gridCols - nameCols) / 2);
  const padTop = 1;

  const gPitch = 15;
  const gSquare = 12;
  const gX0 = 428;
  const gY0 = 72;

  const levelToBgIdx = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 2,
    FOURTH_QUARTILE: 3,
  };

  const gridSquares = [];
  const nameCssRules = [];

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const px = +(gX0 + c * gPitch).toFixed(1);
      const py = +(gY0 + r * gPitch).toFixed(1);
      const mr = r - padTop;
      const mc = c - padLeft;
      const isName =
        mr >= 0 && mr < nameRows && mc >= 0 && mc < nameCols && nameMatrix[mr][mc];

      const day = mr >= 0 && mr < 7 ? weeks[c]?.contributionDays?.[mr] : null;
      const bgLevel = day ? (levelToBgIdx[day.contributionLevel] ?? 0) : 0;
      const bgFill = theme.squares[bgLevel];

      if (isName) {
        // Starts as random contribution square, lights up left-to-right, then soft light sweeps across
        const litCol = Math.round((c / Math.max(1, gridCols - 1)) * 18);
        const startPct = 4 + litCol;
        const litPct = startPct + 4;
        const sweepStart = 32 + Math.round((c / Math.max(1, gridCols - 1)) * 16);
        const sweepPeak = sweepStart + 5;
        const sweepEnd = sweepStart + 10;
        const kf = `nameLit_${r}_${c}`;
        const litColor = theme.squares[4];
        const sweepColor = mode === 'dark' ? '#FFFFFF' : '#E1141A';

        nameCssRules.push(
          `.nl-${r}-${c} { animation: ${kf} 12s ease-in-out infinite; }\n` +
          `@keyframes ${kf} {\n` +
          `  0%, ${startPct}% { fill: ${bgFill}; opacity: 0.85; }\n` +
          `  ${litPct}%, ${sweepStart}% { fill: ${litColor}; opacity: 1; }\n` +
          `  ${sweepPeak}% { fill: ${sweepColor}; opacity: 1; }\n` +
          `  ${sweepEnd}%, 88% { fill: ${litColor}; opacity: 1; }\n` +
          `  95%, 100% { fill: ${bgFill}; opacity: 0.85; }\n` +
          `}`
        );

        gridSquares.push(
          `<rect class="nl-${r}-${c}" x="${px}" y="${py}" width="${gSquare}" height="${gSquare}" rx="3.5" fill="${litColor}"/>`
        );
      } else {
        const bucket = Math.floor((c / Math.max(1, gridCols - 1)) * 20);
        gridSquares.push(
          `<rect class="pop-${bucket}" x="${px}" y="${py}" width="${gSquare}" height="${gSquare}" rx="3.5" fill="${bgFill}"/>`
        );
      }
    }
  }

  const css = [
    baseCardCss(fontCss),
    buildStaggerCss(24, 'pop'),
    nameCssRules.join('\n'),
  ].join('\n');

  const body = `
    <g>${avSquares.join('')}</g>
    <g>${gridSquares.join('')}</g>
    <line x1="428" y1="268" x2="1232" y2="268" stroke="${theme.border}" stroke-width="1.5"/>
    <text x="428" y="308" font-size="21" font-weight="700" fill="${theme.text}">${escapeXml(config.role)}</text>
    <g transform="translate(428, 336)">
      <rect x="0" y="2" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
      <text x="22" y="13" font-size="15" font-weight="400" fill="${theme.secondaryText}">${escapeXml(config.location)}</text>
      <rect x="260" y="2" width="12" height="12" rx="3" fill="${theme.squares[2]}"/>
      <text x="282" y="13" font-size="15" font-weight="400" fill="${theme.secondaryText}">@${escapeXml(config.githubUsername)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    css,
    body,
    title: `${config.headerName} — ${config.role}`,
  });
}

/**
 * 2. About Card — git log --graph panel (1280x270)
 */
export async function renderAboutCard({ config, theme }) {
  const width = 1280;
  const commits = (config.about || []).slice(0, 5);
  const rowH = 44;
  const startY = 82;
  const height = Math.max(240, startY + commits.length * rowH + 26);

  const headerCmd = '$ git log --graph --oneline';
  const rowsData = commits.map((c, i) => ({
    hash: shortHash(`${c.message}|${c.date}|${i}`),
    head: i === 0 ? '(HEAD -> main)' : '',
    message: c.message,
    date: c.date,
  }));

  const allText = [
    headerCmd,
    ...rowsData.flatMap((r) => [r.hash, r.head, r.message, r.date]),
  ].join('');
  const fontCss = await embedFontCss(allText, [400, 700]);

  const lineLength = Math.max(40, (commits.length - 1) * rowH);
  const lineCss = `
    .branch-line {
      stroke-dasharray: ${lineLength};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-out infinite;
    }
    @keyframes drawBranch {
      0%, 2% { stroke-dashoffset: ${lineLength}; }
      22%, 86% { stroke-dashoffset: 0; }
      94%, 100% { stroke-dashoffset: ${lineLength}; }
    }
  `;

  const rowsSvg = rowsData.map((r, i) => {
    const y = startY + i * rowH;
    const bucket = Math.min(23, i * 5 + 2);
    const headBadge = r.head
      ? `<text x="166" y="${y + 5}" font-size="13.5" font-weight="700" fill="${theme.squares[4]}">${escapeXml(r.head)}</text>`
      : '';
    const msgX = r.head ? 298 : 166;
    return `
      <g class="pop-${bucket}">
        <rect x="49" y="${y - 7}" width="14" height="14" rx="3.5" fill="${i === 0 ? theme.squares[4] : theme.squares[3]}" stroke="${theme.card}" stroke-width="2"/>
        <text x="84" y="${y + 5}" font-size="14" font-weight="700" fill="${theme.squares[3]}">${escapeXml(r.hash)}</text>
        ${headBadge}
        <text x="${msgX}" y="${y + 5}" font-size="14.5" font-weight="400" fill="${theme.text}">${escapeXml(r.message)}</text>
        <text x="1236" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondaryText}">${escapeXml(r.date)}</text>
      </g>
    `;
  }).join('');

  const css = [baseCardCss(fontCss), buildStaggerCss(24, 'pop'), lineCss].join('\n');

  const body = `
    <rect x="36" y="24" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <text x="58" y="35" font-size="14" font-weight="700" fill="${theme.secondaryText}">${escapeXml(headerCmd)}</text>
    <line x1="36" y1="52" x2="1244" y2="52" stroke="${theme.border}" stroke-width="1"/>
    <line class="branch-line" x1="56" y1="${startY}" x2="56" y2="${startY + Math.max(0, commits.length - 1) * rowH}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'About — git log' });
}

/**
 * 3. Stack Card — 8 square tiles per row flipping in one by one (1280x316)
 */
export async function renderStackCard({ config, theme, mode }) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileW = 136;
  const tileH = 104;
  const gapX = 16;
  const gapY = 16;
  const startX = 40;
  const startY = 70;
  const height = startY + rows * tileH + (rows - 1) * gapY + 32;

  const title = '// TECH STACK';
  const subtitle = `${tools.length} tools`;
  const allText = [title, subtitle, ...tools.map((t) => t.name)].join('');
  const fontCss = await embedFontCss(allText, [400, 700]);

  const flipCssRules = [];
  const tilesSvg = tools.map((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);

    const startPct = +(1 + (i / Math.max(1, tools.length - 1)) * 18).toFixed(2);
    const endPct = +(startPct + 5).toFixed(2);
    const kf = `flipTile${i}`;
    flipCssRules.push(
      `.tile-${i} { transform-box: fill-box; transform-origin: center; animation: ${kf} 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; }\n` +
      `@keyframes ${kf} {\n` +
      `  0%, ${startPct}% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }\n` +
      `  ${endPct}%, 86% { opacity: 1; transform: scaleX(1) scaleY(1); }\n` +
      `  93%, 100% { opacity: 0; transform: scaleX(0.15) scaleY(0.85); }\n` +
      `}`
    );

    const iconSvg = renderIconSvg(tool.icon || tool.name, {
      x: x + tileW / 2 - 16,
      y: y + 20,
      size: 32,
      mode,
    });

    return `
      <g class="tile-${i}">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.5"/>
        ${iconSvg}
        <text x="${x + tileW / 2}" y="${y + 82}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${theme.text}">${escapeXml(tool.name)}</text>
      </g>
    `;
  }).join('');

  const css = [baseCardCss(fontCss), flipCssRules.join('\n')].join('\n');

  const body = `
    <rect x="40" y="24" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <text x="62" y="35" font-size="14" font-weight="700" fill="${theme.secondaryText}">${escapeXml(title)}</text>
    <text x="1240" y="35" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondaryText}">${escapeXml(subtitle)}</text>
    ${tilesSvg}
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'Tech Stack' });
}

/**
 * 4. Stats Card — half width (630x320), towers of stacked blocks on log scale
 */
export async function renderStatsCard({ data, theme }) {
  const width = 630;
  const height = 320;
  const title = '// GITHUB STATS';

  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const allText = [
    title,
    data.isSample ? 'Sample data' : '',
    ...metrics.flatMap((m) => [m.label, formatNumber(m.value)]),
  ].join('');
  const fontCss = await embedFontCss(allText, [400, 700]);

  const maxBlocks = 10;
  const maxVal = Math.max(10, ...metrics.map((m) => m.value));
  const blockW = 64;
  const blockH = 13;
  const blockGap = 4;
  const baseBottomY = 266;
  const colPositions = [74, 184, 294, 404, 514];

  const dropCssRules = [];
  const towersSvg = [];

  metrics.forEach((m, colIdx) => {
    const cx = colPositions[colIdx];
    const x = cx - blockW / 2;
    const count =
      m.value <= 0
        ? 0
        : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks)));

    for (let b = 0; b < count; b++) {
      const y = baseBottomY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, count - 1)) * 3));
      const delayPct = +(1 + colIdx * 2 + b * 1.1).toFixed(2);
      const endPct = +(delayPct + 4).toFixed(2);
      const kf = `dropBlock_${colIdx}_${b}`;

      dropCssRules.push(
        `.blk-${colIdx}-${b} { animation: ${kf} 12s cubic-bezier(0.22, 1, 0.36, 1) infinite; }\n` +
        `@keyframes ${kf} {\n` +
        `  0%, ${delayPct}% { opacity: 0; transform: translateY(-24px); }\n` +
        `  ${endPct}%, 86% { opacity: 1; transform: translateY(0); }\n` +
        `  93%, 100% { opacity: 0; transform: translateY(-24px); }\n` +
        `}`
      );

      towersSvg.push(
        `<rect class="blk-${colIdx}-${b}" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3.5" fill="${theme.squares[shadeIdx]}"/>`
      );
    }

    // Ghost empty slot outline at base if count === 0
    if (count === 0) {
      towersSvg.push(
        `<rect x="${x}" y="${baseBottomY - blockH - blockGap}" width="${blockW}" height="${blockH}" rx="3.5" fill="${theme.squares[0]}"/>`
      );
    }

    const topY = baseBottomY - Math.max(1, count) * (blockH + blockGap) - 10;
    const numBucket = Math.min(23, colIdx * 4 + 6);
    towersSvg.push(
      `<text class="pop-${numBucket}" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(formatNumber(m.value))}</text>`
    );
    towersSvg.push(
      `<text x="${cx}" y="292" text-anchor="middle" font-size="12.5" font-weight="400" fill="${theme.secondaryText}">${escapeXml(m.label)}</text>`
    );
  });

  const css = [baseCardCss(fontCss), buildStaggerCss(24, 'pop'), dropCssRules.join('\n')].join('\n');
  const body = `
    <rect x="28" y="24" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <text x="50" y="35" font-size="14" font-weight="700" fill="${theme.secondaryText}">${escapeXml(title)}</text>
    ${data.isSample ? sampleBadge(theme, width - 122, 18) : ''}
    ${towersSvg.join('')}
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'GitHub Stats' });
}

/**
 * 5. Languages Card — half width (630x320), 10x10 waffle grid where 1 square = 1%
 */
export async function renderLanguagesCard({ data, theme }) {
  const width = 630;
  const height = 320;
  const title = '// TOP LANGUAGES';

  const rawLangs = (data.languages || []).slice(0, 5);
  const palette = [
    theme.squares[4],
    theme.squares[3],
    theme.squares[2],
    theme.squares[1],
    theme.secondaryText,
  ];

  // Allocate exact integer counts summing to 100
  const totalPct = rawLangs.reduce((s, l) => s + l.percentage, 0) || 100;
  const normalized = rawLangs.map((l, i) => ({
    name: l.name,
    pct: (l.percentage / totalPct) * 100,
    cells: Math.round((l.percentage / totalPct) * 100),
    color: palette[i % palette.length],
  }));

  let cellSum = normalized.reduce((s, l) => s + l.cells, 0);
  if (normalized.length > 0 && cellSum !== 100) {
    normalized[0].cells += 100 - cellSum;
  }

  const allText = [
    title,
    data.isSample ? 'Sample data' : '',
    ...normalized.flatMap((l) => [l.name, `${l.pct.toFixed(1)}%`]),
  ].join('');
  const fontCss = await embedFontCss(allText, [400, 700]);

  // Build 100 cell colors
  const cellColors = [];
  for (const lang of normalized) {
    for (let k = 0; k < lang.cells && cellColors.length < 100; k++) {
      cellColors.push(lang.color);
    }
  }
  while (cellColors.length < 100) {
    cellColors.push(theme.squares[0]);
  }

  const gridX0 = 32;
  const gridY0 = 72;
  const cellSize = 18;
  const cellGap = 3.5;
  const pitch = cellSize + cellGap;
  const cellsSvg = [];

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = +(gridX0 + c * pitch).toFixed(1);
    const y = +(gridY0 + r * pitch).toFixed(1);
    const bucket = Math.floor((i / 99) * 23);
    cellsSvg.push(
      `<rect class="pop-${bucket}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${cellColors[i]}"/>`
    );
  }

  const legendX = 286;
  const legendY0 = 84;
  const legendSvg = normalized.map((l, i) => {
    const y = legendY0 + i * 40;
    const bucket = Math.min(23, i * 4 + 3);
    return `
      <g class="pop-${bucket}">
        <rect x="${legendX}" y="${y}" width="16" height="16" rx="4" fill="${l.color}"/>
        <text x="${legendX + 28}" y="${y + 13}" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(l.name)}</text>
        <text x="598" y="${y + 13}" text-anchor="end" font-size="13.5" font-weight="400" fill="${theme.secondaryText}">${escapeXml(l.pct.toFixed(1))}%</text>
      </g>
    `;
  }).join('');

  const css = [baseCardCss(fontCss), buildStaggerCss(24, 'pop')].join('\n');
  const body = `
    <rect x="28" y="24" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <text x="50" y="35" font-size="14" font-weight="700" fill="${theme.secondaryText}">${escapeXml(title)}</text>
    ${data.isSample ? sampleBadge(theme, width - 122, 18) : ''}
    ${cellsSvg.join('')}
    ${legendSvg}
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'Top Languages' });
}

/**
 * Computes streak stats and indices from contribution calendar weeks.
 */
function computeStreaks(calendar) {
  const days = [];
  for (const w of calendar.weeks || []) {
    for (const d of w.contributionDays || []) {
      days.push(d);
    }
  }

  let longestLen = 0;
  let longestStartIdx = -1;
  let longestEndIdx = -1;

  let curLen = 0;
  let curStartIdx = 0;

  for (let i = 0; i < days.length; i++) {
    if (days[i].contributionCount > 0) {
      if (curLen === 0) curStartIdx = i;
      curLen++;
      if (curLen >= longestLen) {
        longestLen = curLen;
        longestStartIdx = curStartIdx;
        longestEndIdx = i;
      }
    } else {
      curLen = 0;
    }
  }

  // Current streak (from end, allowing today to be 0 if yesterday was active)
  let activeLen = 0;
  let activeStartIdx = days.length - 1;
  let activeEndIdx = days.length - 1;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx--;
    activeEndIdx = idx;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    activeLen++;
    activeStartIdx = idx;
    idx--;
  }

  const fmtRange = (s, e) => (s >= 0 && e >= s && days[s] && days[e] ? `${days[s].date} - ${days[e].date}` : 'No active days');

  return {
    days,
    total: calendar.totalContributions || 0,
    totalRange: days.length ? `${days[0].date} - ${days[days.length - 1].date}` : '',
    longestLen,
    longestStartIdx,
    longestEndIdx,
    longestRange: fmtRange(longestStartIdx, longestEndIdx),
    currentLen: activeLen,
    currentRange: activeLen > 0 ? fmtRange(activeStartIdx, activeEndIdx) : '0 days',
  };
}

/**
 * 6. Streak Card (1280x290)
 */
export async function renderStreakCard({ data, theme, mode }) {
  const width = 1280;
  const height = 290;
  const title = '// CONTRIBUTION STREAK';
  const streak = computeStreaks(data.calendar);

  const statItems = [
    { label: 'Total Contributions', value: formatNumber(streak.total), range: streak.totalRange },
    { label: 'Current Streak', value: `${streak.currentLen} days`, range: streak.currentRange },
    { label: 'Longest Streak', value: `${streak.longestLen} days`, range: streak.longestRange },
  ];

  const allText = [
    title,
    data.isSample ? 'Sample data' : '',
    ...statItems.flatMap((s) => [s.label, s.value, s.range]),
  ].join('');
  const fontCss = await embedFontCss(allText, [400, 700]);

  const weeks = data.calendar.weeks || [];
  const sq = 12;
  const gap = 3;
  const pitch = sq + gap;
  const gX0 = 40;
  const gY0 = 92;

  const levelToIdx = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const streakCssRules = [];
  const graphSvg = [];
  let flatIdx = 0;

  weeks.forEach((w, wIdx) => {
    (w.contributionDays || []).forEach((d, dIdx) => {
      const x = gX0 + wIdx * pitch;
      const y = gY0 + dIdx * pitch;
      const baseShade = theme.squares[levelToIdx[d.contributionLevel] ?? 0];
      const inLongest =
        streak.longestLen > 0 &&
        flatIdx >= streak.longestStartIdx &&
        flatIdx <= streak.longestEndIdx;

      if (inLongest) {
        const step = flatIdx - streak.longestStartIdx;
        const popPct = +(16 + (step / Math.max(1, streak.longestLen)) * 16).toFixed(2);
        const litPct = +(popPct + 2.5).toFixed(2);
        const kf = `streakDay_${flatIdx}`;
        const highlight = mode === 'dark' ? '#FFFFFF' : '#1E0B0C';

        streakCssRules.push(
          `.sd-${flatIdx} { animation: ${kf} 12s ease-out infinite; }\n` +
          `@keyframes ${kf} {\n` +
          `  0%, 3% { opacity: 0; fill: ${baseShade}; }\n` +
          `  8%, ${popPct}% { opacity: 1; fill: ${baseShade}; }\n` +
          `  ${litPct}%, 86% { opacity: 1; fill: ${highlight}; }\n` +
          `  93%, 100% { opacity: 0; fill: ${baseShade}; }\n` +
          `}`
        );

        graphSvg.push(
          `<rect class="sd-${flatIdx}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${highlight}" stroke="${theme.squares[4]}" stroke-width="1.4"/>`
        );
      } else {
        const bucket = Math.floor((wIdx / Math.max(1, weeks.length - 1)) * 18);
        graphSvg.push(
          `<rect class="pop-${bucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.5" fill="${baseShade}"/>`
        );
      }
      flatIdx++;
    });
  });

  const statsX = 876;
  const statsSvg = statItems.map((s, i) => {
    const y = 72 + i * 66;
    const bucket = Math.min(23, 10 + i * 4);
    return `
      <g class="pop-${bucket}">
        <rect x="${statsX}" y="${y}" width="364" height="54" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${statsX + 14}" y="${y + 15}" width="10" height="24" rx="3" fill="${theme.squares[4 - i]}"/>
        <text x="${statsX + 36}" y="${y + 23}" font-size="12" font-weight="400" fill="${theme.secondaryText}">${escapeXml(s.label)}</text>
        <text x="${statsX + 36}" y="${y + 42}" font-size="12" font-weight="400" fill="${theme.secondaryText}">${escapeXml(s.range)}</text>
        <text x="${statsX + 348}" y="${y + 34}" text-anchor="end" font-size="18" font-weight="700" fill="${theme.text}">${escapeXml(s.value)}</text>
      </g>
    `;
  }).join('');

  const css = [baseCardCss(fontCss), buildStaggerCss(24, 'pop'), streakCssRules.join('\n')].join('\n');
  const body = `
    <rect x="40" y="24" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <text x="62" y="35" font-size="14" font-weight="700" fill="${theme.secondaryText}">${escapeXml(title)}</text>
    ${data.isSample ? sampleBadge(theme, width - 134, 18) : ''}
    ${graphSvg.join('')}
    ${statsSvg}
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'Contribution Streak' });
}

/**
 * 7a. Projects Heading Card (1280x76)
 */
export async function renderProjectsHeadingCard({ config, theme }) {
  const width = 1280;
  const height = 76;
  const title = '// FEATURED PROJECTS';
  const sub = `${(config.projects || []).length} repositories`;
  const fontCss = await embedFontCss(title + sub, [400, 700]);
  const css = [baseCardCss(fontCss), buildStaggerCss(10, 'pop')].join('\n');

  const dots = [1, 2, 3, 4]
    .map((s, idx) => `<rect class="pop-${idx * 2}" x="${40 + idx * 18}" y="32" width="12" height="12" rx="3" fill="${theme.squares[s]}"/>`)
    .join('');

  const body = `
    ${dots}
    <text x="122" y="43" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(title)}</text>
    <text x="1240" y="43" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondaryText}">${escapeXml(sub)}</text>
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'Featured Projects' });
}

/**
 * 7b. Single Project Card — half width (630x220)
 */
export async function renderProjectCard({ project, index, theme }) {
  const width = 630;
  const height = 220;
  const descLines = wrapText(project.description, 56, 2);
  const tags = (project.tags || []).slice(0, 3);

  const allText = [
    project.name,
    ...descLines,
    project.language,
    ...tags,
  ].join('');
  const fontCss = await embedFontCss(allText, [400, 700]);
  const css = [baseCardCss(fontCss), buildStaggerCss(16, 'pop')].join('\n');

  const descSvg = descLines
    .map((line, i) => `<text x="32" y="${84 + i * 22}" font-size="13.5" font-weight="400" fill="${theme.secondaryText}">${escapeXml(line)}</text>`)
    .join('');

  let tagX = 186;
  const tagsSvg = tags.map((tag, i) => {
    const tagW = Math.max(58, tag.length * 8 + 20);
    const x = tagX;
    tagX += tagW + 8;
    return `
      <g class="pop-${Math.min(15, 6 + i * 3)}">
        <rect x="${x}" y="160" width="${tagW}" height="26" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
        <text x="${x + tagW / 2}" y="177" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.text}">${escapeXml(tag)}</text>
      </g>
    `;
  }).join('');

  const body = `
    <g class="pop-${(index * 2) % 8}">
      <rect x="32" y="28" width="14" height="14" rx="3.5" fill="${theme.squares[4]}"/>
      <text x="56" y="41" font-size="20" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>
      <rect x="572" y="28" width="26" height="26" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
      <path d="M580 45 L590 35 M583 35 H590 V42" fill="none" stroke="${theme.squares[4]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    ${descSvg}
    <line x1="32" y1="142" x2="598" y2="142" stroke="${theme.border}" stroke-width="1"/>
    <g class="pop-4">
      <rect x="32" y="167" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
      <text x="52" y="178" font-size="13" font-weight="700" fill="${theme.text}">${escapeXml(project.language)}</text>
    </g>
    ${tagsSvg}
  `;

  return wrapSvg({ width, height, theme, css, body, title: project.name });
}

/**
 * 8. Link Button Card — quarter width (296x96)
 */
export async function renderLinkCard({ link, index, theme, mode }) {
  const width = 296;
  const height = 96;
  const allText = `${link.label}${link.handle || ''}`;
  const fontCss = await embedFontCss(allText, [400, 700]);
  const css = [baseCardCss(fontCss), buildStaggerCss(12, 'pop')].join('\n');

  const iconSvg = renderIconSvg(link.icon || link.label, {
    x: 24,
    y: 30,
    size: 32,
    mode,
  });

  const bucket = Math.min(11, index * 3);
  const body = `
    <g class="pop-${bucket}">
      <rect x="16" y="18" width="48" height="60" rx="10" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
      ${iconSvg}
      <text x="78" y="42" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(link.label)}</text>
      <text x="78" y="64" font-size="12" font-weight="400" fill="${theme.secondaryText}">${escapeXml(link.handle || '')}</text>
    </g>
  `;

  return wrapSvg({ width, height, theme, css, body, title: link.label });
}

/**
 * 9. Footer Card (1280x96)
 */
export async function renderFooterCard({ theme }) {
  const width = 1280;
  const height = 96;
  const leftText = '$ git push origin main';
  const rightText = 'Everything up-to-date';
  const fontCss = await embedFontCss(leftText + rightText, [400, 700]);

  const barCount = 30;
  const sq = 14;
  const gap = 5;
  const startX = 340;
  const y = 41;
  const squares = [];

  for (let i = 0; i < barCount; i++) {
    const bucket = Math.floor((i / (barCount - 1)) * 21);
    const shadeIdx = 1 + Math.floor((i / (barCount - 1)) * 3.99);
    const x = startX + i * (sq + gap);
    squares.push(
      `<rect class="pop-${bucket}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${theme.squares[shadeIdx]}"/>`
    );
  }

  const css = [baseCardCss(fontCss), buildStaggerCss(24, 'pop')].join('\n');
  const body = `
    <rect x="36" y="42" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
    <text x="58" y="53" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(leftText)}</text>
    ${squares.join('')}
    <text class="pop-23" x="1240" y="53" text-anchor="end" font-size="15" font-weight="700" fill="${theme.squares[4]}">${escapeXml(rightText)}</text>
  `;

  return wrapSvg({ width, height, theme, css, body, title: 'git push origin main' });
}
