// Renders README.md from README.tmpl.md + config.yml and regenerates local SVG cards.
// Network calls (LeetCode, GitHub API) are best-effort: on failure the last cached data is used.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Mustache from 'mustache';
import YAML from 'yaml';
import { bannerSvg, leetcodeSvg } from './svg.mjs';
import { computeStreaks, mascotPanel, MASCOT_PANEL_WIDTH } from './mascot.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...parts) => path.join(root, ...parts);

// Markdown-friendly escaping: only protect table pipes (as an entity) and attribute quotes.
Mustache.escape = s => String(s).replace(/\|/g, '&#124;').replace(/"/g, '&quot;');

const FALLBACK_LEETCODE = { total: 139, easy: 61, medium: 73, hard: 5, ranking: 1296285, maxStreak: 41, badge: '50 Days Badge 2026' };

async function readJsonIfExists(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

export async function fetchLeetCode(username, fetchImpl = fetch) {
  const query = `query($u:String!){matchedUser(username:$u){
    profile{ranking}
    submitStatsGlobal{acSubmissionNum{difficulty count}}
    userCalendar{submissionCalendar}
    badges{displayName}}}`;
  const res = await fetchImpl('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com', 'User-Agent': 'profile-readme-bot' },
    body: JSON.stringify({ query, variables: { u: username } }),
  });
  if (!res.ok) throw new Error(`LeetCode HTTP ${res.status}`);
  const user = (await res.json())?.data?.matchedUser;
  if (!user) throw new Error('LeetCode user not found');
  const by = Object.fromEntries(user.submitStatsGlobal.acSubmissionNum.map(x => [x.difficulty, x.count]));
  // submissionCalendar is a JSON string: { "<unix seconds of a UTC day>": <submission count> }
  const calendar = JSON.parse(user.userCalendar?.submissionCalendar || '{}');
  const activeDays = Object.entries(calendar)
    .filter(([, count]) => count > 0)
    .map(([ts]) => Math.floor(Number(ts) / 86_400))
    .sort((a, b) => a - b);
  return {
    total: by.All, easy: by.Easy, medium: by.Medium, hard: by.Hard,
    ranking: user.profile.ranking,
    maxStreak: computeStreaks(activeDays).max,
    badge: user.badges?.[0]?.displayName ?? null,
    activeDays,
  };
}

async function fetchRepos(owner, names, token) {
  const out = [];
  for (const name of names) {
    try {
      const res = await fetch(`https://api.github.com/repos/${owner}/${name}`, {
        headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const r = await res.json();
      out.push({ name: r.name, url: r.html_url, description: r.description ?? '', language: r.language ?? '-', stars: r.stargazers_count });
    } catch (e) {
      console.warn(`repo ${name}: ${e.message}`);
    }
  }
  return out;
}

export function buildView(cfg, leetcode, featuredRepos, now = new Date()) {
  const refreshDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: cfg.timezone,
  }).format(now) + ` (${cfg.timezone})`;
  return {
    ...cfg,
    typingLines: cfg.tagline_lines.map(encodeURIComponent).join(';'),
    stack: cfg.stack.map(s => ({ ...s, iconsCsv: s.icons.join(',') })),
    projects: cfg.projects.map(x => ({ ...x, tagsText: x.tags.map(t => `\`${t}\``).join(' ') })),
    featuredRepos,
    hasFeaturedRepos: featuredRepos.length > 0,
    leetcode,
    refreshDate,
  };
}

async function main() {
  const cfg = YAML.parse(await readFile(p('config.yml'), 'utf8'));
  await mkdir(p('profile'), { recursive: true });

  const cachePath = p('profile', 'leetcode.json');
  let leetcode;
  try {
    leetcode = await fetchLeetCode(cfg.leetcode.username);
    await writeFile(cachePath, JSON.stringify(leetcode, null, 2));
  } catch (e) {
    console.warn(`LeetCode fetch failed (${e.message}); using cached data`);
    leetcode = (await readJsonIfExists(cachePath)) ?? FALLBACK_LEETCODE;
  }

  const repos = cfg.featured_repos?.length
    ? await fetchRepos(cfg.handle, cfg.featured_repos, process.env.GITHUB_TOKEN)
    : [];

  await writeFile(p('profile', 'banner.svg'), bannerSvg(cfg));

  // Recomputed from cached activeDays too, so a failed fetch still gets the right mood for today.
  const streaks = computeStreaks(leetcode.activeDays ?? [], Date.now());
  let mascot;
  const versions = {};
  for (const theme of ['dark', 'light']) {
    mascot = mascotPanel(streaks, leetcode.total, theme);
    const svg = leetcodeSvg(leetcode, cfg.leetcode.username, theme, { ...mascot, width: MASCOT_PANEL_WIDTH });
    await writeFile(p('profile', `leetcode-${theme}.svg`), svg);
    // Content hash used as ?v= so GitHub's image proxy refetches the SVG whenever it changes.
    versions[theme] = createHash('sha1').update(svg).digest('hex').slice(0, 8);
  }
  const view = { ...buildView(cfg, leetcode, repos), mascotAlt: mascot.label, lcVersion: versions };
  const readme = Mustache.render(await readFile(p('README.tmpl.md'), 'utf8'), view);
  await writeFile(p('README.md'), readme);
  console.log('README.md rendered');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e); process.exit(1); });
}
