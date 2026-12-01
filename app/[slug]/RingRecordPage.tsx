import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import { RankBars, type RankBar } from '@/components/country/CountriesBars';
import LazyCountryMap from '@/components/country/LazyCountryMap';
import type { CountryMapPoint } from '@/components/country/CountryMap';
import ring from '@/data/sources/gvp-ring-of-fire.json';
import { buildAllRows, countriesOf, type CountryVolcano } from '@/lib/countryRecord';
import { countryHref } from '@/lib/routes';
import { endLabel, fmt, longDate, MONTHS, sourceDates, startLabel } from '@/lib/eruptions';

/**
 * The Pacific Ring of Fire page, in the look of the rebuilt volcano pages (owner's choice A, 2026-12-01). The ring's
 * own figures are the Smithsonian's published table (data/sources/gvp-ring-of-fire.json, source 1, dated by its
 * version); the map and the "today" columns count the volcanoes of the same named regions on the current list.
 */

export const RING_SLUG = 'ring-of-fire';

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const countryText = (field: string) => countriesOf(field).map((n) => DISPLAY[n] ?? n).join(' / ');
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const R2 = ref(2);
const pct = (a: number, b: number) => Math.round((a / b) * 100);
const active2000 = (v: CountryVolcano) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000));
const lastText = (v: CountryVolcano) =>
  !v.last ? 'no confirmed eruption on the list' : v.continuing ? `erupting since ${startLabel(v.last)}` : `last eruption ${endLabel(v.last) === 'not recorded' ? startLabel(v.last) : endLabel(v.last)}`;
const [vy, vm, vd] = ring.versionDate.split('-').map(Number);
const VERSION_DATE = `${MONTHS[vm]} ${vd}, ${vy}`;

function figures() {
  const all = buildAllRows();
  const named = new Set(ring.regions.map((r) => r.region));
  const inRing = all.filter((v) => v.subregion !== null && named.has(v.subregion));
  const today = new Map<string, CountryVolcano[]>();
  for (const v of inRing) today.set(v.subregion as string, [...(today.get(v.subregion as string) ?? []), v]);
  const missing = ring.regions.filter((r) => !today.has(r.region));
  const nowWorld = all.filter((v) => v.continuing);
  const nowRing = inRing.filter((v) => v.continuing);
  const izu = ring.regions.find((r) => r.region === 'Izu Volcanic Arc');
  if (!izu) throw new Error('Ring of Fire page: the Izu note needs the Izu Volcanic Arc row');
  return { all, inRing, today, missing, nowWorld, nowRing, izuFaq: izu.holocene, izuToday: today.get('Izu Volcanic Arc')?.length ?? 0 };
}

export function ringMeta() {
  const { nowRing } = figures();
  const [h, of] = ring.totals.holocene;
  return {
    title: `Ring of Fire: ${h} Volcanoes Around the Pacific, Mapped`,
    description: `The Smithsonian counts ${h} of ${fmt(of)} Holocene volcanoes, ${pct(h, of)}%, in the Pacific Ring of Fire’s ${ring.regions.length} volcanic regions. ${nowRing.length} of them are erupting now. Map and region table.`,
  };
}

export default function RingRecordPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { all, inRing, today, missing, nowWorld, nowRing, izuFaq, izuToday } = figures();
  const { retrieved, gvpVersion } = sourceDates();
  const t = ring.totals;
  const [h, hOf] = t.holocene;
  const byCount = [...ring.regions].sort((a, b) => b.holocene - a.holocene || a.region.localeCompare(b.region));
  const byEruptions = [...ring.regions].sort((a, b) => b.eruptions1960 - a.eruptions1960 || a.region.localeCompare(b.region));
  const bars = (n: number): RankBar[] => byEruptions.slice(0, n).map((r) => ({ label: r.region.replace(/ Volcanic (Arc|Province)$| Volcano Group$/, ''), value: r.eruptions1960, text: fmt(r.eruptions1960) }));
  const missingCount = missing.reduce((s, r) => s + r.holocene, 0);

  const answer =
    `<strong>The Pacific Ring of Fire is the belt of volcanoes around the edges of the Pacific Ocean</strong>; the Smithsonian calls it a popular description, not a scientific term.${R1}` +
    ` By its count in the ${VERSION_DATE.replace(/ \d+,/, '')} version of its list, ${h} of the ${fmt(hOf)} volcanoes active in the past 10,000 years lie in the ring’s ${ring.regions.length} volcanic regions, ${pct(h, hOf)}%, from the Andes up to Alaska and down through Japan to New Zealand.${R1}` +
    ` ${nowRing.length} of the ${nowWorld.length} volcanoes erupting now are in those regions.${R2}`;

  const map: CountryMapPoint[] = inRing.map((v) => ({
    name: v.name,
    lat: v.lat,
    lon: v.lon,
    tier: v.continuing ? 2 : active2000(v) ? 1 : 0,
    detail: `${countryText(v.country)}; ${(v.subregion as string).replace(/ Volcanic (Arc|Province)$| Volcano Group$/, '')}; ${lastText(v)}`,
    href: v.href,
  }));

  const faq: [string, string][] = [
    ['How many volcanoes are in the Ring of Fire?', `${h} of ${fmt(hOf)} Holocene volcanoes, ${pct(h, hOf)}%, by the Smithsonian’s count in version ${ring.version} of its list (${VERSION_DATE}).`],
    ['How many Ring of Fire volcanoes are erupting now?', `${nowRing.length} of the ${nowWorld.length} volcanoes erupting now, by the eruptions today’s Smithsonian list marks as continuing.`],
    ['Why is it called the Ring of Fire?', 'The name describes the volcanoes that circle the Pacific. The Smithsonian notes that it is a popular description, older than the theory of plate tectonics, not a scientific term.'],
    ['Which part of the Ring of Fire erupts most?', `The ${byEruptions[0].region}, with ${byEruptions[0].eruptions1960} eruptions since 1960 in the Smithsonian’s table, ahead of the ${byEruptions[1].region} with ${byEruptions[1].eruptions1960}.`],
    ['Is Hawaii in the Ring of Fire?', 'No. The Smithsonian’s definition leaves out volcanoes inside the plates, such as the hotspots of Hawaii, the Galápagos and Samoa.'],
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
          { name: 'Ring of Fire', path: `/${RING_SLUG}` },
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
              <li aria-current="page">Ring of Fire</li>
            </ol>
          </nav>
          <h1 className="va-h1">The Pacific Ring of Fire</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">Volcanoes in the Ring of Fire, by the Smithsonian’s count</p>
            <p className="va-years va-years-long">
              <span className="va-yearsnum va-yearsnum-long va-yearsnum-xl" style={{ ['--va-digits' as string]: String(h).length + 0.3 }}>
                {h}
                <svg className="va-ring" viewBox="0 0 220 150" preserveAspectRatio="none" aria-hidden="true">
                  <path
                    className="va-ringpath"
                    pathLength={1}
                    d="M24 82 C14 34 78 8 128 12 C182 16 212 48 204 86 C196 126 138 144 92 140 C50 136 22 118 26 76 C30 44 60 26 96 22"
                    fill="none"
                    stroke="#c21f1f"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                </svg>
              </span>{' '}
              <span className="va-yearsunit">volcanoes</span>
            </p>
            <p className="va-hand va-note1">{pct(h, hOf)}% of the world’s</p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <RankBars items={bars(12)} title="Eruptions since 1960 in the Ring of Fire's busiest regions" />
              <RankBars items={bars(8)} title="Eruptions since 1960 in the Ring of Fire's busiest regions" small />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p
            className="va-figcap"
            dangerouslySetInnerHTML={{
              __html: `Eruptions since 1960 in the busiest regions of the ring, from the Smithsonian’s table.${R1} The ring as a whole had ${fmt(t.eruptions1960[0])} of the world’s ${fmt(t.eruptions1960[1])}, ${pct(t.eruptions1960[0], t.eruptions1960[1])}%.`,
            }}
          />
        </header>

        <div className="va-band">
          <div className="va-flowcol">
            <section className="va-where" id="va-where" aria-labelledby="va-where-h">
              <LazyCountryMap country="the Ring of Fire" points={map} canvas waitText={`Map of ${fmt(inRing.length)} volcanoes in the Ring of Fire’s regions.`} />
            </section>
          </div>
          <div className="va-flowcol">
            <section className="va-bandtext">
              <h2 id="va-where-h" className="va-h2">
                Where is the Ring of Fire?
              </h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `The ${fmt(inRing.length)} volcanoes of the ring’s regions on today’s Smithsonian list, at the positions it gives.${R2} Red: erupting now; pink: active since 2000; white: no eruption since 2000. Tap one for its country, region and last eruption.` +
                    ` The map shows all ${izuToday} volcanoes of the Izu arc; the Smithsonian counts only the ${izuFaq} on or near Honshu.${R1}` +
                    (missing.length
                      ? ` Its ${missing.map((r) => r.region).join(' and ')}, ${missingCount} volcanoes in its count, are named differently on today’s list and are not on the map.`
                      : ''),
                }}
              />
            </section>
          </div>
        </div>

        <div className="va-main">
          <section className="va-wide" id="va-regions">
            <div>
              <h2 className="va-h2">The {ring.regions.length} regions of the Ring of Fire</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `The Smithsonian’s definition follows the edge of the Pacific Ocean and leaves out spreading ridges, the hotspots inside the plates, most of the arcs between the Pacific and Philippine Sea plates, and most of Indonesia, which lies along the boundary with the Australian plate.${R1}` +
                    ` Its ${ring.regions.length} regions hold ${pct(h, hOf)}% of the world’s volcanoes and ${pct(t.active1960[0], t.active1960[1])}% of those that have erupted since 1960.${R1}`,
                }}
              />
              <p className="va-tcap" id="va-t-regions">
                The {ring.regions.length} regions, most volcanoes first: the Smithsonian’s counts ({VERSION_DATE}) and today’s list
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
                        Erupted since 1960
                      </th>
                      <th scope="col" className="va-num">
                        Eruptions since 1960
                      </th>
                      <th scope="col" className="va-num">
                        On today’s list
                      </th>
                      <th scope="col" className="va-num">
                        Erupting now
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {byCount.map((r) => {
                      const now = today.get(r.region);
                      return (
                        <tr key={r.region}>
                          <td>{r.region}</td>
                          <td className="va-num">{r.holocene}</td>
                          <td className="va-num">{r.active1960}</td>
                          <td className="va-num">{fmt(r.eruptions1960)}</td>
                          <td className="va-num">{now ? now.length : 'renamed'}</td>
                          <td className="va-num">{now ? now.filter((v) => v.continuing).length : 'renamed'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">Ring of Fire</th>
                      <td className="va-num">{h}</td>
                      <td className="va-num">{t.active1960[0]}</td>
                      <td className="va-num">{fmt(t.eruptions1960[0])}</td>
                      <td className="va-num">{fmt(inRing.length)}</td>
                      <td className="va-num">{nowRing.length}</td>
                    </tr>
                    <tr>
                      <th scope="row">The whole world</th>
                      <td className="va-num">{fmt(hOf)}</td>
                      <td className="va-num">{t.active1960[1]}</td>
                      <td className="va-num">{fmt(t.eruptions1960[1])}</td>
                      <td className="va-num">{fmt(all.length)}</td>
                      <td className="va-num">{nowWorld.length}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `First three columns: the Smithsonian’s Ring of Fire table, version ${ring.version} of its list (${VERSION_DATE}).${R1} Last two: Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}, counted by the same region names.${R2} The two versions differ: regions gain and lose volcanoes as the list is revised, and “renamed” marks a region with no volcano under that name today.`,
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
                  <a href={ring.url} rel="noopener">
                    What volcanoes and volcanic regions form the “Pacific Ring of Fire”?
                  </a>{' '}
                  Figures from Volcanoes of the World, v. {ring.version}, {VERSION_DATE}.
                </li>
                <li id="va-src-2">
                  Global Volcanism Program, Smithsonian Institution.{' '}
                  <a href={GVP_SEARCH} rel="noopener">
                    Volcanoes of the World, v. {gvpVersion}: volcano list and eruption records
                  </a>
                  .
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>In the ring:</strong> a volcano whose volcanic region on today’s list has a name in the Smithsonian’s Ring of Fire table.
                </li>
                <li>
                  <strong>Erupting now:</strong> an eruption today’s list marks as continuing.
                </li>
                <li>
                  <strong>Shares:</strong> the Smithsonian’s ring figure divided by its world figure, rounded.
                </li>
              </ul>
            </div>
            <p className="va-srcline">
              Ring of Fire table read {longDate(ring.retrieved.split('-').map(Number) as [number, number, number])}; Smithsonian data retrieved {longDate(retrieved)}.
            </p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">
              More to explore
            </h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  <li>
                    <Link href="/map">Volcano map of the world</Link>
                  </li>
                  <li>
                    <Link href="/active-volcanoes">Volcanoes erupting now</Link>
                  </li>
                  <li>
                    <Link href={countryHref('Japan') ?? '/countries'}>Volcanoes in Japan</Link>
                  </li>
                  <li>
                    <Link href={countryHref('Indonesia') ?? '/countries'}>Volcanoes in Indonesia</Link>
                  </li>
                  <li>
                    <Link href="/countries">Volcanoes by country</Link>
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
