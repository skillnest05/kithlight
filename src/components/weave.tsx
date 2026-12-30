import type { Weave as Shape } from '../core/play/rounds.ts';

/** Motifs as on woven cloth, thread by thread. Each half is mirrored. */
const halves: Record<Shape['motif'], string[]> = {
  diamond: ['....#', '...##', '..##.', '.##.#', '##.##', '.##.#', '..##.', '...##', '....#'],
  flower: ['...##', '.#.##', '..##.', '###.#', '##.##', '###.#', '..##.', '.#.##', '...##'],
  star: ['....#', '#...#', '.#.##', '..###', '#####', '..###', '.#.##', '#...#', '....#'],
  bird: ['.##..', '##...', '.#...', '.##..', '.####', '..###', '...##', '...#.', '..##.'],
  tree: ['....#', '...##', '..#.#', '.#.##', '..#.#', '##.##', '..#.#', '....#', '..###'],
  comb: ['#####', '#....', '#.###', '#.#..', '#.#.#', '#.#..', '#.###', '#....', '#####'],
};
const inks: Record<Shape['colour'], string> = {
  red: '#b9211a',
  gold: '#d9860c',
  green: '#1f6b4d',
  blue: '#24557c',
};

export const motif = (name: Shape['motif']): string =>
  halves[name]
    .map((half, y) =>
      [...(half + [...half.slice(0, -1)].reverse().join(''))]
        .map((sign, x) => (sign === '#' ? `M${x} ${y}h.9v.9h-.9z` : ''))
        .join(''),
    )
    .join('');

export const Weave = ({ motif: kind, colour, label }: Shape & { label?: string }) => (
  <svg
    className="weave"
    viewBox="-.05 -.05 9 9"
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
  >
    <path d={motif(kind)} fill={inks[colour]} />
  </svg>
);
export const ink = (colour: Shape['colour']) => inks[colour];
