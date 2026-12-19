import { rng } from './util.mjs';

const iso = (d) => d.toISOString().slice(0, 10);

/**
 * Placeholder numbers used only when profile/data/github.json does not exist.
 * Every card that shows them carries a "Sample data" label.
 */
export function sampleData(cfg) {
  const rand = rng('sample-' + cfg.username);
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // start the grid on a Sunday

  const days = [];
  let active = false;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    // Streaky pattern: runs of active days separated by quiet ones.
    if (rand() < 0.12) active = !active;
    const r = rand();
    const count = active && r > 0.2 ? Math.floor(1 + rand() * rand() * 9) : r > 0.93 ? 1 : 0;
    const level = count === 0 ? 0 : count < 3 ? 1 : count < 5 ? 2 : count < 8 ? 3 : 4;
    days.push({ date: iso(d), count, level });
  }
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const total = days.reduce((n, d) => n + d.count, 0);
  const bytes = { Python: 31000, JavaScript: 52000, HTML: 14000, CSS: 9000 };
  return {
    sample: true,
    login: cfg.username,
    calendar: { total, weeks },
    totals: { commits: total, prs: 6, issues: 3, stars: 9, repos: cfg.projects.length, followers: 0 },
    languages: Object.entries(bytes).map(([name, size]) => ({ name, size }))
  };
}
