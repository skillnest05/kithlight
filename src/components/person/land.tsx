import type { CSSProperties } from 'react';
import type { PartOfDay } from '../../core/dates.ts';

const STARS = [
  [50, 9],
  [57, 13],
  [83, 11],
] as const;
/** The landscape of this time of the day. Its clouds pass slowly for some minutes and then rest, and
    start again when `round` changes. Nothing moves in the games. */
export const Land = ({ part, round = 0 }: { part: PartOfDay; round?: number }) => (
  <>
    <img src={`/scenes/land-${part}.webp`} alt="" className="land" />
    <span className="land-sky" key={`${part} ${round}`} aria-hidden="true">
      {part === 'night' &&
        STARS.map(([left, top], i) => (
          <img
            key={left}
            className="star"
            src="/scenes/star.webp"
            alt=""
            style={{ '--left': left, '--top': top, '--size': 0.5, '--i': i } as CSSProperties}
          />
        ))}
      {[1, 2, 3].map((n) => (
        <img key={n} className={`cloud-${n}`} src={`/scenes/cloud-${part}.webp`} alt="" />
      ))}
    </span>
  </>
);
