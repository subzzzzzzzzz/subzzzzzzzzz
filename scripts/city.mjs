// Isometric "tech city": every language is a building, height = share of code.
// Pure functions (data prep + SVG string). Animated with SMIL so it plays inside a GitHub <img>.
import { THEMES, esc } from './svg.mjs';

const FONT = `font-family="'Segoe UI',Roboto,Arial,sans-serif"`;

const KNOWN = {
  TypeScript: ['TS', '#3178c6'], JavaScript: ['JS', '#f1e05a'], HTML: ['HTML', '#e34c26'], CSS: ['CSS', '#7c3aed'],
  SCSS: ['SCSS', '#c6538c'], Python: ['PY', '#3572a5'], Dockerfile: ['DOCKER', '#2496ed'], Shell: ['SH', '#89e051'],
  Java: ['JAVA', '#b07219'], Go: ['GO', '#00add8'], Rust: ['RUST', '#dea584'], 'C#': ['C#', '#178600'],
  'C++': ['C++', '#f34b7d'], C: ['C', '#8a8a8a'], Vue: ['VUE', '#41b883'], PHP: ['PHP', '#4f5d95'],
  Ruby: ['RB', '#cc342d'], Kotlin: ['KT', '#a97bff'], Swift: ['SWIFT', '#f05138'], Dart: ['DART', '#00b4ab'],
  Makefile: ['MAKE', '#427819'], PowerShell: ['PS', '#5391fe'], Less: ['LESS', '#1d365d'], EJS: ['EJS', '#a91e50'],
};

const hashColor = name => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return hslToHex(h, 0.6, 0.55);
};
function hslToHex(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export const formatPct = pct => (pct >= 10 ? String(Math.round(pct)) : pct >= 0.1 ? pct.toFixed(1).replace(/\.0$/, '') : '<0.1');

/** @param {{name:string, bytes:number}[]} raw @returns {{name,short,color,pct,bytes}[]} top `max` by bytes with true share of the total */
export function prepareLanguages(raw, max = 7) {
  const total = raw.reduce((n, l) => n + l.bytes, 0);
  if (total <= 0) return [];
  return [...raw]
    .filter(l => l.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, max)
    .map(l => {
      const [short, color] = KNOWN[l.name] ?? [l.name.slice(0, 6).toUpperCase(), hashColor(l.name)];
      return { name: l.name, short, color, bytes: l.bytes, pct: (l.bytes / total) * 100 };
    });
}

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};
const mix = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * f);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};
const rng = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;


const mod = (a, n) => ((a % n) + n) % n;
const circDist = (a, b, n) => { const d = mod(a - b, n); return Math.min(d, n - d); };

/**
 * Timing plan so vehicles never occupy an intersection at the same moment.
 * Every vehicle loops on a fixed period; all periods divide the signal cycle pattern, so each vehicle reaches a
 * given intersection at the same phase of the cycle every lap. Street traffic (period `periodX`, two laps per
 * cycle pair) is placed in the gap between the two cross-street vehicles' passes at each intersection.
 *
 * @param {object} p
 * @param {number[]} p.uPlus   per street: fraction of the cross route (+y vehicle) at which it reaches that street
 * @param {number}   p.cycle   seconds; cross-street period (and the repeat interval of street windows)
 * @param {number}   p.crossTimeHalf  seconds a cross vehicle blocks an intersection on either side of its centre
 * @param {number}   p.streetTimeHalf same for the widest street vehicle
 * @returns {{carShift:number, streetCross:number[], margin:number}} margin > 0 means conflict-free
 */
export function planTraffic({ uPlus, cycle, crossTimeHalf, streetTimeHalf }) {
  const need = crossTimeHalf + streetTimeHalf;
  const step = 0.25;
  let best = { margin: -Infinity };
  for (let d = 0; d < cycle; d += step) {
    // bus (+y) has shift 0, car (-y) has shift d: crossing time at street i = u*cycle - shift (mod cycle)
    const tBus = uPlus.map(u => mod(u * cycle, cycle));
    const tCar = uPlus.map(u => mod((1 - u) * cycle - d, cycle));
    const streetCross = [];
    let worst = Infinity;
    for (let i = 0; i < uPlus.length; i++) {
      let bestT = 0, bestClear = -Infinity;
      for (let t = 0; t < cycle; t += step) {
        const clear = Math.min(circDist(t, tBus[i], cycle), circDist(t, tCar[i], cycle));
        if (clear > bestClear) { bestClear = clear; bestT = t; }
      }
      streetCross.push(bestT);
      worst = Math.min(worst, bestClear - need);
    }
    if (worst > best.margin) best = { margin: worst, carShift: d, streetCross };
  }
  return best;
}

export function citySvg(langs, theme = 'dark') {
  const dark = theme === 'dark';
  const c = THEMES[theme];
  const T = 150;
  const ux = T / 2, uy = T / 4;
  const P = (gx, gy) => [(gx - gy) * ux, (gx + gy) * uy];
  const pts = a => a.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
  const maxPct = Math.max(...langs.map(l => l.pct), 1);

  const cols = Math.min(4, langs.length) || 1;
  const rows = Math.ceil(langs.length / cols) || 1;
  const K = 1.5, s = 0.62, pad = 0.2;
  const cells = langs.map((l, i) => ({ ...l, gx: i % cols, gy: Math.floor(i / cols) }));

  const maxH = 190;
  const heightOf = pct => 34 + (maxH - 34) * Math.sqrt(pct / maxPct);

  // ground + streets
  const g0 = -0.6;
  const gx1 = (cols - 1) * K + pad + s + 0.6;
  const ROAD = 0.3; // road half-width
  const frontY = (rows - 1) * K + pad + s + 0.6; // front street centre
  const gy1 = frontY + 0.6;
  const ground = [P(g0, g0), P(gx1, g0), P(gx1, gy1), P(g0, gy1)];
  // Geometry is scaled to fit beside the legend; titles, legend and labels keep their natural size so the card
  // matches the others (a viewBox-wide image shrunk after the fact made all of its text about 17% smaller).
  const LEGEND_W = 190;
  const geomW = Math.max(...ground.map(p => p[0])) - Math.min(...ground.map(p => p[0]));
  const k = Math.min(1, (900 - 20 - LEGEND_W - 34) / geomW);
  const innerY = Array.from({ length: rows - 1 }, (_, i) => (i * K + pad + s + (i + 1) * K + pad) / 2);
  const crossX = cols >= 3 ? ((cols - 2) * K + pad + s + (cols - 1) * K + pad) / 2 : null;
  const roadCol = dark ? '#1b2540' : '#cbd5e1';
  const dashCol = dark ? '#3b4a6b' : '#94a3b8';
  const band = (x0, y0, x1, y1) => `<polygon points="${pts([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)])}" fill="${roadCol}"/>`;
  const dash = (x0, y0, x1, y1) => `<line x1="${P(x0, y0)[0]}" y1="${P(x0, y0)[1]}" x2="${P(x1, y1)[0]}" y2="${P(x1, y1)[1]}" stroke="${dashCol}" stroke-dasharray="6 6"/>`;
  const road = [
    ...innerY.flatMap(y => [band(g0, y - ROAD, gx1, y + ROAD), dash(g0, y, gx1, y)]),
    band(g0, frontY - ROAD, gx1, frontY + ROAD), dash(g0, frontY, gx1, frontY),
    ...(crossX === null ? [] : [band(crossX - ROAD, g0, crossX + ROAD, gy1), dash(crossX, g0, crossX, gy1)]),
  ].join('');

  /* ------------------------------------------------------------ vehicles */
  // Tiny isometric boxes in grid units; origin = ground centre of the vehicle (what animateMotion moves).
  const PV = ([x, y], z = 0) => { const [px, py] = P(x, y); return [px, py - z]; };
  const box = (x0, y0, x1, y1, z0, z1, top, left, right) => {
    const f = (x, y, z) => PV([x, y], z);
    return `<polygon points="${pts([f(x0, y1, z0), f(x1, y1, z0), f(x1, y1, z1), f(x0, y1, z1)])}" fill="${left}"/>
      <polygon points="${pts([f(x1, y1, z0), f(x1, y0, z0), f(x1, y0, z1), f(x1, y1, z1)])}" fill="${right}"/>
      <polygon points="${pts([f(x0, y0, z1), f(x1, y0, z1), f(x1, y1, z1), f(x0, y1, z1)])}" fill="${top}"/>`;
  };
  // part along the travel axis: lo..hi (length), width w; maps to x/y depending on axis
  const along = (axis, lo, hi, w) => (axis === 'x' ? [lo, -w / 2, hi, w / 2] : [-w / 2, lo, w / 2, hi]);
  const VS = 0.68; // vehicle scale
  const vehicle = ({ axis, sign, kind, color }) => {
    const glass = dark ? ['#1e3a5f', '#16304f'] : ['#93c5fd', '#60a5fa'];
    const body = [mix(color, 0.25), shade(color, 0.85), shade(color, 0.6)];
    const parts = [];
    const add = (lo, hi, w, z0, z1, [t, l, r]) => parts.push(box(...along(axis, lo, hi, w), z0, z1, t, l, r));
    const L = { car: 0.46, bus: 0.9, truck: 0.78 }[kind];
    const W = { car: 0.22, bus: 0.27, truck: 0.25 }[kind];
    const half = L / 2;
    parts.push(`<polygon points="${pts([PV([-half - 0.03, -W / 2 - 0.03]), PV([half + 0.03, -W / 2 - 0.03]), PV([half + 0.03, W / 2 + 0.03]), PV([-half - 0.03, W / 2 + 0.03])].map(([a, b]) => [a + 5, b + 2]))}" fill="#000" opacity="${dark ? 0.35 : 0.15}"/>`);
    add(-half + 0.03, half - 0.03, W - 0.03, 0, 3, ['#111827', '#0b1220', '#030712']); // wheels / chassis
    const f = sign; // front is +axis when sign > 0
    if (kind === 'car') {
      add(-half, half, W, 3, 9, body);
      add(-0.13 * f - 0.09, -0.13 * f + 0.09, W - 0.04, 9, 14, [body[0], glass[0], glass[1]]);
    } else if (kind === 'bus') {
      add(-half, half, W, 3, 16, body);
      add(-half + 0.04, half - 0.04, W + 0.006, 8, 13, [body[0], glass[0], glass[1]]);
    } else { // truck: cab at the front, cargo box behind
      const cabLo = f > 0 ? half - 0.24 : -half;
      const cabHi = f > 0 ? half : -half + 0.24;
      const cargoLo = f > 0 ? -half : -half + 0.26;
      const cargoHi = f > 0 ? half - 0.26 : half;
      add(cargoLo, cargoHi, W, 3, 17, [dark ? '#cbd5e1' : '#f1f5f9', dark ? '#94a3b8' : '#cbd5e1', dark ? '#64748b' : '#94a3b8']);
      add(cabLo, cabHi, W, 3, 12, body);
      add(f > 0 ? half - 0.1 : -half + 0.04, f > 0 ? half - 0.04 : -half + 0.1, W + 0.006, 8, 11, [body[0], glass[0], glass[1]]);
    }
    // lights on the visible end face (x1 face for axis x, y1 face for axis y)
    const visibleIsFront = sign > 0;
    const lc = visibleIsFront ? (dark ? '#fde047' : '#facc15') : '#ef4444';
    const endLo = half - 0.0, w2 = W / 2 - 0.05;
    const lamp = off => {
      const [a, b] = axis === 'x' ? [endLo, off] : [off, endLo];
      const [px, py] = PV([a, b], 6);
      return `<rect x="${(px - 1.3).toFixed(1)}" y="${(py - 1.3).toFixed(1)}" width="2.6" height="2.6" fill="${lc}"/>`;
    };
    parts.push(lamp(-w2), lamp(w2));
    return `<g transform="scale(${VS})">${parts.join('')}</g>`;
  };
  const drive = (v, from, to, dur, offset) => {
    const d = `M${P(...from).map(n => n.toFixed(1)).join(' ')} L${P(...to).map(n => n.toFixed(1)).join(' ')}`;
    return `<g>${vehicle(v)}<animateMotion path="${d}" dur="${dur}s" begin="-${offset}s" repeatCount="indefinite"/></g>`;
  };
  const lane = 0.15; // lane centre offset: oncoming vehicles never overlap
  // ---- timing plan: no two vehicles ever share an intersection --------------------------------------------
  const CYCLE = 12, PX = 24; // cross vehicles lap every 12 s, street vehicles every 24 s (two per lane, 12 s apart)
  const lenX = gx1 - g0, lenY = gy1 - g0;
  const vx = lenX / PX, vy = lenY / CYCLE;
  const halfLen = { car: 0.23 * VS, bus: 0.45 * VS, truck: 0.39 * VS }; // half vehicle length along its travel
  const streetsY = [...innerY, frontY];
  const plan = crossX === null
    ? { carShift: 0, streetCross: streetsY.map(() => 0), margin: Infinity }
    : planTraffic({
      uPlus: streetsY.map(y => (y - g0) / lenY),
      cycle: CYCLE,
      crossTimeHalf: (ROAD + halfLen.bus) / vy,
      streetTimeHalf: (ROAD + halfLen.truck) / vx,
    });
  // begin offset so a vehicle reaches route fraction `u` at phase `t` of its period `period`
  const shiftFor = (u, t, period) => mod(u * period - t, period);
  // street vehicles: `lap` (0 or 1) puts a second vehicle 12 s behind the first in the same lane
  const streetCar = (si, dir, kind, color, lap = 0) => {
    const y = streetsY[si] + dir * -lane; // +x lane sits at +lane, -x lane at -lane
    const u0 = crossX === null ? 0 : dir > 0 ? (crossX - g0) / lenX : (gx1 - crossX) / lenX;
    const off = shiftFor(u0, plan.streetCross[si] + lap * CYCLE, PX);
    return dir > 0
      ? drive({ axis: 'x', sign: 1, kind, color }, [g0, y], [gx1, y], PX, off)
      : drive({ axis: 'x', sign: -1, kind, color }, [gx1, y], [g0, y], PX, off);
  };
  const innerCars = i => [
    streetCar(i, 1, 'car', '#fbbf24'), streetCar(i, -1, 'car', '#f87171'),
    streetCar(i, 1, 'car', '#38bdf8', 1),
  ].join('');
  const crossCars = () => crossX === null ? '' : [
    drive({ axis: 'y', sign: 1, kind: 'bus', color: '#34d399' }, [crossX + lane, g0], [crossX + lane, gy1], CYCLE, 0),
    drive({ axis: 'y', sign: -1, kind: 'car', color: '#a78bfa' }, [crossX - lane, gy1], [crossX - lane, g0], CYCLE, plan.carShift),
  ].join('');
  // The cross street runs front-to-back through every building row, so it is painted in slices: slice r is
  // clipped to row r's band and drawn after that row's left-hand buildings but before the right-hand column,
  // which is nearer the viewer and therefore must cover the traffic.
  const clipDefs = [];
  const crossSlice = r => {
    const lo = r === 0 ? g0 - 1 : innerY[r - 1];
    const hi = r === rows - 1 ? gy1 + 1 : innerY[r];
    const id = `cross${r}`;
    clipDefs.push(`<clipPath id="${id}"><polygon points="${pts([P(crossX - 1, lo), P(crossX + 1, lo), P(crossX + 1, hi), P(crossX - 1, hi)])}"/></clipPath>`);
    return `<g clip-path="url(#${id})">${crossCars()}</g>`;
  };
  const fi = streetsY.length - 1;
  const frontCars = [
    streetCar(fi, 1, 'truck', '#38bdf8'), streetCar(fi, -1, 'car', '#fb923c'),
    streetCar(fi, 1, 'car', '#e879f9', 1), streetCar(fi, -1, 'car', '#facc15', 1),
  ].join('');

  /* ------------------------------------------------------------ buildings */
  const rand = rng(7);
  const makeBuilding = (l, bi) => {
    const x0 = l.gx * K + pad, y0 = l.gy * K + pad, x1 = x0 + s, y1 = y0 + s;
    const h = heightOf(l.pct);
    const base = l.color;
    const topC = dark ? mix(base, 0.25) : mix(base, 0.35);
    const leftC = dark ? shade(base, 0.72) : shade(base, 0.9);
    const rightC = dark ? shade(base, 0.5) : shade(base, 0.72);
    const up = ([px, py]) => [px, py - h];
    const A = P(x0, y0), B = P(x1, y0), C = P(x1, y1), D = P(x0, y1);
    const ox = C[0], oy = C[1];
    const rel = p => [p[0] - ox, p[1] - oy];
    const [A2, B2, C2, D2] = [A, B, C, D].map(rel);
    const top = [A2, B2, C2, D2].map(up);
    const wins = [];
    const wrows = Math.max(1, Math.floor(h / 22));
    const lit = dark ? '#fde68a' : '#ffffff';
    const faceWindows = (p0, p1, tint) => {
      for (let r = 0; r < wrows; r++) for (let k = 0; k < 3; k++) {
        const fa = 0.14 + k * 0.28, fb = fa + 0.16;
        const fy0 = (r + 0.25) / wrows, fy1 = fy0 + 0.5 / wrows;
        const q = (f, fy) => [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f - h * fy];
        const on = rand() > 0.35;
        const blink = on && rand() > 0.8 ? `<animate attributeName="opacity" values="1;0.15;1" dur="${(2 + rand() * 4).toFixed(1)}s" begin="${(rand() * 3).toFixed(1)}s" repeatCount="indefinite"/>` : '';
        wins.push(`<polygon points="${pts([q(fa, fy0), q(fb, fy0), q(fb, fy1), q(fa, fy1)])}" fill="${on ? lit : tint}"${on ? '' : ' opacity="0.55"'}>${blink}</polygon>`);
      }
    };
    faceWindows(D2, C2, dark ? shade(base, 0.5) : shade(base, 0.75));
    faceWindows(C2, B2, dark ? shade(base, 0.35) : shade(base, 0.6));
    const mid = [(top[0][0] + top[2][0]) / 2, (top[0][1] + top[2][1]) / 2];
    const beacon = bi === 0
      ? `<line x1="${mid[0]}" y1="${mid[1]}" x2="${mid[0]}" y2="${mid[1] - 22}" stroke="${leftC}" stroke-width="2"/>
         <circle cx="${mid[0]}" cy="${mid[1] - 24}" r="3" fill="#ef4444"><animate attributeName="opacity" values="1;0.2;1" dur="1.4s" repeatCount="indefinite"/></circle>` : '';
    const labelY = top[0][1] - 12;
    const label = `<text x="${mid[0]}" y="${labelY - 16 / k}" text-anchor="middle" font-size="${(11.5 / k).toFixed(1)}" font-weight="700" fill="${c.title}">${esc(l.short)}</text>
      <text x="${mid[0]}" y="${labelY - 3 / k}" text-anchor="middle" font-size="${(10 / k).toFixed(1)}" fill="${base}" font-weight="600">${esc(formatPct(l.pct))}%</text>`;
    const begin = (bi * 0.18).toFixed(2);
    return `<g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)})">
      <polygon points="${pts([A2, B2, C2, D2].map(([px, py]) => [px + 10, py + 5]))}" fill="#000" opacity="${dark ? 0.35 : 0.12}"/>
      <g>
        <animateTransform attributeName="transform" type="scale" from="1 0.001" to="1 1" dur="0.7s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines="0.2 0.8 0.2 1" keyTimes="0;1"/>
        <polygon points="${pts([D2, C2, up(C2), up(D2)])}" fill="${leftC}"/>
        <polygon points="${pts([C2, B2, up(B2), up(C2)])}" fill="${rightC}"/>
        <polygon points="${pts(top)}" fill="${topC}"/>
        ${wins.join('')}
        ${beacon}
      </g>
      <g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.3s" begin="${(bi * 0.18 + 0.7).toFixed(2)}s" fill="freeze"/>${label}</g>
    </g>`;
  };
  // Painter order, back to front: each row's buildings, then the traffic that is nearer than that row but
  // farther than the next one (inner street i sits between row i and row i+1), front street last.
  const built = cells.map((l, i) => ({ gx: l.gx, gy: l.gy, svg: makeBuilding(l, i) }));
  const layers = [];
  for (let r = 0; r < rows; r++) {
    const row = built.filter(b => b.gy === r);
    if (crossX === null) {
      layers.push(...row.map(b => b.svg));
    } else {
      layers.push(...row.filter(b => b.gx < cols - 1).map(b => b.svg), crossSlice(r), ...row.filter(b => b.gx === cols - 1).map(b => b.svg));
    }
    if (r < rows - 1) layers.push(innerCars(r));
  }
  layers.push(frontCars);

  const allX = ground.map(p => p[0]), allY = ground.map(p => p[1]);
  const minX = Math.min(...allX), maxX = Math.max(...allX);
  const minY = Math.min(...allY) - maxH - 62, maxY = Math.max(...allY) + 10;
  const legendW = LEGEND_W;
  const W = 900, H = Math.round(8 + (maxY - minY) * k + 34);

  const legend = langs.map((l, i) => {
    const y = 52 + i * 34;
    return `<g transform="translate(0 ${y})">
      <circle cx="6" cy="-4" r="5" fill="${l.color}"/>
      <text x="20" y="0" font-size="12" font-weight="600" fill="${c.title}">${esc(l.name)}</text>
      <text x="${legendW - 20}" y="0" text-anchor="end" font-size="12" fill="${c.text}">${esc(formatPct(l.pct))}%</text>
      <rect x="20" y="7" width="${legendW - 20}" height="4" rx="2" fill="${c.border}"/>
      <rect x="20" y="7" width="${Math.max(3, ((legendW - 20) * l.pct) / maxPct).toFixed(1)}" height="4" rx="2" fill="${l.color}"/>
    </g>`;
  }).join('');

  const names = langs.slice(0, 3).map(l => l.name).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${H}" viewBox="0 0 900 ${H}" data-traffic-margin="${Number.isFinite(plan.margin) ? plan.margin.toFixed(2) : 'n/a'}" ${FONT} role="img" aria-label="Tech city: each building is a programming language and its height shows the share of my code. Top languages: ${esc(names)}.">
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>
  <text x="24" y="30" font-size="15" font-weight="700" fill="${c.title}">Tech city</text>
  <text x="24" y="46" font-size="11" fill="${c.text}">Each building is a language · height = share of my code</text>
  <defs>${clipDefs.join('')}</defs>
  <g transform="translate(20 8) scale(${k.toFixed(4)}) translate(${(-minX).toFixed(1)} ${(-minY).toFixed(1)})">
    <polygon points="${pts(ground)}" fill="${dark ? '#111a2e' : '#e2e8f0'}" stroke="${c.border}"/>
    ${road}
    ${layers.join('\n')}
  </g>
  <g transform="translate(${W - legendW - 24} 56)">
    <text x="0" y="0" font-size="11" font-weight="700" fill="${c.text}" letter-spacing="1">DISTRICTS</text>
    ${legend}
  </g>
</svg>
`;
}
