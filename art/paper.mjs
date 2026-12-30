// The paper of the whole product: sheets with grain, a lit edge and a soft shadow.
export const C = {
  red: '#c4241d', dark: '#8f1712', cream: '#fff3da', sand: '#f3d9a4', gold: '#f0ae33', orange: '#e2752a', rust: '#b5451f',
  brown: '#8a4f2a', deep: '#5a2c17', black: '#241613', green: '#2c8159', forest: '#1a5b45', leaf: '#7da13c', mint: '#9cc7b4',
  teal: '#2f7d72', sky: '#a9d3d6', blue: '#24557c', pink: '#e88b8b', grey: '#cfc8bd', steel: '#8fa3a6', white: '#fffaf0',
  skin1: '#a9663e', skin2: '#b8734a', skin3: '#8f5230', skin4: '#c98a5e',
};
export const defs = (grain = 1) => `<defs>
<filter id="p" x="-5%" y="-5%" width="110%" height="115%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency=".7 .75" numOctaves="3" seed="4" result="n"/>
 <feDiffuseLighting in="n" surfaceScale="${0.8 * grain}" lighting-color="#fff" result="l"><feDistantLight azimuth="225" elevation="60"/></feDiffuseLighting>
 <feComposite in="l" in2="SourceGraphic" operator="in" result="lc"/>
 <feBlend in="SourceGraphic" in2="lc" mode="multiply" result="t"/>
 <feComponentTransfer in="t" result="t2"><feFuncR type="linear" slope="1.15"/><feFuncG type="linear" slope="1.15"/><feFuncB type="linear" slope="1.15"/></feComponentTransfer>
 <feOffset in="SourceAlpha" dx="-1.3" dy="-1.6" result="o"/><feComposite in="SourceAlpha" in2="o" operator="out" result="edge"/><feFlood flood-color="#3b1a08" flood-opacity=".3"/><feComposite in2="edge" operator="in" result="ed"/>
 <feOffset in="SourceAlpha" dx="1.2" dy="1.5" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="out" result="edge2"/><feFlood flood-color="#fff" flood-opacity=".55"/><feComposite in2="edge2" operator="in" result="hi"/>
 <feMerge><feMergeNode in="t2"/><feMergeNode in="ed"/><feMergeNode in="hi"/></feMerge>
</filter>
<filter id="d1" x="-20%" y="-20%" width="150%" height="160%"><feDropShadow dx="4" dy="6" stdDeviation="3.5" flood-color="#3a1705" flood-opacity=".42"/></filter>
<filter id="d2" x="-20%" y="-30%" width="150%" height="180%"><feDropShadow dx="5" dy="-3" stdDeviation="3" flood-color="#3a1705" flood-opacity=".2"/><feDropShadow dx="9" dy="-10" stdDeviation="13" flood-color="#3a1705" flood-opacity=".38"/></filter>
<radialGradient id="glow"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
</defs>`;
/** One cut sheet of paper: everything in it casts one shadow. */
export const L = (shapes, shadow = 'd1') => `<g filter="url(#${shadow})"><g filter="url(#p)">${shapes}</g></g>`;
export const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
export const O = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const E = (x, y, rx, ry, fill, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${turn} ${x} ${y})"/>`;
export const R = (x, y, w, h, r, fill, turn = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" transform="rotate(${turn} ${x + w / 2} ${y + h / 2})"/>`;
/** A strip of paper that follows a line. */
export const S = (d, width, colour, more = '') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const at = (x, y, k, inner, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${inner}</g>`;
export const petals = (x, y, n, far, rx, ry, colour, from = 0) =>
  Array.from({ length: n }, (_, i) => { const a = from + (i * 360) / n, t = (a * Math.PI) / 180; return E(x + far * Math.cos(t), y + far * Math.sin(t), rx, ry, colour, a); }).join('');
