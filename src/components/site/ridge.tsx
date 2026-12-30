/** The wavy edge of a sheet of paper that lies over the one above it. */
const EDGES = {
  hills: 'M0 46C180 8 330 12 520 40S900 78 1080 44s240-34 360-18V91H0z',
  waves: 'M0 34c120 30 260 34 400 12S690 6 860 26s280 48 400 32 130-26 180-30V91H0z',
};
export const Ridge = ({
  edge,
  color,
  over,
}: {
  edge: keyof typeof EDGES;
  color: string;
  over?: string;
}) => (
  <svg
    className="ridge"
    viewBox="0 0 1440 90"
    preserveAspectRatio="none"
    aria-hidden="true"
    style={over ? { background: over } : undefined}
  >
    <path d={EDGES[edge]} fill={color} />
    <path
      d={EDGES[edge].split('V')[0]}
      fill="none"
      stroke="#fff"
      strokeOpacity=".45"
      strokeWidth="2"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);
