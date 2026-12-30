'use client';
import { useState } from 'react';
import type { DaySummary } from '../../core/insight.ts';
import { useCircle } from '../use-circle.tsx';

/** Minutes for each day. One series, one colour, and the numbers as a table below. */
export const Minutes = ({ days }: { days: DaySummary[] }) => {
  const { f, dates } = useCircle();
  const [at, setAt] = useState<number | null>(null);
  const W = 640;
  const H = 180;
  const top = Math.max(10, ...days.map((day) => day.minutes));
  const step = top > 40 ? 20 : top > 20 ? 10 : 5;
  const max = Math.ceil(top / step) * step;
  const slot = (W - 34) / days.length;
  const y = (value: number) => H - (value / max) * (H - 12);
  const shown = at === null ? null : days[at]!;
  const dayAt = (day: string) => new Date(`${day}T12:00:00`);
  return (
    <figure className="chart">
      <figcaption>
        <h3>{f('minutesDay')}</h3>
        <p className="readout" aria-live="polite">
          {shown
            ? `${dates.short(dayAt(shown.day))}: ${f('minutes', { n: Math.round(shown.minutes) })}`
            : f('average', {
                n: Math.round(days.reduce((sum, day) => sum + day.minutes, 0) / days.length),
              })}
        </p>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 26}`} aria-hidden="true" onPointerLeave={() => setAt(null)}>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((value) => (
          <g key={value}>
            <line
              x1="34"
              x2={W}
              y1={y(value)}
              y2={y(value)}
              className={value === 0 ? 'base' : 'grid'}
            />
            <text x="26" y={y(value) + 4} textAnchor="end">
              {value}
            </text>
          </g>
        ))}
        {days.map((day, i) => {
          const x = 34 + i * slot;
          const w = Math.min(24, slot - 3);
          const h = H - y(day.minutes);
          const r = Math.min(4, h);
          return (
            <g key={day.day} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
              <rect x={x} y="0" width={slot} height={H} fill="transparent" />
              {h > 0 && (
                <path
                  className={at === null || at === i ? 'bar-mark' : 'bar-mark faint'}
                  d={`M${x + (slot - w) / 2} ${H}v${r - h}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`}
                />
              )}
              {i % 7 === (days.length - 1) % 7 && (
                <text x={Math.min(x + slot / 2, W - 38)} y={H + 20} textAnchor="middle">
                  {dates.short(dayAt(day.day))}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details>
        <summary>{f('table')}</summary>
        <table>
          <tbody>
            {days
              .filter((day) => day.rounds > 0 || day.minutes > 0)
              .map((day) => (
                <tr key={day.day}>
                  <th scope="row">{dates.short(dayAt(day.day))}</th>
                  <td>{f('minutes', { n: Math.round(day.minutes) })}</td>
                  <td>
                    {day.good} / {day.rounds}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
};

/** How the step of one activity moved over the last weeks. */
export const LevelLine = ({
  points,
  label,
}: {
  points: { day: string; level: number }[];
  label: string;
}) => {
  const last = points.slice(-14);
  if (last.length < 2) return null;
  const x = (i: number) => 4 + (i * 152) / (last.length - 1);
  const y = (level: number) => 38 - ((level - 1) / 7) * 32;
  const end = last.at(-1)!;
  return (
    <svg className="spark" viewBox="0 0 164 44" role="img" aria-label={label}>
      <line x1="4" x2="160" y1="38" y2="38" className="base" />
      <path
        d={last
          .map((point, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(point.level).toFixed(1)}`)
          .join('')}
        className="line"
      />
      <circle cx={x(last.length - 1)} cy={y(end.level)} r="4.5" className="dot" />
    </svg>
  );
};
