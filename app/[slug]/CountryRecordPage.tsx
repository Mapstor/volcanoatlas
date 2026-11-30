import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import { CountryStrip } from '@/components/country/CountryStrip';
import LazyCountryMap from '@/components/country/LazyCountryMap';
import type { CountryMapPoint } from '@/components/country/CountryMap';
import { FROM_YEAR, type CountryData, type CountryVolcano } from '@/lib/countryRecord';
import { endLabel, feet, fmt, longDate, MONTHS, startLabel, type Eruption } from '@/lib/eruptions';
import { resolveInternalPath } from '@/lib/routes';
import { SITE_URL } from '@/lib/site';

/**
 * A rebuilt country page, in the look of the rebuilt volcano pages (record.css, DESIGN.md). Every number is read or
 * calculated from data/sources/ through lib/countryRecord.ts; the words around the numbers are written here once.
 */

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const NOAA_SEARCH = 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-search';
const NOAA_EVENT = 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-more-info/';

/** Country names that take an article in running text. */
export const withArticle = (country: string) =>
  /^(Philippines|United States|United Kingdom|Solomon Islands|Netherlands|Comoros|Maldives|Marshall Islands)$/.test(country) ? `the ${country}` : country;

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const words = (n: number) => (n <= 10 ? NUMBER_WORDS[n] : fmt(n));
const Words = (n: number) => {
  const w = words(n);
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const height = (m: number) => (m < 0 ? `${fmt(Math.round(feet(-m)))} ft (${fmt(-m)} m) below sea level` : `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`);
const list = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** "since July 2005" style start of a continuing eruption, as precise as the record gives it. */
const sinceText = (e: Eruption) => startLabel(e);
/** "on Oct 1, 2026" for a date with a day, "in 1855" or "in May 1554" for one without. */
const onDate = (e: Eruption) => {
  const label = startLabel(e);
  return /^(about )?[A-Z][a-z]{2} \d{1,2}, /.test(label) ? `on ${label}` : `in ${label}`;
};

function lastText(v: CountryVolcano): string {
  if (!v.last) return 'none on record';
  if (v.continuing && v.last.emod === '>') return `erupting since ${startLabel(v.last)}`;
  const end = endLabel(v.last);
  const start = startLabel(v.last);
  return end === 'not recorded' || end === start ? start : `${start} to ${end}`;
}

/** Meta title and description, from the numbers alone. */
export function countryMeta(data: CountryData): { title: string; description: string } {
  const where = withArticle(data.name);
  const n = data.volcanoes.length;
  const erupting = data.erupting.length;
  const title = erupting > 0 ? `Volcanoes in ${where}: ${n} on Record, ${erupting} Erupting Now` : `Volcanoes in ${where}: All ${n}, With Map and Eruptions`;
  const parts = [
    `${where.charAt(0).toUpperCase() + where.slice(1)} has ${n} volcanoes on the Smithsonian’s list`,
    erupting > 0 ? `, ${erupting} erupting now` : '',
    `. Map, every volcano’s last eruption and ${fmt(data.recentCount)} eruptions since ${FROM_YEAR}.`,
  ];
  return { title: title.length <= 60 ? title : `Volcanoes in ${where}: Map and Eruptions`, description: parts.join('') };
}

export default function CountryRecordPage({ data, slug }: { data: CountryData; slug: string }) {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });

  const name = data.name;
  const where = withArticle(name);
  const Where = where.charAt(0).toUpperCase() + where.slice(1);
  const path = `/${slug}`;
  const n = data.volcanoes.length;
  const retrievedMonth = `${MONTHS[data.retrieved[1]]} ${data.retrieved[0]}`;
  const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
  const R1 = ref(1);
  const R2 = ref(2);
  const link = (v: CountryVolcano) => (v.href ? `<a href="${v.href}">${v.name}</a>` : v.name);
  const vei = resolveInternalPath('/volcanic-explosivity-index');

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Countries', path: '/countries' },
    { name, path },
  ];

  // the headline: how many volcanoes, and the note says how many are erupting now
  const eruptingNames = data.erupting.map((v) => v.name);
  const note = data.erupting.length > 0 ? `${data.erupting.length} erupting now` : 'none erupting now';
  const sharedNote =
    data.sharedCount > 0
      ? ` ${Words(data.sharedCount)} of them ${data.sharedCount === 1 ? 'is' : 'are'} on a border and listed for a neighbor too.`
      : '';

  const answerParts = [
    `<strong>${Where} has ${n} volcanoes on the Smithsonian’s list</strong> of volcanoes active in the past 10,000 years.${R1}${sharedNote}`,
    data.erupting.length > 0
      ? ` ${Words(data.erupting.length)} ${data.erupting.length === 1 ? 'is' : 'are'} erupting by the list: ${list(data.erupting.map(link))}.${R1}`
      : ` None is erupting by the list.${R1}`,
    data.newest && !data.newest.volcano.continuing
      ? ` The newest eruption on it began at ${link(data.newest.volcano)} ${onDate(data.newest.eruption)}.${R1}`
      : '',
    data.tallest?.elevation ? ` The tallest is ${link(data.tallest)}, ${height(data.tallest.elevation)}.${R1}` : '',
  ];

  // the strip: volcanoes with an eruption since FROM_YEAR, newest first; at most 24 rows on a wide screen, 14 on a phone
  const active = data.volcanoes
    .filter((v) => v.recent.length > 0)
    .sort((a, b) => {
      const la = a.recent[a.recent.length - 1];
      const lb = b.recent[b.recent.length - 1];
      return lb.sy * 10000 + (lb.sm || 0) * 100 + (lb.sd || 0) - (la.sy * 10000 + (la.sm || 0) * 100 + (la.sd || 0));
    });
  const wideRows = active.slice(0, 24);
  const smallRows = active.slice(0, 14);
  const stripCaption =
    active.length === 0
      ? `No volcano in ${where} has a confirmed eruption since ${FROM_YEAR} on the Smithsonian’s list.${R1}`
      : `Drawn from the Smithsonian’s eruption dates, not an instrument record.${R1} Each bar is one confirmed eruption since ${FROM_YEAR}, from its start to its end; a red bar is still going on the list. ` +
        (active.length > wideRows.length
          ? `The ${wideRows.length} volcanoes whose latest eruption is newest are shown (${smallRows.length} on a phone); all ${active.length} with an eruption since ${FROM_YEAR} are in the table below.`
          : `Every volcano with an eruption since ${FROM_YEAR} is shown${active.length > smallRows.length ? ` (the ${smallRows.length} newest on a phone)` : ''}.`);

  // key facts
  const facts: [string, string][] = [];
  facts.push(['Volcanoes on the list', `${n}${data.sharedCount ? ` (${data.sharedCount} shared with a neighbor)` : ''}`]);
  facts.push(['Erupting now', data.erupting.length ? `${data.erupting.length}: ${list(eruptingNames)}` : 'none']);
  facts.push(['Active at any time since 2000', String(data.since2000.length)]);
  facts.push([`Eruptions since ${FROM_YEAR}`, fmt(data.recentCount)]);
  if (data.busiest) facts.push([`Most eruptions since ${FROM_YEAR}`, `${data.busiest.name} (${data.busiest.recent.length})`]);
  facts.push(['With an eruption on record', `${data.withEruptions.length} of ${n}`]);
  if (data.tallest?.elevation) facts.push(['Tallest', `${data.tallest.name}, ${height(data.tallest.elevation)}`]);
  facts.push(['Significant eruptions (NOAA)', data.noaaEvents ? `${data.noaaEvents}, with ${fmt(data.noaaDeaths)} deaths counted` : 'none']);

  const points: CountryMapPoint[] = data.volcanoes.map((v) => ({
    name: v.name,
    lat: v.lat,
    lon: v.lon,
    tier: v.continuing ? 2 : data.since2000.includes(v) ? 1 : 0,
    detail: `${v.elevation !== null ? `${height(v.elevation)}, ` : ''}last eruption: ${lastText(v)}`,
    href: v.href,
  }));

  // NOAA's deadliest events in the country
  const deadly = data.volcanoes
    .flatMap((v) => v.noaa.filter((e) => e.deaths > 0).map((event) => ({ v, event })))
    .sort((a, b) => b.event.deaths - a.event.deaths)
    .slice(0, 10);
  const noaaDate = (e: { y: number; m: number; d: number }) =>
    e.m && e.d ? longDate([e.y, e.m, e.d]) : e.m ? `${MONTHS[e.m]} ${e.y < 0 ? `${-e.y} BCE` : e.y}` : e.y < 0 ? `${-e.y} BCE` : String(e.y);

  const faq: [string, string][] = [
    [`How many volcanoes are in ${where}?`, `${n}, on the Smithsonian’s list of volcanoes active in the past 10,000 years${data.sharedCount ? `, ${data.sharedCount} of them on a border with a neighbor` : ''}.`],
    [
      `Are any volcanoes in ${where} erupting now?`,
      data.erupting.length ? `Yes: ${list(eruptingNames)}, by the Smithsonian’s list.` : `None, by the Smithsonian’s list.`,
    ],
  ];
  if (data.tallest?.elevation) faq.push([`What is the tallest volcano in ${where}?`, `${data.tallest.name}, at ${height(data.tallest.elevation)}, by the Smithsonian’s record.`]);
  if (data.newest)
    faq.push([
      `When was the last volcanic eruption in ${where}?`,
      data.newest.volcano.continuing
        ? `${data.newest.volcano.name} has been erupting since ${sinceText(data.newest.eruption)}, by the Smithsonian’s list.`
        : `The newest eruption on the Smithsonian’s list began at ${data.newest.volcano.name} ${onDate(data.newest.eruption)}.`,
    ]);

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
  };
  const datasetLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Volcanoes in ${where}`,
    url: `${SITE_URL}${path}`,
    numberOfItems: n,
    itemListElement: data.volcanoes
      .filter((v) => v.href)
      .map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${SITE_URL}${v.href}` })),
  };

  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={faqLd} />
      <JsonLd data={datasetLd} />
      <article className="va-page">
        <header className="va-hero">
          <nav className="va-crumbs" aria-label="Breadcrumb">
            <ol>
              {crumbs.map((crumb, i) => (
                <li key={crumb.path} aria-current={i === crumbs.length - 1 ? 'page' : undefined}>
                  {i === crumbs.length - 1 ? crumb.name : <Link href={crumb.path}>{crumb.name}</Link>}
                </li>
              ))}
            </ol>
          </nav>
          <h1 className="va-h1">Volcanoes in {where}</h1>
          <p className="va-dataline">
            Data retrieved {longDate(data.retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>

          <div className="va-big">
            <p className="va-since">On the Smithsonian’s list</p>
            <p className={`va-years${String(n).length >= 3 ? ' va-years-long' : ''}`}>
              <span className={`va-yearsnum${String(n).length >= 3 ? ' va-yearsnum-long' : ''}`} style={{ ['--va-digits' as string]: String(n).length }}>
                {n}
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
              <span className="va-yearsunit">{n === 1 ? 'volcano' : 'volcanoes'}</span>
            </p>
            <p className="va-hand va-note1">{note}</p>
          </div>

          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answerParts.join('') }} />

          {active.length > 0 && (
            <figure className="va-strip">
              <div className="va-perf" aria-hidden="true" />
              <div className="va-stripin">
                <CountryStrip data={data} rows={wideRows} />
                <CountryStrip data={data} rows={smallRows} small />
              </div>
              <div className="va-perf" aria-hidden="true" />
            </figure>
          )}
          <p className="va-figcap" dangerouslySetInnerHTML={{ __html: stripCaption }} />
        </header>

        <div className="va-band">
          <div className="va-flowcol">
            <section className="va-where" id="va-where" aria-labelledby="va-where-h">
              <LazyCountryMap country={where} points={points} />
              <h2 id="va-where-h">Where are the volcanoes in {where}?</h2>
              <p>
                Every volcano on the Smithsonian’s list for {where}, at the position it gives.
                <span dangerouslySetInnerHTML={{ __html: R1 }} /> Red: erupting now by the list; pink: active at some time since 2000; white: not active since 2000. Tap a
                volcano for its height and last eruption.
              </p>
            </section>
          </div>
          <div className="va-flowcol">
            <section className="va-factbox" aria-labelledby="va-facts-h">
              <h2 id="va-facts-h">Volcanoes in {where}: key facts</h2>
              <dl className="va-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="va-csrc" dangerouslySetInnerHTML={{ __html: `Sources: Smithsonian Global Volcanism Program;${R1} NOAA for significant eruptions.${R2}` }} />
            </section>
          </div>
        </div>

        <div className="va-main">
          <section className="va-wide" id="va-all">
            <div>
              <h2 className="va-h2">Every volcano in {where} on the list</h2>
              <p className="va-tcap" id="va-t-all">
                The {n} volcanoes the Smithsonian lists for {where}, A to Z
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-all" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-all">
                  <thead>
                    <tr>
                      <th scope="col">Volcano</th>
                      <th scope="col">Type</th>
                      <th scope="col" className="va-num">Summit</th>
                      <th scope="col">Last eruption</th>
                      <th scope="col" className="va-num">Since {FROM_YEAR}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.volcanoes.map((v) => (
                      <tr key={v.vn}>
                        <td>
                          {v.href ? <Link href={v.href}>{v.name}</Link> : v.name}
                          {v.shared ? <small> ({v.shared})</small> : null}
                        </td>
                        <td>{v.type ?? 'not given'}</td>
                        <td className="va-num">{v.elevation !== null ? height(v.elevation) : 'not given'}</td>
                        <td className="va-when">{lastText(v)}</td>
                        <td className="va-num">{v.recent.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${data.gvpVersion}, retrieved ${retrievedMonth}.${R1} Only confirmed eruptions are counted. A volcano on a border shows the Smithsonian’s full country name in brackets. Summit heights are the Smithsonian’s; feet are converted and rounded. “Or earlier” and “or later” are the Smithsonian’s limits on a date.`,
                }}
              />
            </div>
          </section>

          {deadly.length > 0 && (
            <section className="va-sec-block" id="va-deadly">
              <div className="va-col">
                <h2 className="va-h2">Which eruptions in {where} killed the most people?</h2>
                <p
                  dangerouslySetInnerHTML={{
                    __html: `NOAA’s database of significant eruptions has ${data.noaaEvents} entr${data.noaaEvents === 1 ? 'y' : 'ies'} for volcanoes in ${where}, with ${fmt(data.noaaDeaths)} deaths counted in all.${R2} The deadliest, by NOAA’s count, is that of ${link(data.deadliest!.volcano)} in ${noaaDate(data.deadliest!.event)}, with ${fmt(data.deadliest!.event.deaths)} deaths.${R2}`,
                  }}
                />
                <p className="va-tcap" id="va-t-deadly">
                  {deadly.length === 1 ? `The one eruption in ${where} with deaths counted by NOAA` : `The ${deadly.length} eruptions in ${where} with the most deaths counted by NOAA`}
                </p>
                <div className="va-scroll" role="region" aria-labelledby="va-t-deadly" tabIndex={0}>
                  <table className="va-table" aria-labelledby="va-t-deadly">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Volcano</th>
                        <th scope="col" className="va-num">VEI</th>
                        <th scope="col" className="va-num">Deaths</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deadly.map(({ v, event }) => (
                        <tr key={event.id}>
                          <td>
                            <a href={`${NOAA_EVENT}${event.id}`} rel="noopener">
                              {noaaDate(event)}
                            </a>
                          </td>
                          <td>{v.href ? <Link href={v.href}>{v.name}</Link> : v.name}</td>
                          <td className="va-num">{event.vei ?? 'not given'}</td>
                          <td className="va-num">{fmt(event.deaths)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p
                  className="va-srcline"
                  dangerouslySetInnerHTML={{
                    __html: `Source: NOAA NCEI/WDS Global Significant Volcanic Eruptions Database, retrieved ${retrievedMonth}.${R2} Its totals count deaths from the eruption and from indirect causes that followed it, such as famine and disease. Each date opens NOAA’s page for that event. VEI is the ${vei ? `<a href="${vei}">Volcanic Explosivity Index</a>` : 'Volcanic Explosivity Index'}.`,
                  }}
                />
              </div>
            </section>
          )}

          <section className="va-wide" id="va-faq">
            <h2 className="va-h2">Volcanoes in {where}: questions and answers</h2>
            <div className="va-faqgrid">
              {faq.map(([question, answer]) => (
                <div className="va-qa" key={question}>
                  <h3>{question}</h3>
                  <p>{answer}</p>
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
                    Volcanoes of the World, v. {data.gvpVersion}: volcano list and eruption records
                  </a>
                  .
                </li>
                <li id="va-src-2">
                  NOAA National Centers for Environmental Information.{' '}
                  <a href={NOAA_SEARCH} rel="noopener">
                    NCEI/WDS Global Significant Volcanic Eruptions Database
                  </a>
                  .
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>Which volcanoes count:</strong> every volcano the Smithsonian lists under {name}, alone or as one of the countries of a
                  shared border. A volcano it lists as claimed or administered by another country counts for the first country it names only.
                </li>
                <li>
                  <strong>Erupting now:</strong> an eruption the Smithsonian’s list marks as continuing.
                </li>
                <li>
                  <strong>Eruptions since {FROM_YEAR}:</strong> confirmed eruptions on the list that started in or after {FROM_YEAR}, all volcanoes
                  together.
                </li>
                <li>Feet are converted from the Smithsonian’s heights in meters and rounded.</li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian and NOAA data retrieved {longDate(data.retrieved)}.</p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">More volcanoes</h2>
            <div className="va-relgrid">
              <div>
                <h3>Around the world</h3>
                <ul>
                  <li>
                    <Link href="/countries">Volcanoes by country</Link>
                  </li>
                  {['/latest-eruptions', '/map'].map((href) => {
                    const real = resolveInternalPath(href);
                    return real ? (
                      <li key={href}>
                        <Link href={real}>{href === '/map' ? 'World volcano map' : 'Latest weekly eruption reports'}</Link>
                      </li>
                    ) : null;
                  })}
                </ul>
              </div>
            </div>
          </nav>
        </div>
      </article>
    </>
  );
}
