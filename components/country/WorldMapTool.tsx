'use client';

import { useMemo, useState } from 'react';
import LazyCountryMap from './LazyCountryMap';
import type { CountryMapPoint } from './CountryMap';

export interface WorldMapPoint extends CountryMapPoint {
  region: string;
}

type Show = 'all' | 'now' | 'since2000';

/**
 * The world map of every volcano on the Smithsonian's list, with two filters: which volcanoes (all, erupting now, active
 * since 2000) and which volcanic region. The page prints the same numbers in its tables, so nothing here is the only
 * place a figure appears.
 */
export default function WorldMapTool({ points, regions }: { points: WorldMapPoint[]; regions: string[] }) {
  const [show, setShow] = useState<Show>('all');
  const [region, setRegion] = useState('');
  const inRegion = useMemo(() => (region ? points.filter((p) => p.region === region) : points), [points, region]);
  const counts = {
    all: inRegion.length,
    now: inRegion.filter((p) => p.tier === 2).length,
    since2000: inRegion.filter((p) => p.tier >= 1).length,
  };
  const shown = show === 'all' ? inRegion : show === 'now' ? inRegion.filter((p) => p.tier === 2) : inRegion.filter((p) => p.tier >= 1);
  const label: Record<Show, string> = { all: 'All volcanoes', now: 'Erupting now', since2000: 'Active since 2000' };

  return (
    <div className="va-tool">
      <div className="va-toolbar">
        <div className="va-seg" role="group" aria-label="Which volcanoes to show">
          {(['all', 'now', 'since2000'] as Show[]).map((k) => (
            <button key={k} type="button" className="va-segbtn" aria-pressed={show === k} onClick={() => setShow(k)}>
              {label[k]} <span className="va-segnum">{counts[k].toLocaleString('en-US')}</span>
            </button>
          ))}
        </div>
        <label className="va-regionpick">
          <span>Region</span>
          <select value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="">The whole world</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length > 0 ? (
        <LazyCountryMap
          key={`${show}|${region}`}
          country={region || 'the world'}
          points={shown}
          canvas
          view={region ? undefined : { center: [15, 180], zoom: 2, phoneZoom: 1 }}
          className="va-map-world"
          waitText={`Map of ${shown.length.toLocaleString('en-US')} volcanoes on the Smithsonian’s list.`}
        />
      ) : (
        <div className="va-map va-map-world">
          <p className="va-mapwait">No volcano in this region matches.</p>
        </div>
      )}
      <p className="va-mapkey" aria-live="polite">
        Showing {shown.length.toLocaleString('en-US')} {shown.length === 1 ? 'volcano' : 'volcanoes'}
        {region ? ` in ${region}` : ''}. <span className="va-keydot va-keydot-2" /> erupting now <span className="va-keydot va-keydot-1" /> active
        since 2000 <span className="va-keydot va-keydot-0" /> no eruption since 2000
      </p>
    </div>
  );
}
