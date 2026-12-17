import test from 'node:test';
import { leetcodeSvg } from './svg.mjs';
import assert from 'node:assert/strict';
import { computeStreaks, moodFor, mascotText, mascotPanel, MASCOT_PANEL_WIDTH } from './mascot.mjs';

const DAY = 86_400_000;
const at = day => day * DAY + 12 * 3_600_000; // noon UTC of a day index

test('streak counts consecutive days ending today', () => {
  assert.deepEqual(computeStreaks([7, 8, 9, 10], at(10)), { current: 4, max: 4, daysSince: 0 });
});

test('streak survives until a full day is missed (yesterday counts)', () => {
  assert.equal(computeStreaks([8, 9], at(10)).current, 2);
  assert.equal(computeStreaks([8, 9], at(11)).current, 0);
});

test('max streak is found across gaps and duplicates are ignored', () => {
  const s = computeStreaks([1, 2, 3, 3, 4, 10, 11], at(30));
  assert.equal(s.max, 4);
  assert.equal(s.current, 0);
  assert.equal(s.daysSince, 19);
});

test('empty data yields null daysSince', () => {
  assert.deepEqual(computeStreaks([], at(5)), { current: 0, max: 0, daysSince: null });
});

test('mood thresholds', () => {
  assert.equal(moodFor({ current: 7, daysSince: 0 }), 'fire');
  assert.equal(moodFor({ current: 6, daysSince: 0 }), 'wave');
  assert.equal(moodFor({ current: 1, daysSince: 1 }), 'wave');
  assert.equal(moodFor({ current: 0, daysSince: 2 }), 'idle');
  assert.equal(moodFor({ current: 0, daysSince: 3 }), 'idle');
  assert.equal(moodFor({ current: 0, daysSince: 4 }), 'sleep');
  assert.equal(moodFor({ current: 0, daysSince: null }), 'wave');
});

test('text uses singular and plural', () => {
  assert.match(mascotText('idle', { daysSince: 1 }).sub, /1 day ago/);
  assert.match(mascotText('sleep', { daysSince: 9 }).sub, /9 days ago/);
});

test('every mood embeds in the LeetCode card for both themes', () => {
  const stats = { total: 139, easy: 61, medium: 73, hard: 5, ranking: 1000, maxStreak: 41, badge: null };
  for (const s of [{ current: 9, daysSince: 0 }, { current: 2, daysSince: 0 }, { current: 0, daysSince: 2 }, { current: 0, daysSince: 20 }]) {
    for (const theme of ['dark', 'light']) {
      const panel = { ...mascotPanel(s, 139, theme), width: MASCOT_PANEL_WIDTH };
      const svg = leetcodeSvg(stats, 'u', theme, panel);
      assert.ok(svg.startsWith('<svg') && svg.trimEnd().endsWith('</svg>'));
      assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length);
      assert.ok(!svg.includes('undefined') && !svg.includes('NaN'));
      assert.match(svg, /width="610"/);
      assert.match(leetcodeSvg(stats, 'u', theme, panel, 900), /width="900"/);
    }
  }
});

test('card without a panel keeps its original width', () => {
  assert.match(leetcodeSvg({ total: 1, easy: 1, medium: 0, hard: 0, ranking: 1, maxStreak: 1 }, 'u'), /width="420"/);
});
