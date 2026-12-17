import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCalendar, giantCalendarSvg } from './giant.mjs';

const tile = (fill, h) => `<g><path fill="${fill}" d="M1.7,2 0,1 1.7,0 3.4,1 z"/><path fill="${fill}" filter="url(#brightness1)" d="M0,1 1.7,2 1.7,${2 + h} 0,${1 + h} z"/></g>`;
const raw = `<svg><foreignObject><div><h3>Commits streaks</h3><div>Current streak 24 days</div><div>Best streak 30 days</div>
  <div>Highest in a day at 13</div><div>Average per day at ~0.58</div></div></foreignObject>
  ${[0, 0.46, 0, 0, 1.38, 0, 0, 0, 0, 6, 0, 0, 0, 0].map((h, i) => tile(h === 0 ? '#ebedf0' : h > 3 ? '#216e39' : '#40c463', h)).join('')}</svg>`;
const balanced = svg => (svg.match(/<g[ >]/g) || []).length === (svg.match(/<\/g>/g) || []).length;

test('parseCalendar reads per-day heights, levels and the headline stats', () => {
  const { days, stats } = parseCalendar(raw);
  assert.equal(days.length, 14);
  assert.equal(days[1].level, 2);
  assert.ok(Math.abs(days[1].h - 0.46) < 1e-9);
  assert.equal(days[9].h, 6);
  assert.deepEqual(stats, { currentStreak: 24, bestStreak: 30, highest: 13, average: 0.58 });
});

test('parseCalendar tolerates missing stats and returns no days for foreign input', () => {
  assert.deepEqual(parseCalendar('<svg/>').days, []);
  assert.equal(parseCalendar('<svg/>').stats.currentStreak, null);
});

test('giantCalendarSvg renders a valid, balanced SVG for both themes with the giant and the bars', () => {
  const cal = parseCalendar(raw);
  for (const theme of ['dark', 'light']) {
    const svg = giantCalendarSvg(cal, theme);
    assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'));
    assert.ok(balanced(svg), theme);
    assert.ok(!/undefined|NaN|Infinity/.test(svg), theme);
    assert.match(svg, /width="900"/);
    assert.match(svg, /24 days/);
    assert.match(svg, /13 commits/);
    assert.equal((svg.match(/attributeName="transform" type="scale" values="1 1;1 1;1 0\.001/g) || []).length, 3); // one crush per active day
  }
});

test('giantCalendarSvg falls back to dashes when stats are unknown and rejects empty input', () => {
  const svg = giantCalendarSvg({ days: [{ level: 0, h: 0 }], stats: { currentStreak: null, bestStreak: null, highest: null, average: null } }, 'dark');
  assert.match(svg, />- days</);
  assert.throws(() => giantCalendarSvg({ days: [], stats: {} }, 'dark'), /no calendar days/);
});

test('every crush happens before the loop-end rebuild, in walking order', () => {
  const svg = giantCalendarSvg(parseCalendar(raw), 'dark');
  const times = [...svg.matchAll(/type="scale" values="1 1;1 1;1 0\.001;1 0\.001;1 1;1 1" keyTimes="0;([\d.]+);([\d.]+);([\d.]+);([\d.]+);1"/g)].map(m => m.slice(1).map(Number));
  assert.equal(times.length, 3);
  for (const [a, b, rs, re] of times) assert.ok(a < b && b < rs && rs < re && re < 1);
});

test('days behind the giant\'s starting point still get valid, increasing animation times', () => {
  // all activity in week 0, which is behind where the giant first appears
  const days = Array.from({ length: 14 }, (_, i) => (i < 7 && i % 2 ? { level: 2, h: 1 } : { level: 0, h: 0 }));
  const svg = giantCalendarSvg({ days, stats: {} }, 'dark');
  const kts = [...svg.matchAll(/values="1 1;1 1;1 0\.001;1 0\.001;1 1;1 1" keyTimes="([^"]+)"/g)].map(m => m[1].split(';').map(Number));
  assert.equal(kts.length, 3);
  for (const k of kts) for (let i = 1; i < k.length; i++) assert.ok(k[i] > k[i - 1], `keyTimes not increasing: ${k}`);
});
