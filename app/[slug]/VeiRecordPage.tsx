import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import { RankBars, type RankBar } from '@/components/country/CountriesBars';
import LazyCountryMap from '@/components/country/LazyCountryMap';
import type { CountryMapPoint } from '@/components/country/CountryMap';
import { buildAllRows, countriesOf, NOT_COUNTRIES, type CountryVolcano } from '@/lib/countryRecord';
import { fmt, getEruptions, longDate, MONTHS, sourceDates, startLabel, type Eruption } from '@/lib/eruptions';
import { countryHref } from '@/lib/routes';

/**
 * The Volcanic Explosivity Index page, in the look of the rebuilt volcano pages. The scale's volumes come from the USGS
 * description (source 2); every count and example is read from the Smithsonian's eruption list in data/sources/.
 */

export const VEI_SLUG = 'volcanic-explosivity-index';

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const USGS_VEI = 'https://www.usgs.gov/observatories/yvo/news/volcanic-explosivity-index-a-tool-comparing-sizes-explosive-volcanic';
const PAPER = 'https://doi.org/10.1029/JC087iC02p01231';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const countryText = (field: string) => countriesOf(field).map((n) => DISPLAY[n] ?? n).join(' / ');
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const R2 = ref(2);

/** The lower edge of each VEI step in cubic meters, from the USGS description: under 10,000 m³ for VEI 0, VEI 1 two powers of ten wide, then ten times per step. */
const LOWER_M3 = [0, 1e4, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12];
const sig2 = (x: number) => Number(x.toPrecision(2));
/** A volume in US units first (cubic feet below a hundredth of a cubic mile, cubic miles above), metric in brackets. */
function volume(m3: number): string {
  const metric = m3 >= 1e9 ? `${fmt(m3 / 1e9)} km³` : m3 >= 1e7 ? `${m3 / 1e9} km³` : `${fmt(m3)} m³`;
  const cuMi = m3 * 2.39913e-10;
  const mi = sig2(cuMi);
  const us = cuMi >= 0.001 ? `${mi >= 1 ? fmt(mi) : String(mi)} cubic miles` : sig2(m3 * 35.3147) >= 1e6 ? `${fmt(sig2(m3 * 35.3147) / 1e6)} million cu ft` : `${fmt(sig2(m3 * 35.3147))} cu ft`;
  return `${us} (${metric})`;
}
const startKey = (e: Eruption) => e.sy * 10000 + (e.sm || 0) * 100 + (e.sd || 0);

interface Rated {
  v: CountryVolcano;
  e: Eruption;
}

function figures() {
  const rows = buildAllRows();
  const rated: Rated[] = [];
  let confirmed = 0;
  for (const v of rows)
    for (const e of getEruptions(v.vn)) {
      if (!e.confirmed) continue;
      confirmed += 1;
      if (e.vei !== null) rated.push({ v, e });
    }
  const levels = LOWER_M3.map((_, vei) => {
    const at = rated.filter((r) => r.e.vei === vei).sort((a, b) => startKey(b.e) - startKey(a.e));
    return { vei, count: at.length, newest: at[0] ?? null };
  });
  const largest = rated.filter((r) => (r.e.vei as number) >= 6).sort((a, b) => (b.e.vei as number) - (a.e.vei as number) || startKey(b.e) - startKey(a.e));
  const since1900Big = rated.filter((r) => (r.e.vei as number) >= 4 && r.e.sy >= 1900).length;
  /** An eruption the page names in its answers: the build stops if the list no longer rates it. */
  const find = (name: string, year: number) => {
    const hit = rated.find((r) => r.v.name === name && r.e.sy === year);
    if (!hit) throw new Error(`VEI page: no rated ${year} eruption of ${name} on the Smithsonian's list`);
    return hit;
  };
  const helens = find('St. Helens', 1980);
  const pinatubo = find('Pinatubo', 1991);
  if (pinatubo.e.vei !== (helens.e.vei as number) + 1) throw new Error('VEI page: the scale paragraph needs Pinatubo 1991 one level above St. Helens 1980');
  return { rated, confirmed, levels, largest, since1900Big, helens, pinatubo };
}

export function veiMeta() {
  const { rated, levels } = figures();
  return {
    title: 'Volcanic Explosivity Index (VEI): The Scale From 0 to 8',
    description: `The VEI rates eruptions 0 to 8 by the volume they throw out, each step ten times the last. ${fmt(rated.length)} eruptions on the Smithsonian’s list are rated; ${levels[7].count} reach VEI 7.`,
  };
}

export default function VeiRecordPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { rated, confirmed, levels, largest, since1900Big, helens, pinatubo } = figures();
  const { retrieved, gvpVersion } = sourceDates();
  const top = levels.reduce((a, b) => (b.count > a.count ? b : a));
  const share = Math.round((top.count / rated.length) * 100);
  const seven = levels[7];
  const vlink = (v: CountryVolcano) => (v.href ? `<a href="${v.href}">${v.name}</a>` : v.name);
  const vName = (v: CountryVolcano) => (v.href ? <Link href={v.href}>{v.name}</Link> : v.name);
  const cName = (v: CountryVolcano) =>
    countriesOf(v.country).map((n, i) => {
      const href = NOT_COUNTRIES.includes(n) ? null : countryHref(n);
      const text = DISPLAY[n] ?? n;
      return (
        <span key={n}>
          {i > 0 ? ' / ' : ''}
          {href ? <Link href={href}>{text}</Link> : text}
        </span>
      );
    });

  const answer =
    `<strong>The Volcanic Explosivity Index (VEI) rates an explosive eruption from 0 to 8 by how much ash and rock it throws out.</strong>` +
    ` VEI 0 is under ${volume(1e4)}; VEI 8 is ${volume(1e12)} or more, and above VEI 1 each step is ten times the volume of the one below.${R2}` +
    ` Of the ${fmt(rated.length)} eruptions the Smithsonian has rated, ${fmt(top.count)} are VEI ${top.vei}, the most common size; ${seven.count} reach VEI 7 and ${levels[8].count === 0 ? 'none' : levels[8].count} VEI 8.${R1}`;

  const bars = (): RankBar[] =>
    levels.slice(0, 8).map((l) => ({ label: `VEI ${l.vei}`, value: l.count, text: fmt(l.count) }));

  const byVolcano = new Map<number, Rated[]>();
  for (const r of largest) byVolcano.set(r.v.vn, [...(byVolcano.get(r.v.vn) ?? []), r]);
  const map: CountryMapPoint[] = [...byVolcano.values()].map((list) => {
    const v = list[0].v;
    return {
      name: v.name,
      lat: v.lat,
      lon: v.lon,
      tier: list.some((r) => r.e.vei === 7) ? 2 : 1,
      detail: `${countryText(v.country)}; ${list.map((r) => `VEI ${r.e.vei}, began ${startLabel(r.e)}`).join('; ')}`,
      href: v.href,
    };
  });

  const faq: [string, string][] = [
    ['What does VEI stand for?', 'Volcanic Explosivity Index, the scale Chris Newhall and Stephen Self proposed in 1982 to compare the size of explosive eruptions.'],
    ['What is the highest VEI on record?', `On the Smithsonian’s list, VEI 7: ${seven.count} eruptions, the newest at ${seven.newest!.v.name}, which began ${startLabel(seven.newest!.e)}. None is rated VEI 8.`],
    ['What VEI was Mount St. Helens in 1980?', `VEI ${helens.e.vei}, by the Smithsonian’s list.`],
    ['What VEI was Pinatubo in 1991?', `VEI ${pinatubo.e.vei}, by the Smithsonian’s list: ten times the volume of a VEI ${(pinatubo.e.vei as number) - 1} eruption.`],
    ['How often are there VEI 4 or larger eruptions?', `The Smithsonian’s list has ${since1900Big} confirmed eruptions of VEI 4 or more that began in or after 1900.`],
    ['Is the VEI scale logarithmic?', 'Above VEI 1, yes: each step is ten times the volume of the one below. VEI 1 spans a hundredfold range of volumes.'],
  ];
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const bigNumber = fmt(rated.length);

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: 'Home', path: '/' },
          { name: 'Volcanic Explosivity Index', path: `/${VEI_SLUG}` },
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
              <li aria-current="page">Volcanic Explosivity Index</li>
            </ol>
          </nav>
          <h1 className="va-h1">Volcanic Explosivity Index (VEI)</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">Eruptions with a VEI on the Smithsonian’s list</p>
            <p className="va-years va-years-long">
              <span className="va-yearsnum va-yearsnum-long va-yearsnum-xl" style={{ ['--va-digits' as string]: bigNumber.replace(/[^0-9]/g, '').length + 0.3 }}>
                {bigNumber}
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
              <span className="va-yearsunit">eruptions</span>
            </p>
            <p className="va-hand va-note1">
              {share}% of them VEI {top.vei}
            </p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <RankBars items={bars()} title="Eruptions on the Smithsonian's list at each VEI level" />
              <RankBars items={bars()} title="Eruptions on the Smithsonian's list at each VEI level" small />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p
            className="va-figcap"
            dangerouslySetInnerHTML={{
              __html: `Confirmed eruptions on the Smithsonian’s list at each VEI level.${R1} Another ${fmt(confirmed - rated.length)} confirmed eruptions have no VEI, and none is rated VEI 8.`,
            }}
          />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-scale">
            <div>
              <h2 className="va-h2">The VEI scale, level by level</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `The VEI rests mainly on the volume of ash and rock an eruption throws out; the height of its cloud and how long it lasts also count, so a long, slow eruption can be rated below its volume.${R2}` +
                    ` Each level is ten times the volume of the one below, except VEI 1, which spans a hundredfold range.${R2}` +
                    ` A VEI ${helens.e.vei} eruption such as ${vlink(helens.v)} in 1980 throws out about ten times what a VEI ${(helens.e.vei as number) - 1} does, and a tenth of a VEI ${(helens.e.vei as number) + 1} such as ${vlink(pinatubo.v)} in 1991.${R1}`,
                }}
              />
              <p className="va-tcap" id="va-t-scale">
                Each VEI level, the volume where it starts and how many eruptions on the Smithsonian’s list it holds
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-scale" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-scale">
                  <thead>
                    <tr>
                      <th scope="col" className="va-num">
                        VEI
                      </th>
                      <th scope="col">Volume thrown out</th>
                      <th scope="col" className="va-num">
                        Eruptions on the list
                      </th>
                      <th scope="col">Newest on the list</th>
                    </tr>
                  </thead>
                  <tbody>
                    {levels.map((l) => (
                      <tr key={l.vei}>
                        <td className="va-num">{l.vei}</td>
                        <td>{l.vei === 0 ? `under ${volume(1e4)}` : `${volume(LOWER_M3[l.vei])} or more`}</td>
                        <td className="va-num">{fmt(l.count)}</td>
                        <td>
                          {l.newest ? (
                            <>
                              {vName(l.newest.v)}, began {startLabel(l.newest.e)}
                            </>
                          ) : (
                            'none on the list'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Volumes: USGS.${R2} Counts and examples: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} Volumes are the lower edge of each level, converted and rounded; the newest eruption is the one that began last.`,
                }}
              />
            </div>
          </section>
        </div>

        <div className="va-band">
          <div className="va-flowcol">
            <section className="va-where" id="va-where" aria-labelledby="va-where-h">
              <LazyCountryMap country="the world" points={map} waitText={`Map of the ${byVolcano.size} volcanoes with a VEI 6 or VEI 7 eruption on the Smithsonian’s list.`} />
            </section>
          </div>
          <div className="va-flowcol">
            <section className="va-bandtext">
              <h2 id="va-where-h" className="va-h2">
                Where were the largest eruptions?
              </h2>
              <p
                dangerouslySetInnerHTML={{
                  __html: `The ${byVolcano.size} volcanoes with a VEI 6 or VEI 7 eruption on the Smithsonian’s list, at the positions it gives.${R1} Red: VEI 7; pink: VEI 6. Tap one for its eruptions.`,
                }}
              />
            </section>
          </div>
        </div>

        <div className="va-main">
          <section className="va-wide" id="va-largest">
            <div>
              <h2 className="va-h2">Every VEI 6 and VEI 7 eruption on the list</h2>
              <p className="va-tcap" id="va-t-largest">
                The {largest.length} largest eruptions on the Smithsonian’s list, VEI 7 first, newest first within each level
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-largest" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-largest">
                  <thead>
                    <tr>
                      <th scope="col" className="va-num">
                        VEI
                      </th>
                      <th scope="col">Volcano</th>
                      <th scope="col">Country</th>
                      <th scope="col">Began</th>
                    </tr>
                  </thead>
                  <tbody>
                    {largest.map((r) => (
                      <tr key={`${r.v.vn}-${r.e.n}`}>
                        <td className="va-num">{r.e.vei}</td>
                        <td>{vName(r.v)}</td>
                        <td>{cName(r.v)}</td>
                        <td>{startLabel(r.e)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} “Began” is the start the list gives for the whole eruption, which can come years before its largest blast. Dates before written records come from dating the deposits, with the margin the list gives.`,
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
                <li id="va-src-2">
                  U.S. Geological Survey, Yellowstone Volcano Observatory.{' '}
                  <a href={USGS_VEI} rel="noopener">
                    The Volcanic Explosivity Index: a tool for comparing the sizes of explosive volcanic eruptions
                  </a>
                  , December 26, 2022.
                </li>
                <li id="va-src-3">
                  Newhall, C.G., and Self, S., 1982.{' '}
                  <a href={PAPER} rel="noopener">
                    The volcanic explosivity index (VEI): an estimate of explosive magnitude for historical volcanism
                  </a>
                  . Journal of Geophysical Research 87 (C2), 1231–1238. The paper that set out the scale.
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>Volumes:</strong> under 10,000 m³ for VEI 0, a hundredfold range for VEI 1, then ten times more for each level, as USGS describes the
                  scale; converted to cubic feet or cubic miles and rounded to two figures.
                </li>
                <li>
                  <strong>Counts:</strong> confirmed eruptions on the Smithsonian’s list, at the VEI it gives each one.
                </li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian data retrieved {longDate(retrieved)}.</p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">
              More to explore
            </h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  <li>
                    <Link href="/deadliest-eruptions">Deadliest volcanic eruptions</Link>
                  </li>
                  <li>
                    <Link href="/most-active-volcanoes">Most active volcanoes</Link>
                  </li>
                  <li>
                    <Link href="/active-volcanoes">Volcanoes erupting now</Link>
                  </li>
                  <li>
                    <Link href="/map">Volcano map of the world</Link>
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
