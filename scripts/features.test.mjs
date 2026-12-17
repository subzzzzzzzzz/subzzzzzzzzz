import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYm, fmtYm, timelineSvg } from './timeline.mjs';
import { prepareLanguages, formatPct, citySvg, planTraffic } from './city.mjs';
import { giantCalendarSvg } from './giant.mjs';
import { fetchLanguages, publishSvg, latestVersion, removeLegacy } from './render.mjs';
import { mkdtemp, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const career = {
  roles: [
    { title: 'Dev', org: 'A', from: '2018-03', to: '2020-10', color: '#a78bfa' },
    { title: 'Lead', org: 'B', from: '2020-10', color: '#38bdf8' },
  ],
  awards: [{ label: 'Star', org: 'A', date: '2019-05', anchor: 'end', row: 1 }],
};
const balanced = svg => (svg.match(/<g[ >]/g) || []).length === (svg.match(/<\/g>/g) || []).length;
const clean = svg => !svg.includes('undefined') && !svg.includes('NaN') && !svg.includes('Infinity');

test('parseYm / fmtYm', () => {
  assert.deepEqual(parseYm('2018-03'), { y: 2018, m: 3 });
  assert.equal(fmtYm('2024-02'), 'Feb 2024');
  assert.throws(() => parseYm('2018-13'), /Invalid/);
  assert.throws(() => parseYm('March 2018'), /Invalid/);
});

test('timeline renders roles, awards and stretches to "today" in both themes', () => {
  for (const theme of ['dark', 'light']) {
    const svg = timelineSvg(career, theme, new Date('2026-12-08'));
    assert.ok(balanced(svg) && clean(svg));
    assert.match(svg, />Dev</);
    assert.match(svg, /Present/);
    assert.match(svg, /Mar 2018/);
    assert.match(svg, /8\+ years/);
  }
});

test('timeline end clamps to next role start; empty roles throw', () => {
  const svg = timelineSvg(career, 'dark', new Date('2026-12-08'));
  const widths = [...svg.matchAll(/<animate attributeName="width" from="0" to="([\d.]+)"/g)].map(m => Number(m[1]));
  assert.equal(widths.length, 2);
  assert.ok(widths.every(w => w > 0));
  assert.throws(() => timelineSvg({ roles: [] }, 'dark'), /empty/);
});

test('prepareLanguages: shares, order, limit, colors', () => {
  const langs = prepareLanguages([{ name: 'Go', bytes: 10 }, { name: 'TypeScript', bytes: 80 }, { name: 'Zig', bytes: 10 }, { name: 'X', bytes: 0 }], 2);
  assert.deepEqual(langs.map(l => l.name), ['TypeScript', 'Go']);
  assert.equal(Math.round(langs[0].pct), 80);
  assert.equal(langs[0].short, 'TS');
  assert.match(langs[0].color, /^#[0-9a-f]{6}$/);
  assert.deepEqual(prepareLanguages([], 7), []);
  assert.match(prepareLanguages([{ name: 'Zig', bytes: 5 }])[0].color, /^#[0-9a-f]{6}$/);
});

test('formatPct', () => {
  assert.equal(formatPct(78.4), '78');
  assert.equal(formatPct(1.5), '1.5');
  assert.equal(formatPct(0.04), '<0.1');
});

test('city renders for 1, 3 and 7 languages in both themes', () => {
  for (const n of [1, 3, 7]) {
    const langs = prepareLanguages(Array.from({ length: n }, (_, i) => ({ name: ['TypeScript', 'HTML', 'SCSS', 'Python', 'Go', 'Rust', 'Dart'][i], bytes: 100 - i * 10 })), 7);
    for (const theme of ['dark', 'light']) {
      const svg = citySvg(langs, theme);
      assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'));
      assert.ok(balanced(svg) && clean(svg), `n=${n} ${theme}`);
      assert.match(svg, /animateMotion/); // vehicles
    }
  }
});

test('fetchLanguages sums bytes over non-fork repos only', async () => {
  const calls = [];
  const fake = async url => {
    calls.push(url);
    const body = url.includes('/users/')
      ? [{ fork: false, languages_url: 'L1' }, { fork: true, languages_url: 'LF' }, { fork: false, languages_url: 'L2' }]
      : url === 'L1' ? { TypeScript: 10, HTML: 1 } : { TypeScript: 5 };
    return { ok: true, json: async () => body };
  };
  const out = await fetchLanguages('me', 't', fake);
  assert.deepEqual(Object.fromEntries(out.map(l => [l.name, l.bytes])), { TypeScript: 15, HTML: 1 });
  assert.ok(!calls.includes('LF'));
  await assert.rejects(fetchLanguages('me', undefined, async () => ({ ok: false, status: 403 })), /403/);
});

test('city escapes tiny percentages so the SVG stays well-formed', () => {
  const langs = prepareLanguages([{ name: 'TypeScript', bytes: 1_000_000 }, { name: 'Dockerfile', bytes: 10 }]);
  for (const theme of ['dark', 'light']) {
    const svg = citySvg(langs, theme);
    assert.ok(!/<\d/.test(svg), 'raw "<" before a digit');
    assert.match(svg, /&lt;0\.1%/);
  }
});

test('cross-street traffic is sliced per building row so buildings can cover it', () => {
  const mk = n => prepareLanguages(Array.from({ length: n }, (_, i) => ({ name: ['TypeScript', 'HTML', 'SCSS', 'Python', 'Go', 'Rust', 'Dart'][i], bytes: 100 - i * 10 })), 7);
  const count = (svg, re) => (svg.match(re) || []).length;
  const seven = citySvg(mk(7), 'dark'); // 2 rows, cross street present
  assert.equal(count(seven, /<clipPath /g), 2);
  assert.equal(count(seven, /clip-path="url\(#cross\d\)"/g), 2);
  const two = citySvg(mk(2), 'dark'); // fewer than 3 columns: no cross street
  assert.equal(count(two, /<clipPath /g), 0);
  // vehicles are scaled down and oncoming lanes are far enough apart
  assert.match(seven, /transform="scale\(0\.68\)"/);
});

test('traffic plan leaves a positive safety margin at every intersection (no overlaps)', () => {
  const mk = n => prepareLanguages(Array.from({ length: n }, (_, i) => ({ name: ['TypeScript', 'HTML', 'SCSS', 'Python', 'Go', 'Rust', 'Dart'][i], bytes: 100 - i * 10 })), 7);
  for (const n of [3, 4, 5, 6, 7]) {
    for (const theme of ['dark', 'light']) {
      const svg = citySvg(mk(n), theme);
      const m = /data-traffic-margin="([^"]+)"/.exec(svg)[1];
      assert.ok(m === 'n/a' || Number(m) > 0, `n=${n} ${theme} margin=${m}`);
    }
  }
  assert.ok(planTraffic({ uPlus: [0.45, 0.88], cycle: 12, crossTimeHalf: 1.7, streetTimeHalf: 1.9 }).margin > 0);
});

test('vehicles in one lane share a period, so none can overtake another', () => {
  const svg = citySvg(prepareLanguages(Array.from({ length: 7 }, (_, i) => ({ name: ['TypeScript', 'HTML', 'SCSS', 'Python', 'Go', 'Rust', 'Dart'][i], bytes: 100 - i * 10 })), 7), 'dark');
  const motions = [...svg.matchAll(/<animateMotion path="M([\d.\- ]+) L([\d.\- ]+)" dur="(\d+)s" begin="-([\d.]+)s"/g)];
  assert.ok(motions.length >= 8);
  const lanes = new Map();
  for (const [, from, to, dur] of motions) {
    const key = `${from}|${to}`;
    lanes.set(key, new Set([...(lanes.get(key) ?? []), dur]));
  }
  for (const [lane, durs] of lanes) assert.equal(durs.size, 1, `lane ${lane} has mixed speeds`);
});

test('cards share one width: city, timeline and calendar are all 900px wide', () => {
  const langs = prepareLanguages([{ name: 'TypeScript', bytes: 10 }, { name: 'HTML', bytes: 3 }]);
  assert.match(citySvg(langs, 'dark'), /^<svg[^>]* width="900"/);
  assert.match(timelineSvg(career, 'dark', new Date('2026-01-01')), /^<svg[^>]* width="900"/);
  const cal = { days: Array.from({ length: 14 }, (_, i) => ({ level: i % 3 ? 2 : 0, h: i % 3 ? 1 : 0 })), stats: {} };
  assert.match(giantCalendarSvg(cal, 'dark'), /^<svg[^>]* width="900"/);
});

test('publishSvg puts the content hash in the filename and removes stale copies', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'pub-'));
  await writeFile(path.join(dir, 'city-dark.svg'), 'legacy unversioned');
  await writeFile(path.join(dir, 'city-dark.deadbeef.svg'), 'old');
  await writeFile(path.join(dir, 'city-light.deadbeef.svg'), 'other theme');
  await writeFile(path.join(dir, 'snake.svg'), 'raw input, must survive');
  const h1 = await publishSvg(dir, 'city-dark', '<svg>a</svg>');
  assert.match(h1, /^[0-9a-f]{8}$/);
  assert.deepEqual((await readdir(dir)).sort(), [`city-dark.${h1}.svg`, 'city-light.deadbeef.svg', 'snake.svg'].sort());
  const h2 = await publishSvg(dir, 'city-dark', '<svg>b</svg>');
  assert.notEqual(h1, h2);
  assert.deepEqual((await readdir(dir)).filter(f => f.startsWith('city-dark')), [`city-dark.${h2}.svg`]);
  assert.equal(await publishSvg(dir, 'city-dark', '<svg>b</svg>'), h2); // idempotent
});

test('latestVersion finds the published hash for a base name, or undefined', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ver-'));
  await writeFile(path.join(dir, 'calendar-dark.abcdef12.svg'), 'x');
  await writeFile(path.join(dir, 'calendar-light.12345678.svg'), 'x');
  assert.equal(await latestVersion(dir, 'calendar-dark'), 'abcdef12');
  assert.equal(await latestVersion(dir, 'calendar-light'), '12345678');
  assert.equal(await latestVersion(dir, 'city-dark'), undefined);
});

test('removeLegacy deletes the retired snake and framed-calendar files but nothing else', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'leg-'));
  const legacy = ['snake.svg', 'snake-dark.svg', 'frame-snake-dark.svg', 'frame-snake-light.0a1b2c3d.svg', 'frame-isocalendar-dark.deadbeef.svg', 'frame-isocalendar-light.svg', 'isocalendar-light.svg'];
  const keep = ['isocalendar-dark.svg', 'calendar-dark.abcdef12.svg', 'city-dark.abcdef12.svg', 'leetcode.json', 'languages.json'];
  for (const f of [...legacy, ...keep]) await writeFile(path.join(dir, f), 'x');
  await removeLegacy(dir);
  assert.deepEqual((await readdir(dir)).sort(), [...keep].sort());
});
