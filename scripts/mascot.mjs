// Pixel-art mascot whose mood follows the LeetCode submission streak.
// Pure functions: streak math + SVG string generation (SMIL animation, no JS/CSS needed on GitHub).
import { THEMES, esc } from './svg.mjs';

const DAY_MS = 86_400_000;

/**
 * @param {number[]} activeDays sorted/unsorted unique UTC day indexes (epoch ms / 86_400_000) with >=1 submission
 * @param {number} nowMs
 * @returns {{current:number, max:number, daysSince:number|null}}
 */
export function computeStreaks(activeDays, nowMs = Date.now()) {
  const days = [...new Set(activeDays)].sort((a, b) => a - b);
  if (days.length === 0) return { current: 0, max: 0, daysSince: null };

  let max = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = days[i] === days[i - 1] + 1 ? run + 1 : 1;
    max = Math.max(max, run);
  }

  const today = Math.floor(nowMs / DAY_MS);
  const last = days[days.length - 1];
  const daysSince = Math.max(0, today - last);

  // A streak stays alive until a full day is missed: solved today or yesterday both count.
  let current = 0;
  if (daysSince <= 1) {
    current = 1;
    for (let i = days.length - 1; i > 0 && days[i] - days[i - 1] === 1; i--) current++;
  }
  return { current, max, daysSince };
}

export function moodFor({ current, daysSince }) {
  if (daysSince === null) return 'wave';
  if (current >= 7) return 'fire';
  if (current >= 1) return 'wave';
  if (daysSince <= 3) return 'idle';
  return 'sleep';
}

export function mascotText(mood, s, solved) {
  const plural = n => `${n} day${n === 1 ? '' : 's'}`;
  switch (mood) {
    case 'fire': return { title: 'On fire!', sub: `${s.current}-day LeetCode streak` };
    case 'wave': return s.daysSince === null
      ? { title: 'Hello there!', sub: `${solved} problems solved on LeetCode` }
      : { title: 'Hello! Nice to see you.', sub: `${s.current}-day LeetCode streak` };
    case 'idle': return { title: 'Taking a short break', sub: `Last solved ${plural(s.daysSince)} ago` };
    default: return { title: 'Zzz... recharging', sub: `Last solved ${plural(s.daysSince)} ago` };
  }
}

const C = { K: '#1e293b', B: '#38bdf8', D: '#0284c7', S: '#0f172a', E: '#67e8f9', P: '#a78bfa', W: '#f1f5f9', O: '#fb923c', Y: '#fde047' };
const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C[c]}"/>`;
const anim = (inner, attrs) => `<animate ${attrs} repeatCount="indefinite"/>${inner}`;
const frame = (content, values, dur) =>
  `<g>${anim('', `attributeName="opacity" values="${values}" calcMode="discrete" dur="${dur}"`)}${content}</g>`;
const bounce = (content, amp, dur) =>
  `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 ${-amp};0 0" dur="${dur}" repeatCount="indefinite"/>${content}</g>`;

// Sprite coordinates are in "cells" (20 x 16 grid), scaled by the outer transform.
const baseBody = () => [
  r(9, 0, 2, 1, 'P'), r(9, 1, 2, 1, 'K'),             // antenna
  r(4, 2, 12, 8, 'K'), r(5, 3, 10, 6, 'B'), r(6, 4, 8, 4, 'S'), // head + screen
  r(5, 10, 10, 5, 'K'), r(6, 10, 8, 4, 'B'), r(9, 11, 2, 2, 'E'), // body + chest light
  r(6, 15, 2, 1, 'K'), r(12, 15, 2, 1, 'K'),           // legs
].join('');
const armLeftDown = () => r(4, 11, 1, 3, 'B') + r(3, 11, 1, 3, 'K');
const armRightDown = () => r(15, 11, 1, 3, 'B') + r(16, 11, 1, 3, 'K');
const armRightUp = dx => r(15, 11, 2 + dx, 1, 'B') + r(16 + dx, 6, 1, 5, 'B') + r(17 + dx, 6, 1, 5, 'K') + r(16 + dx, 5, 2, 1, 'W');
const armLeftUp = dx => r(3 - dx, 11, 2 + dx, 1, 'B') + r(3 - dx, 6, 1, 5, 'B') + r(2 - dx, 6, 1, 5, 'K') + r(2 - dx, 5, 2, 1, 'W');

const eyesOpen = () => r(7, 5, 2, 2, 'E') + r(11, 5, 2, 2, 'E');
const eyesHappy = () => [r(7, 6, 1, 1, 'E'), r(8, 5, 1, 1, 'E'), r(9, 6, 1, 1, 'E'), r(10, 6, 1, 1, 'E'), r(11, 5, 1, 1, 'E'), r(12, 6, 1, 1, 'E')].join('');
const eyesClosed = () => r(7, 6, 2, 1, 'E') + r(11, 6, 2, 1, 'E');

function sprite(mood) {
  switch (mood) {
    case 'fire': {
      const sparks = [[1, 3, 'Y'], [18, 2, 'O'], [2, 9, 'P'], [17, 13, 'Y'], [0, 14, 'O'], [19, 8, 'P']]
        .map(([x, y, c], i) => `<g>${anim('', `attributeName="opacity" values="0;1;0" dur="1.2s" begin="${(i * 0.2).toFixed(1)}s"`)}${r(x, y, 1, 1, c)}</g>`).join('');
      const flame = frame(r(9, -1, 2, 1, 'O') + r(9, -2, 1, 1, 'Y'), '1;0', '0.5s') + frame(r(9, -1, 2, 1, 'Y') + r(10, -2, 1, 1, 'O'), '0;1', '0.5s');
      const body = baseBody() + eyesHappy() + r(8, 7, 4, 1, 'E');
      const jump = frame(armLeftUp(0) + armRightUp(0), '1;0', '0.5s') + frame(armLeftUp(1) + armRightUp(1), '0;1', '0.5s');
      return sparks + bounce(body + jump + flame, 0.8, '0.5s');
    }
    case 'wave':
      return bounce(
        baseBody() + eyesHappy() + r(8, 7, 4, 1, 'E') + armLeftDown() +
        frame(armRightUp(0), '1;0', '0.8s') + frame(armRightUp(1), '0;1', '0.8s'),
        0.3, '2s');
    case 'idle':
      return baseBody() + armLeftDown() + armRightDown() + r(9, 7, 2, 1, 'E') +
        `<g>${anim('', 'attributeName="opacity" values="1;0;1" keyTimes="0;0.9;0.95" calcMode="discrete" dur="4s"')}${eyesOpen()}</g>`;
    default: { // sleep
      const z = [[150, 54, 14, '0s'], [162, 40, 18, '1s'], [176, 24, 22, '2s']].map(([x, y, size, begin]) =>
        `<text x="${x}" y="${y}" font-family="monospace" font-weight="700" font-size="${size}" fill="#94a3b8" opacity="0">Z` +
        `<animate attributeName="opacity" values="0;1;0" dur="3s" begin="${begin}" repeatCount="indefinite"/></text>`).join('');
      const body = `<g opacity="0.75">${baseBody()}${eyesClosed()}${armLeftDown()}${armRightDown()}</g>`;
      return { z, body: bounce(body, -0.25, '3s') };
    }
  }
}

export function mascotSvg(streaks, solved, theme = 'dark') {
  const t = THEMES[theme];
  const mood = moodFor(streaks);
  const text = mascotText(mood, streaks, solved);
  const art = sprite(mood);
  const body = typeof art === 'string' ? art : art.body;
  const extras = typeof art === 'string' ? '' : art.z;
  const label = `Pixel-art mascot, ${mood} mood: ${text.title} ${text.sub}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="176" viewBox="0 0 460 176" shape-rendering="crispEdges" font-family="'Segoe UI',Roboto,Arial,sans-serif" role="img" aria-label="${esc(label)}">
  <g transform="translate(20 32) scale(8)">${body}</g>
  ${extras}
  <polygon points="204,80 190,90 204,100" fill="${t.bg}" stroke="${t.border}"/>
  <rect x="204.5" y="46.5" width="240" height="88" rx="10" fill="${t.bg}" stroke="${t.border}"/>
  <rect x="204" y="82" width="2" height="16" fill="${t.bg}"/>
  <text x="222" y="78" font-size="17" font-weight="700" fill="${t.title}">${esc(text.title)}</text>
  <text x="222" y="101" font-size="13" fill="${t.text}">${esc(text.sub)}</text>
  <text x="222" y="122" font-size="11" fill="${t.text}" opacity="0.8">Mood follows my LeetCode streak</text>
</svg>
`;
}
