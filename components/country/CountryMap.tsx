'use client';

import 'leaflet/dist/leaflet.css';
import { AttributionControl, CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from 'react-leaflet';

export interface CountryMapPoint {
  name: string;
  lat: number;
  lon: number;
  /** 2: erupting now by the list; 1: erupted since 2000; 0: the rest. */
  tier: 0 | 1 | 2;
  detail: string;
  href: string | null;
}

export interface CountryMapProps {
  country: string;
  points: CountryMapPoint[];
  /** Draw the circles on one canvas: for maps with hundreds of volcanoes. */
  canvas?: boolean;
  /** A fixed opening view instead of fitting every volcano: the world map opens on the Pacific. */
  view?: { center: [number, number]; zoom: number; phoneZoom: number };
  /** Open volcano links in a new tab (the embedded map on other sites). */
  newTab?: boolean;
}

/**
 * Every volcano of a country on one map, in the record pages' look (styles in record.css). Loaded by LazyCountryMap only,
 * in the browser. A volcano on the far side of the 180th meridian from the others is moved by 360 degrees so the map
 * stays in one piece.
 */
export default function CountryMap({ points, canvas, view, newTab }: CountryMapProps) {
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  // shift the western points by 360 degrees only when that makes the map narrower (Tonga, Fiji, the Aleutians)
  const plain = points.map((p) => p.lon);
  const shifted = points.map((p) => (p.lon < 0 ? p.lon + 360 : p.lon));
  const width = (ls: number[]) => Math.max(...ls) - Math.min(...ls);
  const wrap = view ? true : width(shifted) < width(plain);
  const lon = (l: number) => (wrap && l < 0 ? l + 360 : l);
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => lon(p.lon));
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...lats), Math.min(...lons)],
    [Math.max(...lats), Math.max(...lons)],
  ];
  const ordered = [...points].sort((a, b) => a.tier - b.tier);
  const style = {
    2: { radius: 7, color: '#17212b', weight: 1.5, fillColor: '#d9482b', fillOpacity: 1 },
    1: { radius: 5.5, color: '#17212b', weight: 1.2, fillColor: '#f0a68f', fillOpacity: 1 },
    0: { radius: 4.5, color: '#4d5d58', weight: 1, fillColor: '#fbfcf9', fillOpacity: 1 },
  } as const;

  return (
    <MapContainer
      {...(view
        ? { center: view.center, zoom: typeof window !== 'undefined' && window.innerWidth < 700 ? view.phoneZoom : view.zoom }
        : { bounds, boundsOptions: { padding: [28, 28] as [number, number], maxZoom: 9 } })}
      minZoom={1}
      worldCopyJump={false}
      maxZoom={13}
      scrollWheelZoom={false}
      dragging={!touch}
      touchZoom="center"
      doubleClickZoom="center"
      attributionControl={false}
      preferCanvas={canvas}
      className="va-leaflet"
    >
      <AttributionControl prefix={false} />
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
      {ordered.map((p) => {
        const s = style[p.tier];
        return (
          <CircleMarker key={`${p.name}${p.lat}`} center={[p.lat, lon(p.lon)]} radius={s.radius} pathOptions={{ color: s.color, weight: s.weight, fillColor: s.fillColor, fillOpacity: s.fillOpacity }}>
            <Tooltip direction="top" offset={[0, -8]} className="va-maplabel">
              {p.name}
            </Tooltip>
            <Popup>
              {p.href ? (
                <a href={p.href} {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}>
                  <strong>{p.name}</strong>
                </a>
              ) : (
                <strong>{p.name}</strong>
              )}
              <br />
              {p.detail}
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
