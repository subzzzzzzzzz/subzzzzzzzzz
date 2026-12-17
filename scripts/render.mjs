// Renders README.md from README.tmpl.md + config.yml and regenerates local SVG cards.
// Network calls (LeetCode, GitHub API) are best-effort: on failure the last cached data is used.
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Mustache from 'mustache';
import YAML from 'yaml';
import { bannerSvg, leetcodeSvg } from './svg.mjs';
import { computeStreaks, mascotPanel, MASCOT_PANEL_WIDTH } from './mascot.mjs';
import { citySvg, prepareLanguages } from './city.mjs';
import { timelineSvg } from './timeline.mjs';
import { parseCalendar, giantCalendarSvg } from './giant.mjs';
import { ctaSvg, badgeSvg } from './portfolio-card.mjs';
import { toolkitSvg } from './toolkit.mjs';
import { LINKEDIN, LEETCODE, BRAND } from './icons.mjs';
import { entryOk, entryFail, annotation } from './status.mjs';
const CARD_WIDTH = 900;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...parts) => path.join(root, ...parts);

/**
 * Writes `<dir>/<base>.<hash>.svg` and removes older copies. The hash lives in the FILENAME because GitHub's image
 * address (/raw/...) redirects without the query string, so a `?v=` tag never busts the CDN/browser cache, whereas a
 * new filename is a brand-new URL that nothing has cached.
 * @returns {Promise<string>} the hash
 */
export async function publishSvg(dir, base, svg) {
  const h = hash(svg);
  const keep = `${base}.${h}.svg`;
  const stale = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\.[0-9a-f]{8})?\\.svg$`);
  for (const f of await readdir(dir)) if (f !== keep && stale.test(f)) await rm(path.join(dir, f));
  await writeFile(path.join(dir, keep), svg);
  return h;
}

/** Hash of the newest published `<base>.<hash>.svg`, or undefined. */
export async function latestVersion(dir, base) {
  const rx = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.([0-9a-f]{8})\\.svg$`);
  const found = (await readdir(dir)).map(f => rx.exec(f)?.[1]).filter(Boolean);
  return found[0];
}

/** Files from retired features (snake, framed third-party calendar): removed so the repo stays tidy. */
export async function removeLegacy(dir) {
  const legacy = /^(frame-(snake|isocalendar)-(dark|light)(\.[0-9a-f]{8})?\.svg|snake(-dark)?\.svg|isocalendar-light\.svg)$/;
  for (const f of await readdir(dir)) if (legacy.test(f)) await rm(path.join(dir, f));
}

const hash = svg => createHash('sha1').update(svg).digest('hex').slice(0, 8);

// Markdown-friendly escaping: only protect table pipes (as an entity) and attribute quotes.
Mustache.escape = s => String(s).replace(/\|/g, '&#124;').replace(/"/g, '&quot;');

// Used only if the GitHub API fails and nothing has been cached yet (rough shares, bytes are relative).
const FALLBACK_LANGUAGES = [
  { name: 'TypeScript', bytes: 780 }, { name: 'HTML', bytes: 90 }, { name: 'SCSS', bytes: 60 }, { name: 'JavaScript', bytes: 50 },
  { name: 'Python', bytes: 15 }, { name: 'CSS', bytes: 3 }, { name: 'Dockerfile', bytes: 2 },
];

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

/** Sums language bytes over the owner's public, non-fork repos. Throws on API failure. */
export async function fetchLanguages(owner, token, fetchImpl = fetch) {
  const headers = { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const get = async url => {
    const res = await fetchImpl(url, { headers });
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status} for ${url}`);
    return res.json();
  };
  const repos = (await get(`https://api.github.com/users/${owner}/repos?per_page=100&type=owner`)).filter(r => !r.fork);
  const totals = new Map();
  for (const r of repos) {
    const langs = await get(r.languages_url);
    for (const [name, bytes] of Object.entries(langs)) totals.set(name, (totals.get(name) ?? 0) + bytes);
  }
  return [...totals].map(([name, bytes]) => ({ name, bytes }));
}

export function buildView(cfg, leetcode, now = new Date()) {
  const refreshDate = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: cfg.timezone,
  }).format(now) + ` (${cfg.timezone})`;
  return {
    ...cfg,
    typingLines: cfg.tagline_lines.map(encodeURIComponent).join(';'),
    // The typing animation clips anything wider than its box: size the box from the longest line (Fira Code 20px = 12px per char).
    typingWidth: Math.min(900, Math.max(480, Math.max(...cfg.tagline_lines.map(l => l.length)) * 12 + 56)),
    leetcode,
    refreshDate,
  };
}

async function main() {
  const cfg = YAML.parse(await readFile(p('config.yml'), 'utf8'));
  await mkdir(p('profile'), { recursive: true });
  const startedAt = new Date();
  const prevStatus = (await readJsonIfExists(p('profile', 'data-status.json'))) ?? {};
  const status = {};

  const cachePath = p('profile', 'leetcode.json');
  let leetcode;
  try {
    leetcode = await fetchLeetCode(cfg.leetcode.username);
    await writeFile(cachePath, JSON.stringify(leetcode, null, 2));
    status.leetcode = entryOk(startedAt);
  } catch (e) {
    console.log(annotation('warning', `LeetCode fetch failed (${e.message}); showing cached data`));
    leetcode = (await readJsonIfExists(cachePath)) ?? FALLBACK_LEETCODE;
    status.leetcode = entryFail(prevStatus.leetcode, startedAt, e);
  }

  await writeFile(p('profile', 'banner.svg'), bannerSvg(cfg));

  // Recomputed from cached activeDays too, so a failed fetch still gets the right mood for today.
  const streaks = computeStreaks(leetcode.activeDays ?? [], Date.now());
  let mascot;
  const versions = {};
  for (const theme of ['dark', 'light']) {
    mascot = mascotPanel(streaks, leetcode.total, theme);
    const svg = leetcodeSvg(leetcode, cfg.leetcode.username, theme, { ...mascot, width: MASCOT_PANEL_WIDTH }, CARD_WIDTH);
    versions[theme] = await publishSvg(p('profile'), `leetcode-${theme}`, svg);
  }

  // Tech city: live language bytes, cached so a failed API call keeps the last good city.
  const langCache = p('profile', 'languages.json');
  let rawLangs;
  try {
    rawLangs = await fetchLanguages(cfg.handle, process.env.GITHUB_TOKEN);
    if (rawLangs.length === 0) throw new Error('no language data');
    await writeFile(langCache, JSON.stringify(rawLangs, null, 2));
    status.languages = entryOk(startedAt);
  } catch (e) {
    console.log(annotation('warning', `Language fetch failed (${e.message}); showing cached data`));
    rawLangs = (await readJsonIfExists(langCache)) ?? FALLBACK_LANGUAGES;
    status.languages = entryFail(prevStatus.languages, startedAt, e);
  }
  const languages = prepareLanguages(rawLangs, cfg.city?.max_languages ?? 7);

  const now = new Date();
  for (const theme of ['dark', 'light']) {
    const city = citySvg(languages, theme);

    const timeline = timelineSvg(cfg.career, theme, now);
    versions[`city-${theme}`] = await publishSvg(p('profile'), `city-${theme}`, city);
    versions[`timeline-${theme}`] = await publishSvg(p('profile'), `timeline-${theme}`, timeline);
  }
  // 3D contribution calendar with the giant: drawn by us from the day-by-day data in the generator's image
  // (profile/isocalendar-dark.svg, produced by the Generate Stats workflow). If it is unavailable, keep the last good one.
  const calRaw = await readFile(p('profile', 'isocalendar-dark.svg'), 'utf8').catch(() => null);
  const calendar = calRaw ? parseCalendar(calRaw) : null;
  const calMeta = await readJsonIfExists(p('profile', 'calendar-meta.json'));
  if (calendar?.days.length && calMeta?.generatedAt) {
    status.calendar = entryOk(startedAt, new Date(calMeta.generatedAt));
  } else {
    const why = !calRaw ? 'profile/isocalendar-dark.svg is missing' : !calendar.days.length ? 'no days could be read from the calendar image' : 'profile/calendar-meta.json is missing';
    console.log(annotation('warning', `Calendar data problem: ${why}`));
    status.calendar = entryFail(prevStatus.calendar, startedAt, why);
  }
  for (const theme of ['dark', 'light']) {
    if (calendar?.days.length) {
      versions[`calendar-${theme}`] = await publishSvg(p('profile'), `calendar-${theme}`, giantCalendarSvg(calendar, theme));
    } else {
      versions[`calendar-${theme}`] = await latestVersion(p('profile'), `calendar-${theme}`);
      console.warn(`No calendar data (profile/isocalendar-dark.svg missing or unreadable; run Generate Stats); keeping calendar-${theme} ${versions[`calendar-${theme}`] ?? '(none yet)'}`);
    }
  }
  await removeLegacy(p('profile'));
  // Portfolio card (mini browser with a miniature of the portfolio hero), brand-coloured link badges, toolkit card.
  const card = { url: cfg.links.portfolio, name: `${cfg.name}.`, ...cfg.portfolio };
  for (const theme of ['dark', 'light']) {
    versions[`cta-${theme}`] = await publishSvg(p('profile'), `cta-${theme}`, ctaSvg(card, theme));
    versions[`toolkit-${theme}`] = await publishSvg(p('profile'), `toolkit-${theme}`, toolkitSvg(cfg.stack, theme));
  }
  versions['badge-linkedin'] = await publishSvg(p('profile'), 'badge-linkedin', badgeSvg('LinkedIn', LINKEDIN, BRAND.linkedin));
  versions['badge-leetcode'] = await publishSvg(p('profile'), 'badge-leetcode', badgeSvg('LeetCode', LEETCODE, BRAND.leetcode));
  const cityAlt = `Tech city of my languages: ${languages.slice(0, 3).map(l => l.name).join(', ')} and more`;

  // Only the refresh workflow records status, so a local test run (which may be rate limited) never commits a misleading file.
  if (process.env.GITHUB_ACTIONS || process.env.WRITE_STATUS) {
    await writeFile(p('profile', 'data-status.json'), JSON.stringify({ generatedAt: startedAt.toISOString(), ...status }, null, 2) + '\n');
  }
  const view = { ...buildView(cfg, leetcode), mascotAlt: mascot.label, lcVersion: versions, ver: versions, cityAlt };
  const readme = Mustache.render(await readFile(p('README.tmpl.md'), 'utf8'), view);
  await writeFile(p('README.md'), readme);
  console.log('README.md rendered');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e); process.exit(1); });
}
