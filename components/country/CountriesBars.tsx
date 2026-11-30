import type { CountryData } from '@/lib/countryRecord';

const PAL = { paper: '#fbfcf9', grid: '#c4d8c9', ink: '#17212b', mute: '#4d5d58', lava: '#d9482b' };

/**
 * The countries with the most volcanoes on the Smithsonian's list, one bar each: the bar's length is the number of
 * volcanoes, its red part the volcanoes active at some time since 2000.
 */
export function CountriesBars({ rows, small = false, display }: { rows: CountryData[]; small?: boolean; display: (name: string) => string }) {
  const w = small ? 358 : 1140;
  const labelW = small ? 112 : 200;
  const x0 = labelW + (small ? 8 : 14);
  const x1 = w - (small ? 40 : 60);
  const max = Math.max(...rows.map((r) => r.volcanoes.length));
  const X = (n: number) => x0 + (n / max) * (x1 - x0);
  const rowH = small ? 19 : 22;
  const top = small ? 12 : 14;
  const h = top + rows.length * rowH + (small ? 10 : 12);
  const fs = small ? 11.5 : 13;
  const label =
    `Bar chart of the ${rows.length} countries with the most volcanoes on the Smithsonian's list: ` +
    rows.map((r) => `${display(r.name)} ${r.volcanoes.length}, ${r.since2000.length} active since 2000`).join('; ') +
    '.';
  return (
    <svg className={`va-tl ${small ? 'va-tl-small' : 'va-tl-wide'}`} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={label}>
      <rect x={0} y={0} width={w} height={h} fill={PAL.paper} />
      {rows.map((r, i) => {
        const cy = top + i * rowH + rowH / 2;
        const name = display(r.name);
        return (
          <g key={r.name}>
            <text x={labelW} y={cy + fs * 0.35} textAnchor="end" fontSize={fs} fill={PAL.ink}>
              {name.length > (small ? 16 : 28) ? `${name.slice(0, small ? 15 : 27)}…` : name}
            </text>
            <rect className="va-cbar" x={x0} y={cy - (small ? 6 : 7)} width={X(r.volcanoes.length) - x0} height={small ? 12 : 14} rx={1.5} fill={PAL.ink} opacity={0.82} />
            {r.since2000.length > 0 && (
              <rect className="va-cbar va-cbar-now" x={x0} y={cy - (small ? 6 : 7)} width={X(r.since2000.length) - x0} height={small ? 12 : 14} rx={1.5} fill={PAL.lava} />
            )}
            <text x={X(r.volcanoes.length) + 6} y={cy + fs * 0.35} fontSize={fs} fontWeight={700} fill={PAL.ink}>
              {r.volcanoes.length}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export interface RankBar {
  label: string;
  value: number;
  /** The part of the bar drawn red, when the chart has one. */
  red?: number;
  /** The figure printed at the end of the bar; the value when not given. */
  text?: string;
}

/** A ranking as one bar per item, longest first, in the strip's look. */
export function RankBars({ items, small = false, title }: { items: RankBar[]; small?: boolean; title: string }) {
  const w = small ? 358 : 1140;
  const labelW = small ? 112 : 220;
  const x0 = labelW + (small ? 8 : 14);
  const x1 = w - (small ? 62 : 110);
  const max = Math.max(...items.map((r) => r.value));
  const X = (n: number) => x0 + (n / max) * (x1 - x0);
  const rowH = small ? 19 : 22;
  const top = small ? 12 : 14;
  const h = top + items.length * rowH + (small ? 10 : 12);
  const fs = small ? 11.5 : 13;
  const label = `${title}: ` + items.map((r) => `${r.label} ${r.text ?? r.value}`).join('; ') + '.';
  return (
    <svg className={`va-tl ${small ? 'va-tl-small' : 'va-tl-wide'}`} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={label}>
      <rect x={0} y={0} width={w} height={h} fill={PAL.paper} />
      {items.map((r, i) => {
        const cy = top + i * rowH + rowH / 2;
        return (
          <g key={`${r.label}${i}`}>
            <text x={labelW} y={cy + fs * 0.35} textAnchor="end" fontSize={fs} fill={PAL.ink}>
              {r.label.length > (small ? 16 : 30) ? `${r.label.slice(0, small ? 15 : 29)}…` : r.label}
            </text>
            <rect className="va-cbar" x={x0} y={cy - (small ? 6 : 7)} width={Math.max(2, X(r.value) - x0)} height={small ? 12 : 14} rx={1.5} fill={PAL.ink} opacity={0.82} />
            {r.red ? <rect className="va-cbar va-cbar-now" x={x0} y={cy - (small ? 6 : 7)} width={Math.max(2, X(r.red) - x0)} height={small ? 12 : 14} rx={1.5} fill={PAL.lava} /> : null}
            <text x={X(r.value) + 6} y={cy + fs * 0.35} fontSize={fs} fontWeight={700} fill={PAL.ink}>
              {r.text ?? r.value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
