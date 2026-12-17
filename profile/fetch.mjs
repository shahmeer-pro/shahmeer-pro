import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
  query ProfileStats($login: String!) {
    user(login: $login) {
      login
      followers {
        totalCount
      }
      pullRequests(states: [OPEN, CLOSED, MERGED]) {
        totalCount
      }
      issues(states: [OPEN, CLOSED]) {
        totalCount
      }
      contributionsCollection {
        hasAnyRestrictedContributions
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      repositories(
        first: 100
        ownerAffiliations: OWNER
        isFork: false
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch (renderer will use sample data if no cached data exists).');
    process.exit(0);
  }

  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const login = config.githubUsername;

  if (!login) {
    throw new Error('githubUsername is missing in profile/config.json');
  }

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Authorization': `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${login}-profile-cards`,
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub GraphQL API failed (${response.status}): ${text}`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const reposList = user.repositories?.nodes ?? [];
  const totalStars = reposList.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

  // Aggregate language sizes across non-fork owned repositories
  const langMap = new Map();
  for (const repo of reposList) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const existing = langMap.get(name) || {
        name,
        color: edge.node?.color || '#888888',
        size: 0,
      };
      existing.size += edge.size || 0;
      langMap.set(name, existing);
    }
  }

  const totalLangBytes = Array.from(langMap.values()).reduce((sum, l) => sum + l.size, 0);
  const languages = Array.from(langMap.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      color: l.color,
      size: l.size,
      percentage: totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0,
    }));

  const cc = user.contributionsCollection;
  const commits = (cc?.totalCommitContributions || 0) + (cc?.restrictedContributionsCount || 0);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits,
      prs: user.pullRequests?.totalCount ?? cc?.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? cc?.totalIssueContributions ?? 0,
      stars: totalStars,
      repos: user.repositories?.totalCount ?? reposList.length,
      followers: user.followers?.totalCount ?? 0,
    },
    languages,
    calendar: cc?.contributionCalendar ?? { totalContributions: 0, weeks: [] },
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(
    `Saved GitHub data for @${user.login}: ${output.calendar.totalContributions} contributions ` +
    `(commits: ${commits}, restricted: ${cc?.restrictedContributionsCount ?? 0}, hasRestricted: ${cc?.hasAnyRestrictedContributions ?? false})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
