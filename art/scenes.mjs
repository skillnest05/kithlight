import boxes from '../src/components/site/sheets.json' with { type: 'json' };
import { C, E, L, O, P, R, S, at, petals } from './paper.mjs';
const leaf = (x, y, a, l, w, c) => at(x, y, 1, P(`M0 0C${l * 0.3} ${-w} ${l * 0.75} ${-w * 0.9} ${l} 0C${l * 0.75} ${w * 0.9} ${l * 0.3} ${w} 0 0Z`, c) + S(`M4 0L${l * 0.93} 0`, 2, '#0003'), a);
const cloud = (x, y, k, c) => at(x, y, k, P('M0 60C-34 60 -40 18 -4 18C2 -18 58 -22 70 8C96 -10 132 8 124 34C152 36 150 60 124 60Z', c));
const wing = L(P('M60 40C70 -10 110 -34 150 -40C140 -6 120 26 96 44Z', '#322833'));
const body = L(P('M0 40C30 10 70 10 100 34C130 30 160 40 176 56C140 60 90 66 60 60C40 60 20 52 0 40Z', '#1f1a22') + P('M176 56C196 52 214 62 220 76C200 74 186 70 172 64Z', C.gold) + P('M168 46C182 34 204 38 208 52C194 50 182 52 172 54Z', C.red) + P('M0 40L-50 28L-46 44L-56 54L4 50Z', C.cream) + O(166, 52, 3.4, '#fff'));
const bird = (x, y, k) => at(x, y, k, body + wing);
const trunk = (h) => L(P(`M-9 0C6 ${-h * 0.5} -6 ${-h * 0.8} 12 ${-h}L22 ${-h}C8 ${-h * 0.7} 24 ${-h * 0.4} 13 0Z`, C.brown));
const fronds = (turns, c1, c2) => L(turns.map((a) => at(0, 0, 1, P('M0 0C40 -34 96 -30 138 14C100 4 60 6 0 0Z', a % 4 ? c1 : c2), a)).join(''));
/** The leaves of a palm in three sheets, so that each can move in the wind by itself. */
const FRONDS = { top: [-108, -72], left: [-168, -140, 160], right: [-38, -8, 22] };
const palm = (x, y, h, c1, c2) => at(x, y, 1, trunk(h) + at(16, -h, 1, Object.values(FRONDS).map((turns) => fronds(turns, c1, c2)).join('')));
/** The wavy top of a sheet of land, w wide. */
const ridge = (w, h, y, a, f, ph, c) => {
  let d = `M-40 ${h + 40}L-40 ${y}`;
  for (let x = -40; x <= w + 50; x += 14) d += `L${x} ${(y - a * Math.sin(x / f + ph) - a * 0.45 * Math.sin((x / f) * 2.3 + ph * 2)).toFixed(1)}`;
  return P(`${d}L${w + 50} ${h + 40}Z`, c);
};
const garden = (w, h, y, c) => {
  let s = ridge(w, h, y, 26, 260, 1.1, c[0]);
  for (let k = 0; k < 7; k++) for (let i = 0; i < w / 24 + 2; i++) {
    const x = i * 24 + (k % 2) * 12, t = y - 26 * Math.sin(x / 260 + 1.1) - 11.7 * Math.sin((x / 260) * 2.3 + 2.2) + 16 + k * 21;
    s += `<ellipse cx="${x}" cy="${t.toFixed(1)}" rx="${10 + k}" ry="${(6 + k * 0.7).toFixed(1)}" fill="${c[1 + (k % 2)]}"/>`;
  }
  return L(s, 'd2');
};
const roofEdge = (seed) => { let r = seed; return () => (r = (r * 16807) % 2147483647) / 2147483647; };
/** The house on stilts. Its floor is at y 602, its left post at x 1052. */
const house = (light = '#ffd98a', dim = 1) => {
  const rnd = roofEdge(11), roof = ['#b9812f', '#c98f38', '#d79f47', '#c08836', '#cf9a42'];
  let s = L([1052, 1150, 1290, 1394].map((x) => P(`M${x} 610h16v170h-16z`, '#7a4423')).join('')) + L(P('M1030 602h402v24h-402z', '#a8622f'));
  let w = '';
  for (let i = 0; i < 17; i++) for (let j = 0; j < 9; j++) w += P(`M${1062 + i * 20} ${428 + j * 20}h18v18h-18z`, (i + j) % 2 ? '#e3ab5c' : '#d29546');
  s += L(P('M1056 422h352v182h-352z', '#b97a35') + w) + L(P('M1112 604V486C1112 462 1180 462 1180 486V604Z', C.deep)) + L(P('M1262 470h92v76h-92z', C.deep) + P('M1270 478h35v60h-35zM1311 478h35v60h-35z', light));
  for (let k = 4; k >= 0; k--) { let d = `M${1010 + k * 20} ${318 + k * 27}L${1462 - k * 20} ${318 + k * 27}L1478 ${352 + k * 27}`; for (let x = 1478; x > 986; x -= 13) d += `L${x} ${(352 + k * 27 + rnd() * 13).toFixed(1)}`; s += L(P(`${d}Z`, roof[k])); }
  s += L(P('M1030 300h420v26h-420z', '#8a5a20')) + L([0, 1, 2].map((i) => P(`M${1086 - i * 8} ${640 + i * 44}h${120 + i * 16}v18h-${120 + i * 16}z`, '#b56c35')).join(''));
  return dim === 1 ? s : `<g style="filter:brightness(${dim})">${s}</g>`;
};
const flame = L(P('M0 -136C20 -108 12 -86 0 -86C-12 -86 -18 -106 0 -136Z', '#ff8a1f') + P('M0 -116C8 -102 6 -88 0 -88C-6 -88 -8 -100 0 -116Z', '#fff0b0'));
const lampFoot = L(P('M-30 0h60l-10 -14h-40zM-6 -12V-72h12v60zM-32 -86C-28 -64 28 -64 32 -86Z', '#e0a02a'));
const lamp = (x, y, k = 1) => at(x, y, k, `<circle cx="0" cy="-108" r="160" fill="url(#glow)"/>` + lampFoot + flame);
/** The child and the grandmother, seated at y 772. */
/** The heads turn a little by themselves, as with paper puppets. */
const elder = () => {
  const { red } = C;
  let s = L(O(925, 442, 24, '#dcd6cc'));
  s += L(P('M880 500L904 500L908 530L874 530Z', C.skin1) + `<ellipse cx="889" cy="462" rx="46" ry="50" fill="${C.skin2}"/>`) + L(P('M846 452C840 402 880 396 902 400C942 408 948 460 926 494C930 460 916 434 886 430C868 428 852 436 846 452Z', '#e9e4da'));
  s += S('M858 466q8 -8 16 0M888 468q8 -8 16 0', 3.6, '#3b1a10') + S('M866 486q13 13 27 2', 3.6, '#7a2016') + `<g fill="none" stroke="#c98a1b" stroke-width="3"><circle cx="866" cy="466" r="13.5"/><circle cx="896" cy="468" r="13.5"/></g>` + O(880, 444, 4.5, red);
  return s;
};
const child = () => {
  const { black } = C;
  let s = L(P('M722 552L752 552L754 574L720 574Z', '#9c5c38') + `<ellipse cx="738" cy="520" rx="42" ry="44" fill="${C.skin1}"/>`);
  s += L(P('M694 520C686 470 716 458 742 460C780 462 790 498 780 530C772 512 762 496 756 492C738 502 712 500 704 498C700 506 698 512 694 520Z', black)) + O(728, 522, 4.6, black) + O(758, 522, 4.6, black) + S('M732 538q11 11 22 0', 3.6, '#7a2016');
  return s;
};
const pair = (heads = true) => {
  const { red, gold } = C;
  let s = L(P('M800 770C790 690 812 640 880 632C968 622 1010 676 1012 770Z', '#f6ead0') + P('M799 752L1013 752L1012 774L800 774Z', red) + Array.from({ length: 10 }, (_, i) => P(`M${812 + i * 20} 763l6 -7l6 7l-6 7z`, '#f6ead0')).join(''));
  s += L(P('M836 650C826 566 846 522 892 520C942 520 962 566 956 654C920 676 870 676 836 650Z', '#f6ead0')) + L(P('M862 524L888 520L954 636L946 660L930 664Z', red) + P('M873 529L881 527L944 650L938 656Z', gold));
  s += L(P('M694 772L704 660L770 660L778 772L748 772L738 700L724 772Z', C.blue) + P('M690 676C684 600 700 566 738 566C778 566 792 606 784 676Z', gold));
  s += L(P('M776 596C800 604 812 616 836 622L832 640C806 638 786 630 768 616Z', C.skin1)) + L(`<g transform="rotate(-7 850 640)">${R(806, 596, 96, 72, 9, C.deep) + R(813, 603, 82, 58, 4, '#ffe7ae') + O(854, 626, 11, C.skin1) + P('M832 661C834 640 874 640 876 661Z', C.teal)}</g>`);
  if (heads) s += elder() + child();
  return s + L(P('M948 590C966 620 950 652 902 660L900 642C926 636 934 616 928 596Z', '#f6ead0') + `<ellipse cx="899" cy="650" rx="13" ry="11" fill="${C.skin2}"/>`);
};
const grass = (w, y, c1 = '#14523f', c2 = '#1f6b4d') => { const rnd = roofEdge(29); let s = ''; for (let i = 0; i < w / 50 + 1; i++) { const x = 10 + i * 50 + rnd() * 20, t = y + rnd() * 20; for (const a of [-120, -95, -70, -48]) s += leaf(x, t, a + rnd() * 14, 66 + rnd() * 52, 12, a % 2 ? c1 : c2); } return L(s); };
const flowers = (list) => L(list.map(([x, y, c]) => petals(x, y, 6, 15, 13, 8.5, c) + O(x, y, 7, '#8a2a12')).join(''));
const suns = (x, y, k) => [[250, '#ffd07a'], [190, '#ffbf5c'], [126, '#fb9a3c']].map(([r, c]) => L(O(x, y, r * k, c))).join('');
const G = ['#7da13c', '#6c9833', '#5f8a2c'];

const star = P('M0 -26L7 -7L26 0L7 7L0 26L-7 7L-26 0L-7 -7Z', C.cream);
const moon = L(P('M1052 70C990 82 960 140 980 192C1000 242 1060 256 1104 226C1046 222 1010 184 1018 136C1022 108 1034 86 1052 70Z', '#ffe2a0'));
/** The same landscape at four times of the day, for the day clock. */
const times = {
  morning: { sky: '#ffdf9e', far: '#9cc7b4', mid: '#5fa28c', near: '#2f7d6b', tea: G, cloud: '#fff6e2', ground: '#d9812f', orb: suns(1010, 230, 0.8) },
  day: { sky: '#a9d8de', far: '#a5cfb8', mid: '#69aa8c', near: '#34866d', tea: ['#8bb043', '#78a438', '#699831'], cloud: '#ffffff', ground: '#e0913c', orb: L(O(1130, 130, 92, '#ffd35e')) + L(O(1130, 130, 66, '#ffdf86')) },
  evening: { sky: '#f29a5b', far: '#8a7f9e', mid: '#5d6a8c', near: '#35556f', tea: ['#5e7d3c', '#527236', '#476530'], cloud: '#ffd3a6', ground: '#a9542a', orb: suns(900, 400, 0.72) },
  night: { sky: '#1f3560', far: '#3a5479', mid: '#2c4668', near: '#213a57', tea: ['#2f5044', '#29483e', '#244138'], cloud: '#4a638b', ground: '#4a3340', orb: moon + L([[200, 90], [420, 160], [640, 70], [820, 150], [1240, 110], [90, 210], [540, 230]].map(([x, y], i) => at(x, y, i % 2 ? 0.45 : 0.7, star)).join('')) },
};
const land = (t, w = 1440, h = 900) => L(R(-40, -40, w + 80, h + 80, 0, t.sky)) + t.orb + L(ridge(w, h, 430, 62, 150, 0.4, t.far), 'd2') + L(ridge(w, h, 500, 48, 190, 2.1, t.mid), 'd2') + L(ridge(w, h, 580, 34, 210, 4.2, t.near), 'd2') + garden(w, h, 640, t.tea) + L(ridge(w, h, 800, 14, 230, 3, t.ground), 'd2');

const HILL = '#5fa28c', GROUND = '#d9812f', DARK = '#1f6b4d';
const hills = L(ridge(1600, 900, 430, 62, 150, 0.4, C.mint), 'd2') + L(ridge(1600, 900, 500, 48, 190, 2.1, HILL), 'd2');
const near = L(ridge(1600, 900, 580, 34, 210, 4.2, C.teal), 'd2') + garden(1600, 900, 640, G);
const ground = L(ridge(1600, 900, 748, 14, 230, 3, GROUND), 'd2');
const FLOWERS = { red: C.red, gold: C.gold, cream: C.cream };
/** The first scene in one piece, for the picture that is shown with a shared link. */
export const whole = L(R(-40, -40, 1680, 980, 0, '#ffdf9e')) + suns(1010, 210, 1) + L(cloud(700, 120, 1.05, '#fff6e2')) + L(cloud(1180, 86, 1.25, '#fff6e2')) + L(cloud(470, 40, 0.7, '#fff6e2')) + hills + bird(760, 250, 0.62) + bird(610, 310, 0.4) + near + palm(1000, 720, 360, DARK, C.green) + palm(1420, 740, 420, DARK, C.green) + house() + ground + lamp(1062, 776) + pair() + L(ridge(1600, 900, 822, 16, 180, 0.2, C.rust), 'd2') + grass(1600, 880) + flowers([[60, 800, C.gold], [560, 838, C.cream], [1220, 846, C.gold], [1382, 812, C.cream], [646, 866, C.red], [210, 850, C.cream]]);

/** Phones only see the middle of the first scene, so they get only that part of the wide sheets. */
const PHONE = [420, 820];
const sheet = (id, svg, how = {}) => {
  const [x, y, w, h] = boxes[how.box ?? id];
  return { id, x, y, w, h, clear: true, quality: 70, svg, ...how };
};
const wide = (id, svg, how = {}) => {
  const all = sheet(id, svg, how);
  return [all, { ...all, id: `${id}-phone`, x: PHONE[0], w: PHONE[1], scale: 0.9 * (how.scale ?? 1), quality: 60 }];
};
const rays = `<g filter="url(#p)">${Array.from({ length: 28 }, (_, i) => at(0, 0, 1, P(i % 2 ? 'M236 -15L300 0L236 15Z' : 'M236 -20L278 0L236 20Z', i % 2 ? '#ffc866' : '#ffb84d'), (i * 360) / 28)).join('')}</g>`;
/** The sheets of the first page. Each one moves by itself, see src/app/living.css. */
const sheets = [
  sheet('rays', rays, { quality: 50 }),
  sheet('sun', suns(0, 0, 1), { quality: 46 }),
  ...wide('hills', hills, { quality: 60 }),
  ...wide('garden', near, { quality: 56 }),
  ...wide('house', house() + ground + at(1062, 776, 1, lampFoot) + pair(false), { quality: 70 }),
  ...wide('ground', L(ridge(1600, 940, 822, 16, 180, 0.2, C.rust), 'd2'), { quality: 56 }),
  sheet('trunk', trunk(420)),
  ...Object.entries(FRONDS).map(([side, turns]) => sheet(`crown-${side}`, fronds(turns, DARK, C.green), { box: 'crown' })),
  sheet('bird', body),
  sheet('bird-wing', wing, { box: 'bird' }),
  sheet('elder', elder()),
  sheet('child', child()),
  sheet('flame', flame),
  sheet('grass', grass(540, 24)),
  ...Object.entries(FLOWERS).map(([name, colour]) => sheet(`flower-${name}`, petals(0, 0, 6, 15, 13, 8.5, colour).replace(/^/, '<g filter="url(#d1)"><g filter="url(#p)">') + O(0, 0, 7, '#8a2a12') + '</g></g>', { box: 'flower' })),
  sheet('wing', L(P('M0 0C8 -34 34 -46 46 -36C54 -26 40 -4 4 2Z', C.orange) + P('M0 2C24 0 42 12 34 28C24 40 6 24 0 6Z', C.gold) + O(32, -26, 5, C.cream) + O(22, 16, 4, C.red))),
  ...Object.entries(times).map(([part, t]) => sheet(`cloud-${part}`, L(cloud(0, 0, 1, t.cloud)), { box: 'cloud' })),
  sheet('star', L(star)),
  sheet('moon', moon),
  ...wide('night', L(ridge(1700, 900, 470, 62, 150, 0.4, '#3f5f86'), 'd2') + L(ridge(1700, 900, 560, 40, 190, 2.1, '#2f4d70'), 'd2') + palm(1450, 740, 420, '#1c4a45', '#25594f') + palm(1000, 720, 360, '#1c4a45', '#25594f') + house('#ffcf6b', 0.82) + L(ridge(1700, 900, 748, 14, 230, 3, '#8f4a2c'), 'd2') + at(1062, 776, 1, lampFoot) + pair() + L(ridge(1700, 940, 822, 16, 180, 0.2, '#4a2430'), 'd2'), { quality: 60 }),
];
export const scenes = [
  ...sheets,
  { id: 'evening', w: 1200, h: 700, quality: 72, svg: `<g transform="translate(-380 -140) scale(1)">${L(R(300, 0, 1500, 1000, 0, '#26416b'))}${L([[520, 200], [640, 260], [800, 190], [940, 250], [470, 330]].map(([x, y], i) => at(x, y, i % 2 ? 0.45 : 0.7, star)).join(''))}${L(ridge(1700, 900, 470, 62, 150, 0.4, '#3f5f86'), 'd2')}${L(ridge(1700, 900, 560, 40, 190, 2.1, '#2f4d70'), 'd2')}${palm(1450, 740, 420, '#1c4a45', '#25594f')}${house('#ffcf6b')}${L(ridge(1700, 900, 748, 14, 230, 3, '#8f4a2c'), 'd2')}${lamp(1062, 776, 1.15)}${pair()}${L(ridge(1700, 900, 806, 12, 180, 0.2, '#5d2a22'), 'd2')}</g>` },
  ...Object.entries(times).map(([id, t]) => ({ id: `land-${id}`, w: 1440, h: 900, scale: 0.9, quality: 52, svg: land(t) })),
  { id: 'grain', w: 360, h: 360, quality: 60, svg: `<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7 .75" numOctaves="3" seed="4" stitchTiles="stitch" result="n"/><feDiffuseLighting in="n" surfaceScale=".7" lighting-color="#fff"><feDistantLight azimuth="225" elevation="60"/></feDiffuseLighting><feComponentTransfer><feFuncR type="linear" slope="1.13"/><feFuncG type="linear" slope="1.13"/><feFuncB type="linear" slope="1.13"/></feComponentTransfer></filter><rect width="360" height="360" filter="url(#g)"/>` },
];
