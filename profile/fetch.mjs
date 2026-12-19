// Reads public data from the GitHub GraphQL API and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN. Without one it prints a message and exits normally so the cards use sample data.
import fs from 'node:fs';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set, so nothing was fetched. The cards will use clearly labelled sample data.');
  process.exit(0);
}

const cfg = JSON.parse(fs.readFileSync('profile/config.json', 'utf8'));
const login = cfg.username;

async function graphql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme-cards' },
    body: JSON.stringify({ query, variables })
  });
  if (!res.ok) throw new Error(`GitHub API returned ${res.status} ${res.statusText}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(`GitHub API error: ${json.errors.map((e) => e.message).join('; ')}`);
  return json.data;
}

const QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    login
    name
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

try {
  let after = null;
  let user = null;
  const repos = [];
  do {
    const data = await graphql(QUERY, { login, after });
    if (!data.user) throw new Error(`No GitHub user named "${login}"`);
    user = data.user;
    repos.push(...user.repositories.nodes);
    after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (after);

  const langs = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages.edges) {
      const entry = langs.get(edge.node.name) || { name: edge.node.name, color: edge.node.color, size: 0 };
      entry.size += edge.size;
      langs.set(edge.node.name, entry);
    }
  }

  const cc = user.contributionsCollection;
  const out = {
    fetchedAt: new Date().toISOString(),
    login: user.login,
    calendar: {
      total: cc.contributionCalendar.totalContributions,
      weeks: cc.contributionCalendar.weeks.map((w) =>
        w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVELS[d.contributionLevel] ?? 0 }))
      )
    },
    totals: {
      commits: cc.totalCommitContributions,
      prs: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    languages: [...langs.values()].sort((a, b) => b.size - a.size)
  };

  fs.mkdirSync('profile/data', { recursive: true });
  fs.writeFileSync('profile/data/github.json', JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json for ${login}: ${out.totals.commits} commits, ${out.totals.repos} repos, ${out.calendar.total} contributions.`);
} catch (err) {
  console.error(`Fetch failed: ${err.message}`);
  process.exit(1);
}
