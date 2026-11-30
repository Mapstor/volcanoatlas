import type { CountryData, CountryVolcano } from '@/lib/countryRecord';
import { FROM_YEAR } from '@/lib/countryRecord';
import { decimalYear, type Eruption, type Ymd } from '@/lib/eruptions';

const PAL = { paper: '#fbfcf9', grid: '#c4d8c9', ink: '#17212b', mute: '#4d5d58', lava: '#d9482b', pencil: '#c21f1f' };

const f = (n: number) => n.toFixed(1);

/** Start and end of an eruption as decimal years; an eruption with no end on the list is a short mark at its start. */
function span(e: Eruption, today: Ymd, continuing: boolean): [number, number, boolean] {
  const s = decimalYear([e.sy, e.sm || 7, e.sd || 1]);
  if (continuing && e.emod === '>') return [s, decimalYear(today), true];
  if (e.ey) {
    const end = decimalYear([e.ey, e.em || 7, e.ed || 1]);
    if (end > s) return [s, end, false];
  }
  return [s, s, false];
}

/**
 * The country's eruptions since FROM_YEAR, one row per volcano: a bar from the start to the end of each confirmed
 * eruption on the Smithsonian's list, red to today while the list has it continuing. Rows are the volcanoes whose newest
 * eruption is latest first; the rest are in the table under the map.
 */
export function CountryStrip({ data, small = false, rows }: { data: CountryData; small?: boolean; rows: CountryVolcano[] }) {
  const today = data.retrieved;
  const w = small ? 358 : 1140;
  const labelW = small ? 104 : 190;
  const x0 = labelW + (small ? 6 : 14);
  const x1 = w - (small ? 14 : 26);
  const y1 = decimalYear(today);
  const X = (year: number) => x0 + ((Math.max(FROM_YEAR, year) - FROM_YEAR) / (y1 - FROM_YEAR)) * (x1 - x0);
  const rowH = small ? 17 : 19;
  const top = small ? 26 : 30;
  const h = top + rows.length * rowH + (small ? 30 : 34);
  const fs = small ? 11.5 : 13;
  const ticks = small ? [1900, 1950, 2000] : [1900, 1920, 1940, 1960, 1980, 2000, 2020];
  const label =
    `Chart of the eruptions in ${data.name} since ${FROM_YEAR}, one row per volcano, newest first: ` +
    rows.map((v) => `${v.name}, ${v.recent.length} eruption${v.recent.length === 1 ? '' : 's'}${v.continuing ? ', erupting now' : ''}`).join('; ') +
    '.';
  return (
    <svg className={`va-tl ${small ? 'va-tl-small' : 'va-tl-wide'}`} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={label}>
      <rect x={0} y={0} width={w} height={h} fill={PAL.paper} />
      {ticks.map((year) => (
        <g key={year}>
          <line x1={X(year)} y1={top - 6} x2={X(year)} y2={h - (small ? 24 : 26)} stroke={PAL.grid} strokeWidth={1} />
          <text x={X(year)} y={h - (small ? 9 : 10)} textAnchor="middle" fontSize={fs} fill={PAL.mute}>
            {year}
          </text>
        </g>
      ))}
      <text x={x1} y={small ? 14 : 17} textAnchor="end" fontSize={fs} fill={PAL.mute}>
        today
      </text>
      <line x1={x1} y1={top - 6} x2={x1} y2={h - (small ? 24 : 26)} stroke={PAL.ink} strokeWidth={1} strokeDasharray="2 4" opacity={0.6} />
      {rows.map((v, i) => {
        const cy = top + i * rowH + rowH / 2;
        return (
          <g key={v.vn}>
            <text x={labelW} y={cy + fs * 0.35} textAnchor="end" fontSize={fs} fontWeight={v.continuing ? 700 : 400} fill={PAL.ink}>
              {v.name.length > (small ? 15 : 26) ? `${v.name.slice(0, small ? 14 : 25)}…` : v.name}
            </text>
            <line x1={x0} y1={cy} x2={x1} y2={cy} stroke={PAL.grid} strokeWidth={0.6} strokeDasharray="1 3" />
            {v.recent.map((e) => {
              const [s, end, open] = span(e, today, v.continuing);
              const a = X(s);
              const b = Math.max(X(end), a + (small ? 2.4 : 3));
              return (
                <rect
                  key={e.n}
                  className={open ? 'va-cbar va-cbar-now' : 'va-cbar'}
                  x={f(a)}
                  y={f(cy - (small ? 5 : 6))}
                  width={f(b - a)}
                  height={small ? 10 : 12}
                  rx={1.5}
                  fill={open ? PAL.lava : PAL.ink}
                  opacity={open ? 1 : 0.82}
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
