// The "Open my portfolio" card: an animated link card whose mini browser tab shows a miniature of the portfolio's hero
// (cream page, nav pill, blue tag, name, tilted polaroid with the profile photo, sticky note), plus brand-coloured badges.
// The Kalam font (SIL OFL) and the small photo are embedded, so the card renders identically everywhere.
import { readFileSync } from 'node:fs';
import { THEMES, esc } from './svg.mjs';
import { LINKEDIN, LEETCODE, BRAND } from './icons.mjs';

const kalam = readFileSync(new URL('../art/Kalam-700-latin.woff2', import.meta.url)).toString('base64');
const photo = readFileSync(new URL('../art/profile-small.jpg', import.meta.url)).toString('base64');
const FONT = "Kalam, 'Segoe Print', 'Comic Sans MS', cursive";
const INK = '#2d2d2d', PAPER = '#fdfbf7', BLUE = '#2d5da1', NOTE = '#fff9c4', TAPE = '#e6e1d6', CORAL = '#ff7b7b';

/** Miniature of the portfolio hero, drawn in a 300 x 106 page. */
function miniPage(name) {
  const sway = (vals, dur, extra = '') => `<animateTransform attributeName="transform" type="rotate" values="${vals}" calcMode="spline" keyTimes="0;0.5;1" keySplines="0.4 0 0.6 1;0.4 0 0.6 1" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  return `
    <rect width="300" height="106" fill="${PAPER}"/>
    <!-- nav pill -->
    <g><rect x="82" y="7" width="136" height="12" rx="3" fill="${INK}"/><rect x="80.5" y="5.5" width="136" height="12" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.1"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${86 + i * 21}" y="10.5" width="${[11, 10, 17, 11, 13, 12][i]}" height="3" rx="1.5" fill="${INK}" opacity="0.65"/>`).join('')}</g>
    <!-- tag, name, role -->
    <g transform="rotate(-2 30 30)"><rect x="14" y="25" width="34" height="9" fill="${BLUE}"/><text x="31" y="31.6" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="5.6" fill="#fff">Hello, I'm</text></g>
    <clipPath id="nameClip"><rect x="12" y="34" width="0" height="22"><animate attributeName="width" values="0;176;176;0" keyTimes="0;0.28;0.9;1" dur="7s" repeatCount="indefinite"/></rect></clipPath>
    <text x="14" y="52" font-family="${FONT}" font-weight="700" font-size="16" fill="${INK}" clip-path="url(#nameClip)">${esc(name)}</text>
    <g transform="skewX(-9)"><rect x="23" y="57" width="128" height="4.5" rx="2" fill="${BLUE}" opacity="0.9"/><rect x="24.2" y="64.5" width="62" height="4.5" rx="2" fill="${BLUE}" opacity="0.9"/></g>
    <!-- body lines -->
    <rect x="14" y="75" width="150" height="3.4" rx="1.7" fill="${INK}" opacity="0.28"><animate attributeName="width" values="40;150;150;40" keyTimes="0;0.3;0.9;1" dur="7s" repeatCount="indefinite"/></rect>
    <rect x="14" y="81.5" width="138" height="3.4" rx="1.7" fill="${INK}" opacity="0.28"><animate attributeName="width" values="30;138;138;30" keyTimes="0;0.36;0.9;1" dur="7s" repeatCount="indefinite"/></rect>
    <rect x="14" y="88" width="96" height="3.4" rx="1.7" fill="${INK}" opacity="0.28"><animate attributeName="width" values="20;96;96;20" keyTimes="0;0.42;0.9;1" dur="7s" repeatCount="indefinite"/></rect>
    <!-- link circles + button -->
    ${[22, 37].map(cx => `<circle cx="${cx + 1.3}" cy="100.3" r="4.8" fill="${INK}"/><circle cx="${cx}" cy="99" r="4.8" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>`).join('')}
    <path transform="translate(18.6 95.6) scale(0.285)" d="${LINKEDIN}" fill="${BRAND.linkedin}"/><path transform="translate(33.6 95.6) scale(0.285)" d="${LEETCODE}" fill="${BRAND.leetcode}"/>
    <g><rect x="54.5" y="94.5" width="46" height="10" rx="3" fill="${INK}"/><g><rect x="53" y="93" width="46" height="10" rx="3" fill="${BLUE}" stroke="${INK}" stroke-width="1"/><rect x="58" y="97" width="26" height="2.6" rx="1.3" fill="#fff"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;1.2 1.2;0 0;0 0" keyTimes="0;0.05;0.12;1" dur="3.4s" repeatCount="indefinite"/></g></g>
    <!-- doodles -->
    ${[[262, 14, 1.6], [270, 12, 1.9], [278, 16, 2.2]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${CORAL}"><animate attributeName="opacity" values="1;0.2;1" dur="2.4s" begin="${i * 0.4}s" repeatCount="indefinite"/></circle>`).join('')}
    <!-- polaroid -->
    <g transform="translate(236 66) rotate(-5)"><g>${sway('-1.4;1.4;-1.4', 6)}
      <rect x="-30" y="-36" width="66" height="76" rx="1.5" fill="${INK}"/>
      <rect x="-35" y="-41" width="66" height="76" rx="1.5" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
      <rect x="-29" y="-35" width="54" height="54" fill="#cfd4dc"/><image href="data:image/jpeg;base64,${photo}" x="-29" y="-35" width="54" height="54" preserveAspectRatio="xMidYMid slice"/>
      <rect x="-29" y="-35" width="54" height="54" fill="none" stroke="${INK}" stroke-width="1"/>
      <rect x="-16" y="-47" width="28" height="11" fill="${TAPE}" opacity="0.95" stroke="#cdc7b9" stroke-width="0.6" transform="rotate(-1.5)"/>
    </g></g>
    <!-- sticky note -->
    <g transform="translate(262 36) rotate(7)"><g>${sway('-2;2;-2', 4.4)}
      <rect x="-29" y="-10" width="60" height="25" fill="${INK}"/>
      <rect x="-32" y="-13" width="60" height="25" fill="${NOTE}" stroke="${INK}" stroke-width="1.5"/>
      <text x="-2" y="-2" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="6" fill="${INK}">AI &amp; Web</text>
      <text x="-2" y="7" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="6" fill="${INK}">Platform Architect</text>
      <rect x="-14" y="-19" width="24" height="9" fill="${TAPE}" opacity="0.95" stroke="#cdc7b9" stroke-width="0.6" transform="rotate(-2)"/>
    </g></g>`;
}

export function ctaSvg({ url, name, headline, sub, button }, theme = 'dark') {
  const c = THEMES[theme];
  const dark = theme === 'dark';
  const W = 900, H = 170;
  const host = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const ink = dark ? '#e6edf3' : '#1f2328';
  const mute = dark ? '#9da7b3' : '#59636e';
  const chrome = dark ? '#1f2937' : '#e2e8f0';
  const bx = 648, bw = 222;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI',Roboto,Arial,sans-serif" role="img" aria-label="${esc(headline)} - ${esc(host)}">
  <defs>
    <style>@font-face{font-family:'Kalam';font-weight:700;src:url(data:font/woff2;base64,${kalam}) format('woff2')}</style>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38bdf8"/><stop offset="0.5" stop-color="#a78bfa"/><stop offset="1" stop-color="#34d399"/></linearGradient>
    <linearGradient id="btn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#6366f1"/></linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="btnClip"><rect x="${bx}" y="60" width="${bw}" height="50" rx="25"/></clipPath>
    <clipPath id="card"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14"/></clipPath>
    <clipPath id="win"><rect x="0" y="0" width="300" height="134" rx="10"/></clipPath>
  </defs>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${c.bg}"/>
  <g clip-path="url(#card)"><circle cx="120" cy="30" r="140" fill="#38bdf8" opacity="${dark ? 0.07 : 0.1}"/><circle cx="780" cy="160" r="160" fill="#a78bfa" opacity="${dark ? 0.08 : 0.1}"/></g>
  <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="14" fill="none" stroke="url(#g)" stroke-width="2" stroke-dasharray="620 36">
    <animate attributeName="stroke-dashoffset" values="0;-656" dur="5s" repeatCount="indefinite"/>
  </rect>

  <!-- mini browser tab -->
  <g transform="translate(32 18)">
    <g clip-path="url(#win)">
      <rect width="300" height="134" fill="${chrome}"/>
      <circle cx="16" cy="14" r="3.5" fill="#f87171"/><circle cx="28" cy="14" r="3.5" fill="#fbbf24"/><circle cx="40" cy="14" r="3.5" fill="#34d399"/>
      <rect x="56" y="6" width="226" height="16" rx="8" fill="${dark ? '#0b1220' : '#fff'}"/>
      <text x="68" y="17" font-size="9" fill="${mute}">${esc(host)}</text>
      <g transform="translate(0 28)">${miniPage(name)}</g>
    </g>
    <rect x="0.5" y="0.5" width="299" height="133" rx="10" fill="none" stroke="${c.border}"/>
  </g>

  <text x="362" y="70" font-size="24" font-weight="800" fill="${ink}">${esc(headline)}</text>
  <text x="362" y="96" font-size="13.5" fill="${mute}">${esc(sub)}</text>
  <text x="362" y="122" font-size="12" font-weight="600" fill="#38bdf8" letter-spacing="0.4">${esc(host)}</text>

  <g>
    <rect x="${bx - 4}" y="56" width="${bw + 8}" height="58" rx="29" fill="#38bdf8" opacity="0.3"><animate attributeName="opacity" values="0.12;0.42;0.12" dur="2.2s" repeatCount="indefinite"/></rect>
    <rect x="${bx}" y="60" width="${bw}" height="50" rx="25" fill="url(#btn)"/>
    <g clip-path="url(#btnClip)"><rect x="-120" y="50" width="90" height="70" fill="url(#shine)" transform="skewX(-20)"><animate attributeName="x" values="560;980" dur="2.8s" repeatCount="indefinite"/></rect></g>
    <text x="${bx + 22}" y="91" font-size="17" font-weight="700" fill="#fff">${esc(button)}</text>
    <g stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <animateTransform attributeName="transform" type="translate" values="${bx + bw - 36} 85;${bx + bw - 28} 85;${bx + bw - 36} 85" dur="1.4s" repeatCount="indefinite"/>
      <path d="M0 0 H16 M10 -6 L16 0 L10 6"/>
    </g>
  </g>
</svg>
`;
}

/** Dark pill with the brand-coloured mark and a white label (same look as the old badges, real brand colours). */
export function badgeSvg(label, path, color) {
  const w = Math.round(46 + label.length * 9.2), h = 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
  <rect width="${w}" height="${h}" rx="3" fill="#0F172A"/>
  <path transform="translate(12 8) scale(0.667)" d="${path}" fill="${color}"/>
  <text x="36" y="21" font-family="Verdana,'DejaVu Sans',sans-serif" font-size="11" font-weight="700" letter-spacing="1.1" fill="#fff">${esc(label.toUpperCase())}</text>
</svg>
`;
}
