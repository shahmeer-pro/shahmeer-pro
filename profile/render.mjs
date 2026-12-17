import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAvatarGrid } from './lib/avatar.mjs';
import { getSampleGitHubData } from './lib/sample-data.mjs';
import {
  renderHeaderCard,
  renderAboutCard,
  renderStackCard,
  renderStatsCard,
  renderLanguagesCard,
  renderStreakCard,
  renderProjectsHeadingCard,
  renderProjectCard,
  renderLinkCard,
  renderFooterCard,
} from './lib/cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

async function loadGitHubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    return getSampleGitHubData(username);
  }
}

function pictureTag(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-light.svg" alt="${alt}" width="${width}"/></picture>`;
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, j) => {
      const idx = i + j + 1;
      const pic = pictureTag(`project-${idx}`, `${proj.name}: ${proj.description}`, '49%');
      return `<a href="${proj.url}">${pic}</a>`;
    });
    projectRows.push(`<p align="center">\n  ${pair.join('\n  ')}\n</p>`);
  }

  const linkItems = links.map((link, i) => {
    const pic = pictureTag(`link-${i + 1}`, `${link.label} (${link.handle})`, '23%');
    return `<a href="${link.url}">${pic}</a>`;
  });

  return `<div align="center">

<p align="center">
  ${pictureTag('header', `${config.headerName} — ${config.role}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', `About ${config.headerName} as git log`, '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `${config.headerName} Tech Stack`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', `${config.githubUsername} GitHub Stats`, '49%')}
  ${pictureTag('languages', `${config.githubUsername} Top Languages`, '49%')}
</p>

<p align="center">
  ${pictureTag('streak', `${config.githubUsername} Contribution Streak`, '100%')}
</p>

<p align="center">
  ${pictureTag('projects-heading', 'Featured Projects', '100%')}
</p>

${projectRows.join('\n\n')}

<p align="center">
  ${linkItems.join('\n  ')}
</p>

<p align="center">
  ${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadGitHubData(config.githubUsername);
  const avatarPath = path.resolve(ROOT_DIR, config.avatar || 'avatar.jpg');
  const avatarGrid = await loadAvatarGrid(avatarPath);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [];
  for (const mode of ['light', 'dark']) {
    const theme = config.theme[mode];

    jobs.push({
      file: `header-${mode}.svg`,
      render: () => renderHeaderCard({ config, avatarGrid, data, theme, mode }),
    });
    jobs.push({
      file: `about-${mode}.svg`,
      render: () => renderAboutCard({ config, theme }),
    });
    jobs.push({
      file: `stack-${mode}.svg`,
      render: () => renderStackCard({ config, theme, mode }),
    });
    jobs.push({
      file: `stats-${mode}.svg`,
      render: () => renderStatsCard({ data, theme }),
    });
    jobs.push({
      file: `languages-${mode}.svg`,
      render: () => renderLanguagesCard({ data, theme }),
    });
    jobs.push({
      file: `streak-${mode}.svg`,
      render: () => renderStreakCard({ data, theme, mode }),
    });
    jobs.push({
      file: `projects-heading-${mode}.svg`,
      render: () => renderProjectsHeadingCard({ config, theme }),
    });

    (config.projects || []).slice(0, 4).forEach((project, idx) => {
      jobs.push({
        file: `project-${idx + 1}-${mode}.svg`,
        render: () => renderProjectCard({ project, index: idx, theme }),
      });
    });

    (config.links || []).slice(0, 4).forEach((link, idx) => {
      jobs.push({
        file: `link-${idx + 1}-${mode}.svg`,
        render: () => renderLinkCard({ link, index: idx, theme, mode }),
      });
    });

    jobs.push({
      file: `footer-${mode}.svg`,
      render: () => renderFooterCard({ theme }),
    });
  }

  for (const job of jobs) {
    const svg = await job.render();
    await fs.writeFile(path.join(CARDS_DIR, job.file), svg, 'utf8');
  }

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(
    `Rendered ${jobs.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
