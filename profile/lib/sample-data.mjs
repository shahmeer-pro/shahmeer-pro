import { createRng } from './utils.mjs';

/**
 * Deterministic sample GitHub data used only when profile/data/github.json is absent.
 */
export function getSampleGitHubData(username = 'shahmeer-pro') {
  const rng = createRng(`sample-${username}`);
  const weeks = [];
  // Build 53 weeks ending 2026-12-16
  const endDate = new Date('2026-12-16T00:00:00Z');
  const startDate = new Date(endDate);
  startDate.setUTCDate(endDate.getUTCDate() - 53 * 7 + 1);

  let totalContributions = 0;
  // Inject a deterministic 19-day longest streak around week 34..36 and a 5-day current streak at the end
  const totalDays = 53 * 7;
  const longestStart = 235;
  const longestEnd = 253; // 19 days
  const currentStart = totalDays - 5;

  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const idx = w * 7 + d;
      const cur = new Date(startDate);
      cur.setUTCDate(startDate.getUTCDate() + idx);
      const dateStr = cur.toISOString().slice(0, 10);

      let count = 0;
      if (idx >= longestStart && idx <= longestEnd) {
        count = 3 + Math.floor(rng() * 8);
      } else if (idx >= currentStart) {
        count = 2 + Math.floor(rng() * 6);
      } else {
        const r = rng();
        if (r > 0.78) count = 6 + Math.floor(rng() * 6);
        else if (r > 0.55) count = 3 + Math.floor(rng() * 4);
        else if (r > 0.35) count = 1 + Math.floor(rng() * 2);
        else count = 0;
      }

      totalContributions += count;
      contributionDays.push({
        date: dateStr,
        contributionCount: count,
        contributionLevel:
          count === 0 ? 'NONE' :
          count <= 2 ? 'FIRST_QUARTILE' :
          count <= 5 ? 'SECOND_QUARTILE' :
          count <= 8 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE',
      });
    }
    weeks.push({ contributionDays });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 842,
      prs: 38,
      issues: 21,
      stars: 64,
      repos: 24,
      followers: 42,
    },
    languages: [
      { name: 'Python', color: '#3572A5', size: 380000, percentage: 38 },
      { name: 'TypeScript', color: '#3178C6', size: 280000, percentage: 28 },
      { name: 'JavaScript', color: '#F1E05A', size: 140000, percentage: 14 },
      { name: 'C++', color: '#F34B7D', size: 90000, percentage: 9 },
      { name: 'CSS', color: '#563D7C', size: 60000, percentage: 6 },
      { name: 'HTML', color: '#E34C26', size: 50000, percentage: 5 },
    ],
    calendar: {
      totalContributions,
      weeks,
    },
  };
}
