import '../../volcano/[slug]/record.css';
import LazyCountryMap from '@/components/country/LazyCountryMap';
import type { CountryMapPoint } from '@/components/country/CountryMap';
import { buildAllRows, countriesOf } from '@/lib/countryRecord';
import { longDate, sourceDates, startLabel } from '@/lib/eruptions';
import { pageMeta, SITE_URL } from '@/lib/site';

/**
 * The map of the volcanoes erupting now, for other sites to show in an iframe (code on /active-volcanoes). No header,
 * footer or analytics (components/FrameGate.tsx); every link opens the site in a new tab. Counted from the same
 * Smithsonian retrieval as /active-volcanoes, so the two never disagree.
 */

const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };

function figures() {
  const now = buildAllRows().filter((v) => v.continuing);
  const points: CountryMapPoint[] = now.map((v) => ({
    name: v.name,
    lat: v.lat,
    lon: v.lon,
    tier: 2,
    detail: `${countriesOf(v.country).map((n) => DISPLAY[n] ?? n).join(' / ')}; erupting since ${startLabel(v.last!)}`,
    href: v.href ? `${SITE_URL}${v.href}` : null,
  }));
  return { now, points, dates: sourceDates() };
}

export async function generateMetadata() {
  const { now } = figures();
  return pageMeta({
    title: `Volcanoes Erupting Now: Map of All ${now.length}`,
    description: `Map of the ${now.length} volcanoes erupting now by the Smithsonian’s list, for embedding on other sites.`,
    path: '/embed/erupting-now',
    noindex: true,
  });
}

export default function EmbedEruptingNow() {
  const { now, points, dates } = figures();
  return (
    <div className="va-embed">
      <h1 className="va-embed-h">
        <a href={`${SITE_URL}/active-volcanoes`} target="_blank" rel="noopener">
          Volcanoes erupting now: <strong>{now.length}</strong>
        </a>
      </h1>
      <LazyCountryMap
        country="the world"
        points={points}
        view={{ center: [15, 180], zoom: 1, phoneZoom: 0 }}
        newTab
        className="va-map-embed"
        waitText={`Map of the ${now.length} volcanoes erupting now on the Smithsonian’s list.`}
      />
      <p className="va-embed-src">
        Smithsonian Global Volcanism Program, Volcanoes of the World v. {dates.gvpVersion}, retrieved {longDate(dates.retrieved)}. Map by{' '}
        <a href={`${SITE_URL}/active-volcanoes`} target="_blank" rel="noopener">
          VolcanoAtlas
        </a>
        .
      </p>
    </div>
  );
}
