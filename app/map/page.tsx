import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import WorldMapTool, { type WorldMapPoint } from '@/components/country/WorldMapTool';
import { buildAllRows, countriesOf, type CountryVolcano } from '@/lib/countryRecord';
import { endLabel, feet, fmt, longDate, MONTHS, sourceDates, startLabel } from '@/lib/eruptions';
import { pageMeta } from '@/lib/site';

/**
 * The world map of every volcano on the Smithsonian's list, in the look of the rebuilt volcano pages. Every number is
 * counted from data/sources/ (the same retrieval the volcano and country pages use); nothing is typed.
 */

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const countryText = (field: string) => countriesOf(field).map((n) => DISPLAY[n] ?? n).join(' / ');
const height = (m: number) => (m < 0 ? `${fmt(Math.round(feet(-m)))} ft (${fmt(-m)} m) below sea level` : `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`);
const R1 = '<sup class="va-ref"><a href="#va-src-1" aria-label="Source 1">1</a></sup>';
/** Active at some time since 2000: a confirmed eruption that started, ended or continued in or after 2000. */
const active2000 = (v: CountryVolcano) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000));
const lastText = (v: CountryVolcano) =>
  !v.last ? 'no confirmed eruption on the list' : v.continuing ? `erupting since ${startLabel(v.last)}` : `last eruption ${endLabel(v.last) === 'not recorded' ? startLabel(v.last) : endLabel(v.last)}`;

interface RegionRow {
  name: string;
  volcanoes: number;
  since2000: number;
  now: number;
  tallest: CountryVolcano | null;
}

function figures() {
  const all = buildAllRows();
  const now = all.filter((v) => v.continuing);
  const since2000 = all.filter(active2000);
  const byRegion = new Map<string, CountryVolcano[]>();
  for (const v of all) byRegion.set(v.region, [...(byRegion.get(v.region) ?? []), v]);
  const regions: RegionRow[] = [...byRegion.entries()]
    .map(([name, list]) => {
      const withHeight = list.filter((v) => v.elevation !== null);
      return {
        name,
        volcanoes: list.length,
        since2000: list.filter(active2000).length,
        now: list.filter((v) => v.continuing).length,
        tallest: withHeight.length ? withHeight.reduce((a, b) => ((b.elevation as number) > (a.elevation as number) ? b : a)) : null,
      };
    })
    .sort((a, b) => b.volcanoes - a.volcanoes || a.name.localeCompare(b.name));
  const points: WorldMapPoint[] = all.map((v) => ({
    name: v.name,
    lat: v.lat,
    lon: v.lon,
    tier: v.continuing ? 2 : active2000(v) ? 1 : 0,
    detail: `${countryText(v.country)}; ${lastText(v)}`,
    href: v.href,
    region: v.region,
  }));
  return { all, now, since2000, regions, points };
}

export async function generateMetadata() {
  const { all, now, since2000 } = figures();
  return pageMeta({
    title: `Volcano Map of the World: All ${fmt(all.length)} Volcanoes`,
    description: `Map of all ${fmt(all.length)} volcanoes on the Smithsonian’s list: ${now.length} erupting now, ${since2000.length} active since 2000. Filter by region and tap any volcano for its country and last eruption.`,
    path: '/map',
  });
}

export default function MapPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { all, now, since2000, regions, points } = figures();
  const { retrieved, gvpVersion } = sourceDates();
  const [first, second] = regions;
  const answer =
    `<strong>The Smithsonian lists ${fmt(all.length)} volcanoes active in the past 10,000 years</strong>, and every one is on this map.${R1}` +
    ` ${now.length} are erupting now, in red, and ${since2000.length - now.length} more have erupted since 2000, in pink.${R1}` +
    ` Tap a volcano for its country and last eruption.`;
  const faq: [string, string][] = [
    ['How many volcanoes are there in the world?', `The Smithsonian’s list of volcanoes active in the past 10,000 years holds ${fmt(all.length)}.`],
    ['How many volcanoes are erupting right now?', `${now.length}, by the eruptions the Smithsonian’s list marks as continuing.`],
    ['Which region has the most volcanoes?', `The ${first.name} region, with ${first.volcanoes} on the Smithsonian’s list, ahead of ${second.name} with ${second.volcanoes}.`],
    ['How many volcanoes have erupted since 2000?', `${since2000.length} had a confirmed eruption going on at some time since 2000, ${now.length} of them still erupting.`],
  ];
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: 'Home', path: '/' },
          { name: 'Volcano map', path: '/map' },
        ])}
      />
      <JsonLd data={faqLd} />
      <article className="va-page">
        <header className="va-hero">
          <nav className="va-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li aria-current="page">Volcano map</li>
            </ol>
          </nav>
          <h1 className="va-h1">Volcano map of the world</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <p className="va-answer va-answer-full" dangerouslySetInnerHTML={{ __html: answer }} />
          <WorldMapTool points={points} regions={regions.map((r) => r.name).sort((a, b) => a.localeCompare(b))} />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-regions">
            <div>
              <h2 className="va-h2">Volcanoes by region</h2>
              <p>
                The Smithsonian sorts volcanoes into {regions.length} volcanic regions. For countries, see <Link href="/countries">volcanoes by country</Link>.
              </p>
              <p className="va-tcap" id="va-t-regions">
                The {regions.length} regions, most volcanoes first
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-regions" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-regions">
                  <thead>
                    <tr>
                      <th scope="col">Region</th>
                      <th scope="col" className="va-num">
                        Volcanoes
                      </th>
                      <th scope="col" className="va-num">
                        Active since 2000
                      </th>
                      <th scope="col" className="va-num">
                        Erupting now
                      </th>
                      <th scope="col">Tallest</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regions.map((r) => (
                      <tr key={r.name}>
                        <td>{r.name}</td>
                        <td className="va-num">{r.volcanoes}</td>
                        <td className="va-num">{r.since2000}</td>
                        <td className="va-num">{r.now}</td>
                        <td>
                          {r.tallest ? (
                            <>
                              {r.tallest.href ? <Link href={r.tallest.href}>{r.tallest.name}</Link> : r.tallest.name}, {height(r.tallest.elevation as number)}
                            </>
                          ) : (
                            'not given'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">All regions</th>
                      <td className="va-num">{fmt(all.length)}</td>
                      <td className="va-num">{since2000.length}</td>
                      <td className="va-num">{now.length}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} Regions and summit heights are the Smithsonian’s; feet are converted and rounded.`,
                }}
              />
            </div>
          </section>

          <section className="va-wide" id="va-faq">
            <h2 className="va-h2">Questions and answers</h2>
            <div className="va-faqgrid">
              {faq.map(([q, a]) => (
                <div className="va-qa" key={q}>
                  <h3>{q}</h3>
                  <p>{a}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="va-wide" id="va-sources">
            <h2 className="va-h2">Sources and how the numbers were calculated</h2>
            <div className="va-srcgrid">
              <ol className="va-srclist">
                <li id="va-src-1">
                  Global Volcanism Program, Smithsonian Institution.{' '}
                  <a href={GVP_SEARCH} rel="noopener">
                    Volcanoes of the World, v. {gvpVersion}: volcano list and eruption records
                  </a>
                  .
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>Position:</strong> the latitude and longitude the Smithsonian gives for each volcano’s summit or center.
                </li>
                <li>
                  <strong>Erupting now:</strong> an eruption the Smithsonian’s list marks as continuing.
                </li>
                <li>
                  <strong>Active since 2000:</strong> a confirmed eruption that started, ended or continued in or after 2000.
                </li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian data retrieved {longDate(retrieved)}. Street map © OpenStreetMap contributors.</p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">
              More to explore
            </h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  <li>
                    <Link href="/active-volcanoes">Volcanoes erupting now</Link>
                  </li>
                  <li>
                    <Link href="/countries">Volcanoes by country</Link>
                  </li>
                  <li>
                    <Link href="/most-active-volcanoes">Most active volcanoes</Link>
                  </li>
                  <li>
                    <Link href="/tallest-volcanoes">Tallest volcanoes in the world</Link>
                  </li>
                  <li>
                    <Link href="/deadliest-eruptions">Deadliest volcanic eruptions</Link>
                  </li>
                </ul>
              </div>
            </div>
          </nav>
        </div>
      </article>
    </>
  );
}
