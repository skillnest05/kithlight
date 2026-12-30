const paths = {
  speaker: 'M3 9v6h4l5 5V4L7 9H3zM15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12',
  stop: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12.5l5.5 5.5L20 7',
  back: 'M14 5l-7 7 7 7M7 12h13',
  next: 'M10 5l7 7-7 7M17 12H4',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  family:
    'M8.5 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM16.5 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 20c0-4 2-6.5 5.5-6.5S14 16 14 20M15.5 15c3 0 5 1.8 5 5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
  phone:
    'M6.5 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3c0 1.5-1.2 2.5-2.6 2.3C10.6 19 5 13.4 4.2 6.1 4 4.7 5 3.5 6.5 3.5z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10 21h4',
  play: 'M7 4.5v15l12-7.5z',
  pause: 'M8.5 5v14M15.5 5v14',
  print: 'M7 9V4h10v5M7 18H4v-8h16v8h-3M7 14.5h10V21H7z',
  key: 'M8 16a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12.5 11.5H21M18 11.5V15',
  alert: 'M12 4L2.5 20h19zM12 10v4.5M12 17.2v.3',
  plus: 'M12 5v14M5 12h14',
} as const;
export type IconName = keyof typeof paths;

export const Icon = ({ name }: { name: IconName }) => (
  <svg
    className="icon"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={paths[name]} fill={name === 'play' ? 'currentColor' : 'none'} />
  </svg>
);

/** The sign of Kithlight: a small oil lamp. */
export const Lamp = () => (
  <svg className="lamp" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 3c7 8 6 15 0 16-6-1-7-8 0-16z" fill="#e2752a" />
    <path d="M24 11c3 4 3 7 0 7.5-3-.5-3-3.5 0-7.5z" fill="#fff0b0" />
    <path d="M5 22c1 12 37 12 38 0z" fill="#f0b23a" stroke="#4a1c0c" strokeOpacity=".25" />
    <path d="M21 31h6v8h-6zM13 45l3-6h16l3 6z" fill="#c98a1b" />
  </svg>
);
