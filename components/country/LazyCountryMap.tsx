'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { CountryMapProps } from './CountryMap';

// The map library is downloaded only when the reader is about to reach the map.
const CountryMap = dynamic(() => import('./CountryMap'), { ssr: false });

export default function LazyCountryMap(props: CountryMapProps & { waitText?: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const node = box.current;
    if (!node || show) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShow(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [show]);

  return (
    <div ref={box} className={`va-map ${props.className ?? 'va-map-country'}`} role="region" aria-label={`Map of the volcanoes in ${props.country}`}>
      {show ? <CountryMap points={props.points} country={props.country} canvas={props.canvas} view={props.view} newTab={props.newTab} /> : <p className="va-mapwait">{props.waitText ?? `Map of the ${props.points.length} volcanoes in ${props.country} on the Smithsonian’s list.`}</p>}
    </div>
  );
}
