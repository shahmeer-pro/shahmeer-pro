import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, 'cards');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const PORT = Number(process.env.PORT || 4321);

function renderColumn(mode, config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((p, j) => {
      const idx = i + j + 1;
      return `<a href="${p.url}" target="_blank" rel="noreferrer"><img src="/cards/project-${idx}-${mode}.svg" alt="${p.name}" style="width:49%"/></a>`;
    });
    projectRows.push(`<div class="row pair">${pair.join('')}</div>`);
  }

  const linkRow = links
    .map((l, i) => `<a href="${l.url}" target="_blank" rel="noreferrer"><img src="/cards/link-${i + 1}-${mode}.svg" alt="${l.label}" style="width:23.5%"/></a>`)
    .join('');

  return `
    <section class="readme-wrap ${mode}">
      <div class="badge">${mode.toUpperCase()} MODE (896px GitHub README width)</div>
      <div class="readme">
        <img src="/cards/header-${mode}.svg" alt="Header" style="width:100%"/>
        <img src="/cards/about-${mode}.svg" alt="About" style="width:100%"/>
        <img src="/cards/stack-${mode}.svg" alt="Stack" style="width:100%"/>
        <div class="row pair">
          <img src="/cards/stats-${mode}.svg" alt="Stats" style="width:49%"/>
          <img src="/cards/languages-${mode}.svg" alt="Languages" style="width:49%"/>
        </div>
        <img src="/cards/streak-${mode}.svg" alt="Streak" style="width:100%"/>
        <img src="/cards/projects-heading-${mode}.svg" alt="Featured Projects" style="width:100%"/>
        ${projectRows.join('\n')}
        <div class="row links">${linkRow}</div>
        <img src="/cards/footer-${mode}.svg" alt="Footer" style="width:100%"/>
      </div>
    </section>
  `;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
      const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${config.headerName} — GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      background: #1b1b1f;
      color: #f4f4f5;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 36px;
    }
    .readme-wrap {
      width: 100%;
      max-width: 960px;
      padding: 28px 32px;
      border-radius: 14px;
    }
    .readme-wrap.light { background: #ffffff; color: #1f2328; border: 1px solid #d0d7de; }
    .readme-wrap.dark { background: #0d1117; color: #e6edf3; border: 1px solid #30363d; }
    .badge {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.06em;
      margin-bottom: 16px;
      opacity: 0.7;
    }
    .readme {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .readme img { display: block; height: auto; }
    .row { display: flex; justify-content: space-between; align-items: center; width: 100%; }
    .row a { display: contents; }
  </style>
</head>
<body>
  ${renderColumn('light', config)}
  ${renderColumn('dark', config)}
</body>
</html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    if (urlPath.startsWith('/cards/') && urlPath.endsWith('.svg')) {
      const file = path.basename(urlPath);
      const svg = await fs.readFile(path.join(CARDS_DIR, file), 'utf8');
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    res.writeHead(500);
    res.end(err.message);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://localhost:${PORT}/`);
});
