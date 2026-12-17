// The 3D contribution calendar (one bar per day, same 2:1 isometric look as the generator's image) with a giant
// striding down the board and stomping every bar in his path. SMIL only, so it animates inside a GitHub <img>.
import { THEMES, esc } from './svg.mjs';

const FONT = `font-family="'Segoe UI',Roboto,Arial,sans-serif"`;
const LEVEL = { '#ebedf0': 0, '#9be9a8': 1, '#40c463': 2, '#30a14e': 3, '#216e39': 4 };
const rng = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

/**
 * Reads per-day bar heights (oldest first, 7 per week) and the headline stats out of the calendar generator's SVG.
 * @returns {{days:{level:number,h:number}[], stats:{currentStreak:number|null,bestStreak:number|null,highest:number|null,average:number|null}}}
 */
export function parseCalendar(raw) {
  const re = /<path fill="(#[0-9a-fA-F]{6})" d="M1\.7,2 0,1 1\.7,0 3\.4,1 z"\/>\s*<path fill="#[0-9a-fA-F]{6}" filter="url\(#brightness1\)" d="M0,1 1\.7,2 1\.7,([\d.]+) 0,([\d.]+) z"\/>/g;
  const days = [];
  let m;
  while ((m = re.exec(raw))) days.push({ level: LEVEL[m[1].toLowerCase()] ?? 0, h: Math.max(0, Number(m[2]) - 2) });
  const text = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const num = rx => { const f = rx.exec(text); return f ? Number(f[1]) : null; };
  return {
    days,
    stats: {
      currentStreak: num(/Current streak (\d+) days?/),
      bestStreak: num(/Best streak (\d+) days?/),
      highest: num(/Highest in a day at (\d+)/),
      average: num(/Average per day at ~?([\d.]+)/),
    },
  };
}

const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f))); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
const lift = (hex, f) => { const n = parseInt(hex.slice(1), 16); const ch = s => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * f); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };

/**
 * @param {{days:{level:number,h:number}[], stats:object}} cal
 * @param {'dark'|'light'} theme
 */
export function giantCalendarSvg(cal, theme = 'dark') {
  const { days, stats } = cal;
  if (!days.length) throw new Error('no calendar days');
  const dark = theme === 'dark';
  const c = THEMES[theme];
  const weeks = Math.ceil(days.length / 7);
  const W = 900, K = 8;
  const hs = K;                                  // one generator height unit in px
  const slab = 5;                                // every day is at least a thin slab so empty days read as boxes
  const P = (w, d, z = 0) => [(w - d) * 1.7 * K, (w + d) * K - z];
  const f1 = n => n.toFixed(1);
  const pts = a => a.map(p => `${f1(p[0])},${f1(p[1])}`).join(' ');
  const palette = dark
    ? { 0: '#2d333b', 1: '#196c2e', 2: '#2ea043', 3: '#3fb950', 4: '#56d364' }
    : { 0: '#e6e9ee', 1: '#9be9a8', 2: '#40c463', 3: '#30a14e', 4: '#216e39' };
  const outline = dark ? '#0d1117' : '#d0d7de';

  // bounds of the board (+ tallest bar) -> centring offsets
  const maxH = Math.max(...days.map(d => d.h), 0);
  const corners = [P(0, 0), P(weeks, 0), P(weeks, 7), P(0, 7)];
  const minX = Math.min(...corners.map(p => p[0])), maxX = Math.max(...corners.map(p => p[0]));
  const minY = Math.min(...corners.map(p => p[1])) - maxH * hs - 10, maxY = Math.max(...corners.map(p => p[1])) + 26;
  const ox = (W - (maxX - minX)) / 2 - minX;
  const top = 76;                                // leaves room above the board for the giant's head
  const oy = top - minY;
  const H = Math.round(maxY - minY + top + 34);

  /* ---- choreography ---- */
  const WS = 1.5, WE = weeks + 8;                 // giant walks from week WS to WE along the middle row
  const WALK = 22;                               // seconds to cross the board
  const T = WALK + 2.2;                          // + hold, fade out, fresh restart
  const speed = (WE - WS) / WALK;                // weeks per second
  const tAt = w => (w + 0.5 - WS) / speed;       // time the giant is level with week w
  const feet = w => { const [x, y] = P(w + 0.5, 3.5); return [x + ox, y + oy]; };
  const kt = v => Math.min(1, Math.max(0, v / T)).toFixed(4);
  const rand = rng(21);

  /* ---- board ---- */
  const face = (w0, d0, w1, d1, z0, z1, col) => {
    const L = [P(w0, d1, z0), P(w1, d1, z0), P(w1, d1, z1), P(w0, d1, z1)];
    const R = [P(w1, d0, z0), P(w1, d1, z0), P(w1, d1, z1), P(w1, d0, z1)];
    const Tp = [P(w0, d0, z1), P(w1, d0, z1), P(w1, d1, z1), P(w0, d1, z1)];
    return `<polygon points="${pts(L)}" fill="${shade(col, dark ? 0.72 : 0.86)}"/>
      <polygon points="${pts(R)}" fill="${shade(col, dark ? 0.5 : 0.7)}"/>
      <polygon points="${pts(Tp)}" fill="${dark ? lift(col, 0.1) : col}" stroke="${outline}" stroke-width="0.4"/>`;
  };
  const order = days.map((d, i) => ({ d, i, w: Math.floor(i / 7), dd: i % 7 })).sort((a, b) => a.w + a.dd - (b.w + b.dd) || a.w - b.w);
  const bars = [];
  const crushTimes = [];
  const fx = [];
  // The scene fades out after the giant has left; bars are restored while it is fully transparent, then it fades in
  // from the beginning. (A visible rebuild would look like the animation rewinding.)
  const FADE_OUT = T - 0.7, GONE = T - 0.25, rebuildStart = T - 0.15, rebuildEnd = T - 0.1, FADE_IN = 0.45;
  for (const { d, w, dd } of order) {
    const i0 = 0.05;
    const w0 = w + i0, d0 = dd + i0, w1 = w + 1 - i0, d1 = dd + 1 - i0;
    const tile = face(w0, d0, w1, d1, 0, slab, d.level > 0 ? palette[d.level] : palette[0]);
    const z1 = slab + d.h * hs;
    if (d.level === 0 || d.h <= 0) { bars.push(`<g transform="translate(${f1(ox)} ${f1(oy)})">${tile}</g>`); continue; }
    // days behind the giant's entry point collapse as he appears, so keyTimes always stay valid and increasing
    const t = Math.max(tAt(w) - 0.25, 0.55);
    crushTimes.push(t);
    const a = kt(t - 0.01), b = kt(t + 0.3);
    const base = P(w1, d1, slab);
    const bar = face(w0, d0, w1, d1, slab, z1, palette[d.level]);
    const topC = P((w0 + w1) / 2, (d0 + d1) / 2, z1);
    // collapse when the giant arrives, rebuild at the end of the loop
    bars.push(`<g transform="translate(${f1(ox)} ${f1(oy)})">${tile}
      <g transform="translate(${f1(base[0])} ${f1(base[1])})"><g>
        <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.001;1 0.001;1 1;1 1" keyTimes="0;${a};${b};${kt(rebuildStart)};${kt(rebuildEnd)};1" dur="${T}s" repeatCount="indefinite"/>
        <g transform="translate(${f1(-base[0])} ${f1(-base[1])})">${bar}</g></g></g></g>`);
    // dust + debris at the moment of impact
    const hx = topC[0] + ox, hy = topC[1] + oy;
    const dustCol = dark ? '#94a3b8' : '#a8b3c2';
    const dust = `<circle cx="${f1(hx)}" cy="${f1(hy + 6)}" r="0" fill="${dustCol}" opacity="0">
        <animate attributeName="r" values="0;0;5;${f1(14 + d.h * 3)};0" keyTimes="0;${kt(t)};${kt(t + 0.02)};${kt(t + 0.7)};1" dur="${T}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;0.75;0;0" keyTimes="0;${kt(t)};${kt(t + 0.02)};${kt(t + 0.7)};1" dur="${T}s" repeatCount="indefinite"/></circle>`;
    const chunks = d.h < 1 ? 2 : 4;
    const debris = Array.from({ length: chunks }, () => {
      const vx = (rand() - 0.5) * 44, vy = 26 + rand() * 30, sz = 2 + Math.floor(rand() * 3);
      const samples = [0, 0.25, 0.5, 0.75, 1].map(s => [t + 0.02 + s * 0.8, hx + vx * s, hy - vy * s + 96 * s * s]);
      return `<rect x="${-sz / 2}" y="${-sz / 2}" width="${sz}" height="${sz}" fill="${palette[d.level]}" opacity="0">
        <animateTransform attributeName="transform" type="translate" values="${f1(hx)} ${f1(hy)};${samples.map(s => `${f1(s[1])} ${f1(s[2])}`).join(';')}" keyTimes="0;${samples.map(s => kt(s[0])).join(';')}" dur="${T}s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;${kt(t)};${kt(t + 0.03)};${kt(t + 0.65)};${kt(t + 0.85)};1" dur="${T}s" repeatCount="indefinite"/></rect>`;
    }).join('');
    fx.push(dust + debris);
  }

  /* ---- the brute: an original big green strongman (facing +week). Origin = ground contact between the feet. ---- */
  const G = '#5cbd4a', GD = '#3a8a36', GL = '#9be571', GX = '#26602a', SHORTS = '#3b4a7e', SHORTS_D = '#2a365e', HAIR = '#0f1a12', INK = '#0b1a0d';
  const GAIT = 1.6;
  const spl = n => Array.from({ length: n }, () => '0.35 0 0.65 1').join(';');
  const rot = (vals, kts, begin = 0) => `<animateTransform attributeName="transform" type="rotate" values="${vals.map(v => `${v} 0 0`).join(';')}" keyTimes="${kts.join(';')}" calcMode="spline" keySplines="${spl(vals.length - 1)}" dur="${GAIT}s" begin="${begin}s" repeatCount="indefinite"/>`;
  // volume: lit from the left, so every limb fades from highlight to shadow across its width
  const grads = `<linearGradient id="skN" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${GL}"/><stop offset="0.45" stop-color="${G}"/><stop offset="1" stop-color="${GD}"/></linearGradient>
    <linearGradient id="skF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${G}"/><stop offset="0.5" stop-color="${GD}"/><stop offset="1" stop-color="${GX}"/></linearGradient>
    <radialGradient id="skT" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="${GL}"/><stop offset="0.5" stop-color="${G}"/><stop offset="1" stop-color="${GD}"/></radialGradient>`;
  const SN = 'url(#skN)', SF = 'url(#skF)';
  // hip: forward at heel strike, under the body at mid-stance, back at toe-off, swinging through; knee flexes on the swing
  const HIP = [-26, -5, 24, -4, -26], HIP_K = [0, 0.25, 0.5, 0.78, 1];
  const KNEE = [4, 14, 8, 62, 34, 4], KNEE_K = [0, 0.25, 0.5, 0.66, 0.84, 1];
  // joints are overlapping round caps, so limbs read as one connected body instead of stacked paper cut-outs
  const leg = (x, begin, fill) => `<g transform="translate(${x} -62)"><g>${rot(HIP, HIP_K, begin)}
      <circle r="17" fill="${fill}"/>
      <path d="M-16 -2 C-22 12 -19 28 -12 40 L12 40 C19 28 22 12 16 -2 Z" fill="${fill}"/>
      <path d="M-18 -4 C-20 6 -19 14 -19 22 L19 22 C19 14 20 6 18 -4 Z" fill="${SHORTS}"/><path d="M-19 20 H19 V24 H-19 Z" fill="${SHORTS_D}"/>
      <g transform="translate(0 39)"><g>${rot(KNEE, KNEE_K, begin)}
        <circle r="12.5" fill="${fill}"/>
        <path d="M-12 -3 C-18 8 -15 24 -7 35 L7 35 C15 24 18 8 12 -3 Z" fill="${fill}"/>
        <g transform="translate(0 34)"><circle r="7.5" fill="${fill}"/><path d="M-8 -2 L17 -2 Q28 2 27 10 L-8 10 Z" fill="${fill}"/><path d="M16 0 Q25 3 25 9" stroke="${INK}" stroke-width="0.9" fill="none" opacity="0.45"/></g>
      </g></g></g></g>`;
  // Arms: shorter and much thicker than before (a strongman's arms are short and heavy), with a modest swing.
  // Arms: heavy but clearly lighter than the legs, with a modest swing.
  const arm = (x, begin, fill, bias = 0) => `<g transform="translate(${x} -100)"><g>${rot([20 + bias, -24 + bias, 20 + bias], [0, 0.5, 1], begin)}
      <circle r="13" fill="${fill}"/>
      <path d="M-14 -4 C-19 10 -16 24 -11 33 L11 33 C16 24 19 10 14 -4 Z" fill="${fill}"/>
      <g transform="translate(0 32)"><g>${rot([-38, -54, -38], [0, 0.5, 1], begin)}
        <circle r="11" fill="${fill}"/>
        <path d="M-12 -2 C-16 8 -14 21 -9 30 L9 30 C14 21 16 8 12 -2 Z" fill="${fill}"/>
        <g transform="translate(0 33)"><circle r="11.5" fill="${fill}"/><path d="M-6 -3 V5 M0 -5 V6 M6 -3 V5" stroke="${INK}" stroke-width="1" opacity="0.45" fill="none"/></g>
      </g></g></g></g>`;
  // Deltoid = rounded shoulder muscle. The near one is drawn over the top of the near arm, so the arm tucks under it.
  const delt = (x, hi) => `<g transform="rotate(${x < 0 ? -14 : 14} ${x} -100)"><ellipse cx="${x}" cy="-100" rx="16.5" ry="12.5" fill="url(#skT)"/>
      <ellipse cx="${x + (x < 0 ? -2 : 2)}" cy="-104.5" rx="9" ry="4.6" fill="${GL}" opacity="${hi}"/>
      <path d="M${x - 9} -90.5 Q${x} -87.5 ${x + 10} -90.5" stroke="${GX}" stroke-width="1.2" fill="none" opacity="0.22" stroke-linecap="round"/></g>`;
  // trapezius: the slope that carries the line of the neck into each shoulder
  const trap = sd => `<path d="M${sd * 10} -121 C${sd * 20} -118 ${sd * 31} -113 ${sd * 40} -106 L${sd * 30} -96 C${sd * 24} -104 ${sd * 16} -110 ${sd * 9} -112 Z" fill="${GL}" opacity="0.3"/>
      <path d="M${sd * 10} -121 C${sd * 20} -118 ${sd * 31} -113 ${sd * 40} -106" stroke="${GX}" stroke-width="1" fill="none" opacity="0.25"/>`;
  const torso = `<path d="M-40 -104 C-42 -112 -26 -116 -10 -121 L10 -121 C26 -116 42 -112 40 -104 C46 -92 32 -78 18 -60 L-18 -60 C-32 -78 -46 -92 -40 -104 Z" fill="url(#skT)"/>
      <rect x="-9" y="-121" width="18" height="12" rx="5" fill="${GD}"/>
      ${trap(-1)}${trap(1)}
      ${delt(-38, 0.4)}
      <ellipse cx="-14" cy="-97" rx="15" ry="10.5" fill="${GL}" opacity="0.45"/><ellipse cx="16" cy="-97" rx="15" ry="10.5" fill="${GL}" opacity="0.32"/>
      <path d="M0 -106 V-64" stroke="${GX}" stroke-width="1.5" opacity="0.55"/>
      ${[-84, -76, -68].map(y => `<rect x="-11" y="${y}" width="9.5" height="6" rx="2.5" fill="${GX}" opacity="0.35"/><rect x="1.5" y="${y}" width="9.5" height="6" rx="2.5" fill="${GX}" opacity="0.35"/>`).join('')}`;
  // expressions: calm glare while walking, full roar whenever a building is crushed
  const calmFace = `<path d="M-6 -3 L12 -6" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
      <ellipse cx="-1" cy="0" rx="3.2" ry="2.4" fill="#f1f5f9"/><ellipse cx="9" cy="-1.6" rx="3.2" ry="2.4" fill="#f1f5f9"/>
      <circle cx="0.4" cy="0.2" r="1.5" fill="#166534"/><circle cx="10.2" cy="-1.4" r="1.5" fill="#166534"/>
      <path d="M-3 9 Q4 5 12 8" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M-1 8.6 H11 M1 7.3 V9.6 M5 6.6 V9.6 M9 7 V9.6" stroke="#f8fafc" stroke-width="1.2" opacity="0.9"/>`;
  const roarFace = `<path d="M-8 -2 L13 -8" stroke="${INK}" stroke-width="5.6" stroke-linecap="round"/>
      <ellipse cx="-1" cy="0.5" rx="3.6" ry="2" fill="#ecfccb"/><ellipse cx="9.5" cy="-1.4" rx="3.6" ry="2" fill="#ecfccb"/>
      <circle cx="0.4" cy="0.6" r="1.4" fill="#4d7c0f"/><circle cx="10.4" cy="-1.2" r="1.4" fill="#4d7c0f"/>
      <path d="M-5 6 Q4 2 14 5 Q14 18 4 19 Q-6 17 -5 6 Z" fill="#3b0d0d"/>
      <path d="M-3 6.2 Q4 3.6 12 5.6 L12 9 Q4 7 -3 9 Z" fill="#f8fafc"/><path d="M-2 17 Q4 18.6 11 16.6 L10.5 14 Q4 15.4 -1.5 14 Z" fill="#f8fafc"/>
      <ellipse cx="4.5" cy="14" rx="5" ry="2.6" fill="#be3d4a"/>`;
  const merged = [];
  for (const t0 of [...crushTimes].sort((a, b) => a - b)) {
    const from = Math.max(0, t0 - 0.12), to = Math.min(WALK, t0 + 0.5);
    if (merged.length && from <= merged[merged.length - 1][1]) merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], to);
    else merged.push([from, to]);
  }
  const rt = [0], rv = [0];
  for (const [from, to] of merged) { rt.push(from, to); rv.push(1, 0); }
  const [roarT, roarV] = (() => { const tt = [], vv = []; rt.forEach((v, i) => { if (!tt.length || v > tt[tt.length - 1]) { tt.push(v); vv.push(rv[i]); } }); return [tt, vv]; })();
  const roarKeys = `keyTimes="${roarT.map(kt).join(';')}" calcMode="discrete" dur="${T}s" repeatCount="indefinite"`;
  const head = `<g transform="translate(4 -130)"><g>
      <animateTransform attributeName="transform" type="rotate" values="${roarV.map(v => (v ? '-7 0 14' : '0 0 14')).join(';')}" ${roarKeys}/>
      <path d="M-13 -2 C-13 -14 13 -14 13 -2 C13 8 8 15 0 15 C-8 15 -13 8 -13 -2 Z" fill="url(#skT)"/>
      <path d="M-13 4 C-10 14 10 14 13 4 L13 8 C9 18 -9 18 -13 8 Z" fill="${GD}"/>
      <path d="M-12 -4 C-13 -17 -2 -22 8 -19 C13 -17 15 -11 13 -6 C8 -11 -2 -12 -12 -4 Z" fill="${HAIR}"/>
      <ellipse cx="-13" cy="1" rx="3" ry="4" fill="${GD}"/>
      <g>${calmFace}<animate attributeName="opacity" values="${roarV.map(v => 1 - v).join(';')}" ${roarKeys}/></g>
      <g opacity="0">${roarFace}<animate attributeName="opacity" values="${roarV.join(';')}" ${roarKeys}/></g>
    </g></g>`;
  // shorts: a waistband over the hips (drawn last so no limb ever covers it); each thigh also carries its own sleeve
  const shortsBase = `<path d="M-28 -70 L28 -70 L30 -50 L15 -43 L9 -52 L3 -44 L-4 -52 L-10 -43 L-30 -50 Z" fill="${SHORTS}"/><path d="M-28 -70 H28 V-64 H-28 Z" fill="${SHORTS_D}"/>`;
  const GS = 0.78;                               // overall size of the brute
  const giant = `<g transform="scale(${GS})">
    <ellipse cx="4" cy="3" rx="40" ry="12" fill="#000" opacity="${dark ? 0.42 : 0.24}"/>
    <g>
      <animateTransform attributeName="transform" type="translate" values="0 0;0 3;0 0;0 3;0 0" keyTimes="0;0.25;0.5;0.75;1" dur="${GAIT}s" repeatCount="indefinite"/>
      <g transform="rotate(-5 0 -62)">${arm(-37, -GAIT / 2, SF)}</g>
      ${leg(-14, -GAIT / 2, SF)}
      <g transform="rotate(-5 0 -62)">${torso}</g>
      ${leg(14, 0, SN)}
      ${shortsBase}
      <g transform="rotate(-5 0 -62)">
        ${head}
        ${arm(37, 0, SN, -12)}
        ${delt(38, 0.5)}
      </g>
    </g>
  </g>`;
  const feetDust = [0, GAIT / 2].map(begin => `<ellipse cx="${(30 * GS).toFixed(1)}" cy="-1" rx="0" ry="0" fill="none" stroke="${dark ? '#94a3b8' : '#a8b3c2'}" stroke-width="2" opacity="0">
      <animate attributeName="rx" values="0;${(30 * GS).toFixed(1)}" dur="${GAIT}s" begin="${begin}s" repeatCount="indefinite"/>
      <animate attributeName="ry" values="0;${(10 * GS).toFixed(1)}" dur="${GAIT}s" begin="${begin}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.8;0" dur="${GAIT}s" begin="${begin}s" repeatCount="indefinite"/></ellipse>
    <circle cx="${(30 * GS).toFixed(1)}" cy="-4" r="0" fill="${dark ? '#94a3b8' : '#b6c0cc'}" opacity="0">
      <animate attributeName="r" values="0;${(13 * GS).toFixed(1)}" dur="${GAIT}s" begin="${begin}s" repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.6;0" dur="${GAIT}s" begin="${begin}s" repeatCount="indefinite"/></circle>`).join('');
  const [sx, sy] = feet(WS), [ex, ey] = feet(WE);
  // He walks once, then is hidden and snaps back to the start instantly (no visible slide back), while the scene is faded out.
  const wEnd = WALK / T, eps = 0.0002;
  const walker = `<g opacity="0">
    <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;${kt(0.7)};${wEnd.toFixed(4)};${(wEnd + eps).toFixed(4)};1" dur="${T}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="${f1(sx)} ${f1(sy)};${f1(ex)} ${f1(ey)};${f1(sx)} ${f1(sy)};${f1(sx)} ${f1(sy)}" keyTimes="0;${wEnd.toFixed(4)};${(wEnd + eps).toFixed(4)};1" dur="${T}s" repeatCount="indefinite"/>
    ${feetDust}${giant}</g>`;

  /* ---- stats + legend ---- */
  const fmt = v => (v === null || v === undefined ? '-' : v);
  const avg = stats.average == null ? '-' : `~${stats.average}`;
  const rows = [
    ['Current streak', `${fmt(stats.currentStreak)} days`], ['Best streak', `${fmt(stats.bestStreak)} days`],
    ['Busiest day', `${fmt(stats.highest)} commits`], ['Average', `${avg} / day`],
  ];
  const statSvg = rows.map(([k, v], i) => `<text x="${W - 250}" y="${72 + i * 24}" font-size="13" fill="${c.text}">${esc(k)}</text><text x="${W - 24}" y="${72 + i * 24}" text-anchor="end" font-size="13" font-weight="700" fill="${c.title}">${esc(v)}</text>`).join('');
  const legend = [0, 1, 2, 3, 4].map((l, i) => `<rect x="${W - 24 - (5 - i) * 14 - 36}" y="${H - 26}" width="10" height="10" rx="2" fill="${palette[l]}" stroke="${outline}" stroke-width="0.4"/>`).join('');
  const label = `Contribution calendar in 3D, a giant stomping through the bars. Current streak ${fmt(stats.currentStreak)} days, best ${fmt(stats.bestStreak)}, busiest day ${fmt(stats.highest)} commits.`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${FONT} role="img" aria-label="${esc(label)}">
  <defs>${grads}<clipPath id="card"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="10"/></clipPath></defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  <g clip-path="url(#card)"><g opacity="0">
    <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;${kt(FADE_IN)};${kt(FADE_OUT)};${kt(GONE)};1" dur="${T}s" repeatCount="indefinite"/>
    ${bars.join('\n')}
    ${fx.join('\n')}
    ${walker}
  </g></g>
  <text x="24" y="30" font-size="15" font-weight="700" fill="${c.title}">Contribution calendar</text>
  <text x="24" y="46" font-size="11" fill="${c.text}">Last 12 months, in 3D. A giant is stomping through it.</text>
  ${statSvg}
  <text x="${W - 24 - 5 * 14 - 44}" y="${H - 17}" text-anchor="end" font-size="10" fill="${c.text}">Less</text>${legend}<text x="${W - 60}" y="${H - 17}" font-size="10" fill="${c.text}">More</text>
</svg>
`;
}
