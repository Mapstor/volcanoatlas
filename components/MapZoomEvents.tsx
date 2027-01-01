'use client';

import { useRef } from 'react';
import { useMapEvents } from 'react-leaflet';
import { track } from '@/lib/track';

/**
 * Counts the reader's zooming on a volcano map as the GA4 event `map_zoom` {direction, zoom, template}: no
 * coordinates, no place names. It goes inside a MapContainer. A map that opens too close shows up as many zoom-outs
 * per page view.
 */
export default function MapZoomEvents({ template }: { template: string }) {
  const from = useRef<number | null>(null);
  useMapEvents({
    zoomstart(event) {
      from.current = event.target.getZoom();
    },
    zoomend(event) {
      const before = from.current;
      from.current = null;
      const zoom = event.target.getZoom();
      if (before === null || before === zoom) return;
      track('map_zoom', { direction: zoom < before ? 'out' : 'in', zoom, template });
    },
  });
  return null;
}
