import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYm, fmtYm, timelineSvg } from './timeline.mjs';
import { prepareLanguages, formatPct, citySvg, planTraffic } from './city.mjs';
import { fetchLanguages, publishSvg } from './render.mjs';
import { mkdtemp, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { frameSvg, parseSvg, recolorForDark, outlineEmptyForLight, stripCalendarTitle, CARD_WIDTH } from './frame.mjs';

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

test('cards share one width: city, timeline and framed images are all 900px wide', () => {
  const langs = prepareLanguages([{ name: 'TypeScript', bytes: 10 }, { name: 'HTML', bytes: 3 }]);
  assert.match(citySvg(langs, 'dark'), /^<svg[^>]* width="900"/);
  assert.match(timelineSvg(career, 'dark', new Date('2026-01-01')), /^<svg[^>]* width="900"/);
  const framed = frameSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -32 880 192" width="880" height="192"><rect width="10" height="10"/></svg>', { title: 'T', theme: 'dark' });
  assert.match(framed, new RegExp(`^<svg[^>]* width="${CARD_WIDTH}"`));
  assert.match(framed, /rx="10"/);
});

test('frameSvg nests the source, keeps its viewBox, scales oversize content down and escapes the title', () => {
  const src = '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="1800" height="400"><g id="x"></g></svg>';
  const out = frameSvg(src, { title: 'A & B', subtitle: '<x>', theme: 'light' });
  assert.match(out, /A &amp; B/);
  assert.match(out, /&lt;x&gt;/);
  assert.match(out, /viewBox="0 0 1800 400"/);
  assert.match(out, /<g id="x"><\/g>/);
  assert.ok(balanced(out) && clean(out));
  const { width, height } = parseSvg(src);
  assert.deepEqual([width, height], [1800, 400]);
  assert.throws(() => parseSvg('<div/>'), /not an SVG/);
});

test('dark recolor keeps empty days visible (slate tile + outline) and brightens activity levels', () => {
  const out = recolorForDark('<path fill="#ebedf0" d="M0"/><rect fill="#216e39"/><rect fill="#9be9a8"/><rect fill="#123456"/>');
  assert.match(out, /fill="#2d333b" stroke="#0d1117"/);
  assert.match(out, /fill="#56d364"/);
  assert.match(out, /fill="#196c2e"/);
  assert.match(out, /fill="#123456"/);
  assert.ok(!/#ebedf0/i.test(out));
});

test('frameSvg can scale small images up (maxScale) but never past the card width', () => {
  const src = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="330"><g></g></svg>';
  assert.match(frameSvg(src, { title: 'T', theme: 'dark', maxScale: 1.75 }), /<svg x="30\.0" y="56" width="840\.0" height="577\.5"/);
  assert.match(frameSvg(src, { title: 'T', theme: 'dark', maxScale: 10 }), /width="852\.0"/);
  assert.match(frameSvg(src, { title: 'T', theme: 'dark' }), /width="480\.0"/);
});

test('light theme outlines empty days without recoloring them', () => {
  const out = outlineEmptyForLight('<path fill="#ebedf0"/><path fill="#216e39"/>');
  assert.match(out, /fill="#ebedf0" stroke="#d0d7de"/);
  assert.match(out, /fill="#216e39"\/>/);
});

test('the generator\'s own blue heading is removed but the stats rows stay', () => {
  const src = '<section><h2 class="field"><svg><path/></svg> Contributions calendar </h2><h3 class="field">Commits streaks</h3><div class="field">Current streak 24 days</div></section>';
  const out = stripCalendarTitle(src);
  assert.ok(!out.includes('Contributions calendar'));
  assert.match(out, /Commits streaks/);
  assert.match(out, /Current streak 24 days/);
  assert.equal(stripCalendarTitle('no heading here'), 'no heading here');
});

test('cropBottom shrinks the framed height and the nested viewBox together', () => {
  const src = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="330"><g></g></svg>';
  const full = frameSvg(src, { title: 'T', theme: 'dark', maxScale: 1 });
  const cropped = frameSvg(src, { title: 'T', theme: 'dark', maxScale: 1, cropBottom: 50 });
  const h = svg => Number(/^<svg[^>]* height="(\d+)"/.exec(svg)[1]);
  assert.equal(h(full) - h(cropped), 50);
  assert.match(cropped, /viewBox="0 0 480 280"/);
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
