import type { CSSProperties, ReactNode } from 'react';
import sheets from './sheets.json';

export type Sheet = keyof typeof sheets;
const vars = (all: Record<`--${string}`, string | number>) => all as CSSProperties;

/** One sheet of paper on the stage. Places and sizes are in the units of the drawing, 1600 by 900. */
export const Piece = ({
  of,
  file = of,
  x = 0,
  y = 0,
  size = 1,
  className = '',
  style,
  loads = 'now',
}: {
  of: Sheet;
  file?: string;
  x?: number;
  y?: number;
  size?: number;
  className?: string;
  style?: Record<`--${string}`, string | number>;
  loads?: 'first' | 'now' | 'later';
}) => {
  const [left, top, width, height] = sheets[of] as [number, number, number, number];
  const isWide = width === 1600;
  const img = (
    <img
      src={`/scenes/${file}.webp`}
      alt=""
      width={width}
      height={height}
      {...(loads === 'later' ? { loading: 'lazy' } : {})}
      {...(loads === 'first' ? { fetchPriority: 'high' } : {})}
    />
  );
  return (
    <span
      className={`piece ${isWide ? 'broad' : ''} ${className}`}
      style={vars({
        '--x': x + left * size,
        '--y': y + top * size,
        '--w': width * size,
        '--h': height * size,
        ...style,
      })}
    >
      {isWide ? (
        <picture>
          <source
            media="(max-width: 760px)"
            srcSet={`/scenes/${file}-phone.webp`}
            width="820"
            height={height}
          />
          {img}
        </picture>
      ) : (
        img
      )}
    </span>
  );
};

/** Things that hang on one point and move together. */
const Joint = ({
  x,
  y,
  className,
  children,
}: {
  x: number;
  y: number;
  className: string;
  children: ReactNode;
}) => (
  <span className={`joint ${className}`} style={vars({ '--x': x, '--y': y })}>
    {children}
  </span>
);

const Palm = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <Joint x={x} y={y} className="palm">
    <Piece of="trunk" size={size} />
    {(['top', 'left', 'right'] as const).map((side) => (
      <Piece
        key={side}
        of="crown"
        file={`crown-${side}`}
        x={16 * size}
        y={-420 * size}
        size={size}
        className={`crown ${side}`}
      />
    ))}
  </Joint>
);
const Bird = ({
  x,
  y,
  size,
  className,
}: {
  x: number;
  y: number;
  size: number;
  className: string;
}) => (
  <Joint x={x} y={y} className={`bird ${className}`}>
    <span className="bob">
      <Piece of="bird" size={size} />
      <Piece of="bird" file="bird-wing" size={size} className="flap" />
    </span>
  </Joint>
);
const Butterfly = ({ x, y, className }: { x: number; y: number; className: string }) => (
  <Joint x={x} y={y} className={`butterfly ${className}`}>
    <Piece of="wing" size={0.62} className="beat" />
    <Piece of="wing" size={0.62} className="beat other" />
  </Joint>
);
export const Flame = ({ x, y }: { x: number; y: number }) => (
  <Joint x={x} y={y} className="light">
    <span className="glow" />
    <Piece of="flame" className="flame" />
  </Joint>
);

const CLOUDS = [
  { x: 700, y: 120, size: 1.05, time: 96 },
  { x: 1180, y: 86, size: 1.25, time: 78 },
  { x: 470, y: 40, size: 0.7, time: 130 },
  { x: 60, y: 210, size: 0.8, time: 116 },
];
const FLOWERS = [
  [60, 800, 'gold'],
  [560, 838, 'cream'],
  [1220, 846, 'gold'],
  [1382, 812, 'cream'],
  [646, 866, 'red'],
  [210, 850, 'cream'],
] as const;

/** Sunrise over the tea hills. It becomes evening while the page is scrolled. */
export const Morning = () => (
  <div className="scene" aria-hidden="true" data-scene>
    <div className="dusk" />
    <div className="stage">
      <div className="depth sunset">
        <Joint x={1010} y={210} className="rising">
          <Piece of="rays" className="rays" loads="first" />
          <Piece of="sun" />
        </Joint>
      </div>
      <div className="depth sky">
        {CLOUDS.map(({ time, ...cloud }) => (
          <Piece
            key={cloud.x}
            of="cloud"
            file="cloud-morning"
            className="cloud"
            {...cloud}
            style={{ '--time': `${time}s`, '--part': (cloud.x + 300) / 2060, '--at': cloud.x }}
          />
        ))}
      </div>
      <div className="depth far">
        <Piece of="hills" />
      </div>
      <div className="depth birds">
        <Bird x={760} y={250} size={0.62} className="first" />
        <Bird x={610} y={310} size={0.4} className="second" />
      </div>
      <div className="depth middle">
        <Piece of="garden" />
      </div>
      <div className="shade" />
      <div className="depth front">
        <Palm x={1000} y={724} size={0.86} />
        <Palm x={1420} y={744} size={1} />
        <Piece of="house" />
        <Flame x={1062} y={776} />
        <Piece of="child" className="child" />
        <Piece of="elder" className="elder" />
        {['red', 'gold', 'cream', 'gold', 'red'].map((colour, i) => (
          <Piece
            key={i}
            of="flower"
            file={`flower-${colour}`}
            x={850}
            y={612}
            size={0.8}
            className="petal"
            style={{ '--i': i }}
          />
        ))}
      </div>
      <div className="depth near">
        <Piece of="ground" />
        {[0, 540, 1080].map((x, i) => (
          <Piece key={x} of="grass" x={x} y={856} className="grass" style={{ '--i': i }} />
        ))}
        {FLOWERS.map(([x, y, colour], i) => (
          <Piece
            key={x}
            of="flower"
            file={`flower-${colour}`}
            x={x}
            y={y}
            className="flower"
            style={{ '--i': i }}
          />
        ))}
        <Butterfly x={620} y={790} className="one" />
        <Butterfly x={1290} y={770} className="two" />
      </div>
    </div>
  </div>
);

const STARS = [
  [6, 12, 0.5],
  [15, 34, 0.32],
  [24, 8, 0.4],
  [33, 26, 0.55],
  [44, 12, 0.34],
  [52, 34, 0.42],
  [61, 6, 0.5],
  [70, 24, 0.32],
  [92, 14, 0.42],
  [88, 40, 0.3],
] as const;

/** The same house at night, with its lamp. */
export const Night = () => (
  <div className="scene at-dark" aria-hidden="true" data-scene>
    {STARS.map(([left, top, size], i) => (
      <img
        key={left}
        className="star"
        src="/scenes/star.webp"
        alt=""
        width="68"
        height="70"
        loading="lazy"
        style={vars({ '--left': left, '--top': top, '--size': size, '--i': i })}
      />
    ))}
    <div className="stage">
      <Piece of="moon" x={-420} y={150} className="moon" loads="later" />
      <Piece of="night" loads="later" />
      <Flame x={1062} y={776} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span key={i} className="firefly" style={vars({ '--i': i })} />
      ))}
    </div>
  </div>
);
