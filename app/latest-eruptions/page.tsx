import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import LazyCountryMap from '@/components/country/LazyCountryMap';
import type { CountryMapPoint } from '@/components/country/CountryMap';
import { buildAllRows, countriesOf, type CountryVolcano } from '@/lib/countryRecord';
import { getEruptions, longDate, MONTHS, sourceDates, startLabel, type Eruption } from '@/lib/eruptions';
import { volcanoHref } from '@/lib/routes';
import { pageMeta } from '@/lib/site';
import { getAllRecentActivity } from '@/lib/volcanoAPIs';
import { formatPeriod, STALE_AFTER_DAYS } from '@/lib/weekly';

/**
 * Latest eruptions, in the look of the rebuilt volcano pages: this week's Smithsonian / USGS report (its headings and
 * links only; the report text stays on the Smithsonian's site), the USGS's raised alert levels for US volcanoes, and the
 * newest eruptions on the Smithsonian's list. Rebuilt at most once an hour from the two feeds.
 */

export const revalidate = 3600;

const WEEKLY_PAGE = 'https://volcano.si.edu/reports_weekly.cfm';
const HANS = 'https://volcanoes.usgs.gov/hans-public/';
const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const countryText = (field: string) => countriesOf(field).map((n) => DISPLAY[n] ?? n).join(' / ');
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const R2 = ref(2);
const R3 = ref(3);
const startKey = (e: Eruption) => e.sy * 10000 + (e.sm || 0) * 100 + (e.sd || 0);
const utcDay = (s: string) => {
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? `${s.replace(' ', 'T')}Z` : s);
  return Number.isNaN(d.getTime()) ? null : `${MONTHS[d.getUTCMonth() + 1]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
};
const isNew = (section: string | undefined) => !!section && /new/i.test(section);

async function figures() {
  const { usVolcanoes, globalReports } = await getAllRecentActivity();
  const rows = buildAllRows();
  const byNumber = new Map(rows.map((v) => [v.vn, v]));
  const reports = globalReports.map((r) => {
    const v = r.volcano_number ? byNumber.get(r.volcano_number) ?? null : null;
    return { ...r, v, href: v?.href ?? volcanoHref(r.volcano_name) };
  });
  const times = globalReports.map((r) => Date.parse(r.pubDate)).filter((t) => !Number.isNaN(t));
  const published = times.length ? new Date(Math.max(...times)) : null;
  const stale = published ? (Date.now() - published.getTime()) / 86_400_000 > STALE_AFTER_DAYS : true;
  const counts = new Map<string, number>();
  for (const r of globalReports) if (r.date_range) counts.set(r.date_range, (counts.get(r.date_range) ?? 0) + 1);
  const range = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const period = range ? formatPeriod(range) : null;
  const order = ['RED', 'ORANGE', 'YELLOW', 'GREEN'];
  const us = [...usVolcanoes].sort((a, b) => order.indexOf(a.color_code) - order.indexOf(b.color_code) || a.volcano_name.localeCompare(b.volcano_name));
  const starts: { v: CountryVolcano; e: Eruption }[] = [];
  for (const v of rows) for (const e of getEruptions(v.vn)) if (e.confirmed) starts.push({ v, e });
  starts.sort((a, b) => startKey(b.e) - startKey(a.e));
  return { reports, published, stale, period, us, newest: starts.slice(0, 12), now: rows.filter((v) => v.continuing) };
}

export async function generateMetadata() {
  const { reports, period } = await figures();
  return pageMeta({
    title: 'Latest Volcanic Eruptions This Week: Report, Map and Alerts',
    description: reports.length
      ? `${reports.length} volcanoes in the Smithsonian / USGS weekly activity report${period ? ` for ${period.long}` : ''}, on a map, plus USGS alert levels for US volcanoes and the newest eruptions on record.`
      : 'The Smithsonian / USGS weekly volcanic activity report on a map, USGS alert levels for US volcanoes and the newest eruptions on record.',
    path: '/latest-eruptions',
  });
}

export default async function LatestEruptionsPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { reports, published, stale, period, us, newest, now } = await figures();
  const { retrieved, gvpVersion } = sourceDates();
  const fresh = newest.filter((x) => isNew(reports.find((r) => r.v?.vn === x.v.vn)?.section));
  const newCount = reports.filter((r) => isNew(r.section)).length;
  const countries = new Set(reports.map((r) => r.country)).size;
  const raised = us.filter((u) => u.color_code !== 'GREEN');
  const big = reports.length ? String(reports.length) : String(now.length);
  const vlink = (name: string, href: string | null) => (href ? `<a href="${href}">${name}</a>` : name);

  const answer = reports.length
    ? `<strong>This week’s Smithsonian / USGS Weekly Volcanic Activity Report${period ? `, for ${period.long},` : ''} covers ${reports.length} volcanoes in ${countries} ${countries === 1 ? 'country' : 'countries'}, ${newCount} of them with new activity.</strong>${R1}` +
      (stale && published ? ` The newest report was published on ${utcDay(published.toISOString())}, more than ${STALE_AFTER_DAYS} days ago.${R1}` : '') +
      ` The Smithsonian’s list counts ${now.length} eruptions going on now${R2}, and in the United States the USGS has ${raised.length} ${raised.length === 1 ? 'volcano' : 'volcanoes'} above normal.${R3}`
    : `<strong>The Smithsonian’s list counts ${now.length} eruptions going on now.</strong>${R2} This week’s Smithsonian / USGS report could not be read at the last update; it is on the <a href="${WEEKLY_PAGE}">Smithsonian’s site</a>.`;

  const map: CountryMapPoint[] = reports
    .map((r) => {
      const lat = typeof r.lat === 'number' ? r.lat : r.v?.lat;
      const lon = typeof r.lon === 'number' ? r.lon : r.v?.lon;
      if (typeof lat !== 'number' || typeof lon !== 'number') return null;
      return { name: r.volcano_name, lat, lon, tier: isNew(r.section) ? 2 : 1, detail: `${r.country}; ${r.section ? r.section.toLowerCase() : 'in this week’s report'}`, href: r.href };
    })
    .filter((p): p is CountryMapPoint => p !== null);

  const faq: [string, string][] = [
    ['How many volcanoes are erupting right now?', `${now.length}, by the eruptions the Smithsonian’s list marks as continuing. ${reports.length ? `${reports.length} volcanoes are in this week’s Smithsonian / USGS activity report.` : ''}`.trim()],
    ['Where does the weekly volcano report come from?', 'The Smithsonian’s Global Volcanism Program and the USGS Volcano Hazards Program publish it every week; each entry links to the full report on the Smithsonian’s site.'],
    ['What do the USGS alert colors mean?', 'Aviation color codes run from green (background) through yellow and orange to red; the matching ground-based alert levels run from normal through advisory and watch to warning.'],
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
          { name: 'Latest eruptions', path: '/latest-eruptions' },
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
              <li aria-current="page">Latest eruptions</li>
            </ol>
          </nav>
          <h1 className="va-h1">Latest volcanic eruptions</h1>
          <p className="va-dataline">
            {published ? <>Weekly report published {utcDay(published.toISOString())}</> : <>Smithsonian data retrieved {longDate(retrieved)}</>}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">{reports.length ? 'Volcanoes in this week’s activity report' : 'Eruptions going on now'}</p>
            <p className="va-years va-years-long">
              <span className="va-yearsnum va-yearsnum-long va-yearsnum-xl" style={{ ['--va-digits' as string]: big.length + 0.3 }}>
                {big}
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
            {period ? <p className="va-hand va-note1">{period.short}</p> : null}
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
        </header>

        {map.length > 0 ? (
          <div className="va-band">
            <div className="va-flowcol">
              <section className="va-where" id="va-where" aria-labelledby="va-where-h">
                <LazyCountryMap country="the world" points={map} waitText={`Map of the ${map.length} volcanoes in this week’s report.`} />
              </section>
            </div>
            <div className="va-flowcol">
              <section className="va-bandtext">
                <h2 id="va-where-h" className="va-h2">
                  Where are volcanoes erupting this week?
                </h2>
                <p
                  dangerouslySetInnerHTML={{
                    __html: `The ${map.length} volcanoes in the weekly report${period ? ` for ${period.long}` : ''}.${R1} Red: new activity this week; pink: activity that continues from earlier weeks. Tap one for its country and the report’s heading.`,
                  }}
                />
              </section>
            </div>
          </div>
        ) : null}

        <div className="va-main">
          <section className="va-wide" id="va-weekly">
            <div>
              <h2 className="va-h2">This week’s activity report, volcano by volcano</h2>
              {reports.length ? (
                <>
                  <p className="va-tcap" id="va-t-weekly">
                    {reports.length} volcanoes{period ? `, ${period.long}` : ''}: new activity first
                  </p>
                  <div className="va-scroll" role="region" aria-labelledby="va-t-weekly" tabIndex={0}>
                    <table className="va-table" aria-labelledby="va-t-weekly">
                      <thead>
                        <tr>
                          <th scope="col">Volcano</th>
                          <th scope="col">Country</th>
                          <th scope="col">Report heading</th>
                          <th scope="col">Report</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...reports]
                          .sort((a, b) => Number(isNew(b.section)) - Number(isNew(a.section)) || a.volcano_name.localeCompare(b.volcano_name))
                          .map((r) => (
                            <tr key={`${r.volcano_name}-${r.link}`}>
                              <td>{r.href ? <Link href={r.href}>{r.volcano_name}</Link> : r.volcano_name}</td>
                              <td>{r.country}</td>
                              <td>{r.section ?? 'not given'}</td>
                              <td>
                                <a href={r.permalink ?? r.link} rel="noopener">
                                  Read<span className="va-sr"> the report on {r.volcano_name}</span>
                                </a>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  <p
                    className="va-srcline"
                    dangerouslySetInnerHTML={{
                      __html: `Source: Smithsonian / USGS Weekly Volcanic Activity Report${published ? `, published ${utcDay(published.toISOString())}` : ''}.${R1} The report’s own text is on the Smithsonian’s site; each “Read” link opens it.`,
                    }}
                  />
                </>
              ) : (
                <p>
                  The weekly report could not be read at the last update. It is on the <a href={WEEKLY_PAGE}>Smithsonian’s site</a>.
                </p>
              )}
            </div>
          </section>

          <section className="va-wide" id="va-us">
            <div>
              <h2 className="va-h2">US volcanoes above normal</h2>
              {us.length ? (
                <>
                  <p className="va-tcap" id="va-t-us">
                    {us.length} US {us.length === 1 ? 'volcano' : 'volcanoes'} with a raised USGS alert, highest first
                  </p>
                  <div className="va-scroll" role="region" aria-labelledby="va-t-us" tabIndex={0}>
                    <table className="va-table" aria-labelledby="va-t-us">
                      <thead>
                        <tr>
                          <th scope="col">Volcano</th>
                          <th scope="col">Aviation color</th>
                          <th scope="col">Alert level</th>
                          <th scope="col">Observatory</th>
                          <th scope="col">Latest notice</th>
                        </tr>
                      </thead>
                      <tbody>
                        {us.map((u) => {
                          const href = volcanoHref(u.volcano_name);
                          return (
                            <tr key={u.volcano_name}>
                              <td>{href ? <Link href={href}>{u.volcano_name}</Link> : u.volcano_name}</td>
                              <td>{u.color_code.charAt(0) + u.color_code.slice(1).toLowerCase()}</td>
                              <td>{u.alert_level.charAt(0) + u.alert_level.slice(1).toLowerCase()}</td>
                              <td>{u.obs_fullname}</td>
                              <td>{u.notice_url ? <a href={u.notice_url} rel="noopener">{utcDay(u.sent_utc) ?? 'notice'}</a> : (utcDay(u.sent_utc) ?? 'not given')}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="va-srcline" dangerouslySetInnerHTML={{ __html: `Source: USGS Volcano Hazards Program, notifications service, read at the last update of this page.${R3}` }} />
                </>
              ) : (
                <p dangerouslySetInnerHTML={{ __html: `No US volcano is above normal in the USGS notifications service at the last update, or the service could not be read.${R3}` }} />
              )}
            </div>
          </section>

          <section className="va-wide" id="va-newest">
            <div>
              <h2 className="va-h2">The newest eruptions on the Smithsonian’s list</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html: `The ${newest.length} eruptions that began most recently, as of the list’s version ${gvpVersion}.${R2}${fresh.length ? ` Of these, ${fresh.map((x) => vlink(x.v.name, x.v.href)).join(', ')} ${fresh.length === 1 ? 'has' : 'have'} new activity in this week’s report.${R1}` : ''}`,
                }}
              />
              <p className="va-tcap" id="va-t-newest">
                Eruptions by start date, newest first
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-newest" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-newest">
                  <thead>
                    <tr>
                      <th scope="col">Volcano</th>
                      <th scope="col">Country</th>
                      <th scope="col">Began</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {newest.map(({ v, e }) => (
                      <tr key={`${v.vn}-${e.n}`}>
                        <td>{v.href ? <Link href={v.href}>{v.name}</Link> : v.name}</td>
                        <td>{countryText(v.country)}</td>
                        <td>{startLabel(e)}</td>
                        <td>{e.emod === '>' ? 'continuing' : e.ey !== null ? `ended ${e.ey}` : 'end not recorded'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R2} The list is updated less often than the weekly report, so the newest eruptions can be missing here for a while.`,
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
                  Smithsonian Institution and U.S. Geological Survey.{' '}
                  <a href={WEEKLY_PAGE} rel="noopener">
                    Weekly Volcanic Activity Report
                  </a>
                  , read from its feed at the last update of this page.
                </li>
                <li id="va-src-2">
                  Global Volcanism Program, Smithsonian Institution.{' '}
                  <a href={GVP_SEARCH} rel="noopener">
                    Volcanoes of the World, v. {gvpVersion}: volcano list and eruption records
                  </a>
                  .
                </li>
                <li id="va-src-3">
                  U.S. Geological Survey, Volcano Hazards Program.{' '}
                  <a href={HANS} rel="noopener">
                    Volcano notifications service (HANS)
                  </a>
                  .
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>New activity:</strong> an entry under a report heading that starts with “New”.
                </li>
                <li>
                  <strong>Going on now:</strong> an eruption the Smithsonian’s list marks as continuing.
                </li>
                <li>
                  <strong>Updates:</strong> this page is rebuilt from the two feeds at most once an hour.
                </li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian list retrieved {longDate(retrieved)}.</p>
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
                    <Link href="/map">Volcano map of the world</Link>
                  </li>
                  <li>
                    <Link href="/most-active-volcanoes">Most active volcanoes</Link>
                  </li>
                  <li>
                    <Link href="/volcanic-explosivity-index">Volcanic Explosivity Index (VEI)</Link>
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
