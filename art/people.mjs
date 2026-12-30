import { C, E, L, O, P, R, S, petals } from './paper.mjs';
/** A portrait on a 400 x 400 sheet. */
const face = ({ bg, skin, hair, top, trim = C.gold, style, glasses, bindi, moustache, ear, back = '' }) => {
  const eyes = S('M150 196q14 -13 28 0M222 196q14 -13 28 0', 7, C.black);
  const open = O(164, 194, 8.5, C.black) + O(236, 194, 8.5, C.black) + O(167, 191, 2.8, '#fff') + O(239, 191, 2.8, '#fff');
  const styles = {
    short: L(P('M112 196C98 106 146 74 206 76C276 78 304 124 288 200C278 176 266 158 258 148C222 162 160 160 134 144C124 160 118 176 112 196Z', hair)),
    bun: L(P('M108 200C98 108 148 78 200 78C254 78 304 108 292 200C286 152 256 122 200 116C146 122 116 152 108 200Z', hair)),
    long: L(P('M106 210C92 108 146 76 200 76C256 76 308 108 294 210C290 160 262 134 214 118C180 140 128 150 106 210Z', hair)),
    side: L(P('M110 200C96 104 160 66 226 82C286 92 304 142 290 200C282 160 262 134 236 122C200 146 140 144 110 200Z', hair)),
    grey: L(P('M114 190C104 142 118 112 132 104C122 130 124 156 118 194ZM286 190C296 142 282 112 268 104C278 130 276 156 282 194ZM136 104C156 76 244 76 264 104C230 94 170 94 136 104Z', hair)),
    scarf: L(P('M92 250C76 96 146 64 200 64C254 64 324 96 308 250C318 300 288 330 200 336C112 330 82 300 92 250ZM200 104C144 104 122 150 122 204C122 262 158 290 200 290C242 290 278 262 278 204C278 150 256 104 200 104Z', hair, 'fill-rule="evenodd"')),
    cap: L(P('M112 164C108 98 148 74 200 74C252 74 292 98 288 164C250 138 150 138 112 164Z', hair) + R(108, 142, 184, 26, 12, trim)),
  };
  return [bg, back + L(P('M56 400C60 318 120 292 200 292C280 292 340 318 344 400Z', top)) + L(P('M168 252H232V300C222 326 178 326 168 300Z', skin)) + (style === 'scarf' ? '' : L(E(108, 208, 14, 22, skin) + E(292, 208, 14, 22, skin))) + L(E(200, 194, 90, 104, skin)) + styles[style] + (style === 'child' ? '' : '') +
    (glasses ? eyes : open) + (glasses ? `<g fill="none" stroke="${C.deep}" stroke-width="7"><circle cx="164" cy="196" r="28"/><circle cx="236" cy="196" r="28"/><path d="M192 192q8 -6 16 0"/></g>` : '') +
    S('M150 168q14 -9 28 -2M222 166q14 -7 28 2', 6, hair === C.white || hair === '#e9e4da' ? '#b9b0a4' : C.deep) + S('M198 206q-9 20 4 24', 5, '#0003') +
    (moustache ? L(P('M160 240C176 226 194 228 200 236C206 228 224 226 240 240C222 250 178 250 160 240Z', hair)) : '') + S('M168 252q32 27 64 0', 7, '#7a2016') + E(134, 232, 14, 9, '#c4241d2e') + E(266, 232, 14, 9, '#c4241d2e') +
    (bindi ? O(200, 150, 8, C.red) : '') + (ear ? L(O(106, 238, 8, C.gold) + O(294, 238, 8, C.gold)) : '') +
    L(S('M132 306C160 344 240 344 268 306', 12, trim))];
};
export const people = {
  rohan: face({ bg: C.mint, skin: C.skin1, hair: C.black, top: C.gold, trim: C.red, style: 'short' }),
  mitali: face({ bg: '#f4c67c', skin: C.skin2, hair: C.black, top: C.red, style: 'bun', bindi: true, ear: true, back: L(O(200, 78, 40, C.black)) + L(petals(236, 62, 6, 13, 10, 6, C.cream) + O(236, 62, 6, C.gold)) }),
  biren: face({ bg: C.sky, skin: C.skin3, hair: '#e9e4da', top: C.cream, trim: C.red, style: 'grey', glasses: true, moustache: true }),
  anu: face({ bg: C.pink, skin: C.skin1, hair: C.black, top: C.teal, trim: C.cream, style: 'long', ear: true, back: L(P('M104 180C70 250 78 320 96 340H140V200ZM296 180C330 250 322 320 304 340H260V200Z', C.black)) + L(O(92, 330, 15, C.red) + O(308, 330, 15, C.red)) }),
  kamal: face({ bg: C.leaf, skin: C.skin3, hair: C.black, top: C.blue, trim: C.sky, style: 'side', moustache: true }),
  fatima: face({ bg: C.sand, skin: C.skin4, hair: C.teal, top: C.forest, style: 'scarf' }),
  lily: face({ bg: '#8fcbd6', skin: C.skin4, hair: C.deep, top: C.white, trim: C.steel, style: 'side', ear: true, back: L(P('M104 180C80 240 88 290 110 312H150V200ZM296 180C320 240 312 290 290 312H250V200Z', C.deep)) }),
  aita: face({ bg: C.orange, skin: C.skin2, hair: '#e9e4da', top: C.cream, trim: C.red, style: 'bun', glasses: true, bindi: true, ear: true, back: L(O(200, 80, 34, '#dcd6cc')) }),
};
