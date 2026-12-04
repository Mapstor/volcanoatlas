import Link from 'next/link';
import type { Metadata } from 'next';
import { preload } from 'react-dom';
import './volcano/[slug]/record.css';
import WorldMapTool, { type WorldMapPoint } from '@/components/country/WorldMapTool';
import { buildAllCountries, buildAllRows, countriesOf, NOT_COUNTRIES, type CountryVolcano } from '@/lib/countryRecord';
import { endLabel, feet, fmt, longDate, MONTHS, sourceDates, startLabel } from '@/lib/eruptions';
import { countryHref } from '@/lib/routes';
import { pageMeta } from '@/lib/site';
import { getSmithsonianWeeklyActivity } from '@/lib/volcanoAPIs';
import { formatPeriod } from '@/lib/weekly';

/**
 * The home page, in the look of the rebuilt volcano pages: the world map first, then what is erupting now and this
 * week, then the way into every part of the site, each with a live figure. Every number is counted from data/sources/
 * or read from the weekly report's feed; nothing is typed. Rebuilt at most once an hour for the feed.
 */

export const revalidate = 3600;

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const WEEKLY_PAGE = 'https://volcano.si.edu/reports_weekly.cfm';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const countryText = (field: string) => countriesOf(field).map((n) => DISPLAY[n] ?? n).join(' / ');
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const R2 = ref(2);
const height = (m: number) => `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`;
const active2000 = (v: CountryVolcano) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000));
const lastText = (v: CountryVolcano) =>
  !v.last ? 'no confirmed eruption on the list' : v.continuing ? `erupting since ${startLabel(v.last)}` : `last eruption ${endLabel(v.last) === 'not recorded' ? startLabel(v.last) : endLabel(v.last)}`;

async function figures() {
  const all = buildAllRows();
  const key = (v: CountryVolcano) => (v.last ? v.last.sy * 10000 + (v.last.sm || 0) * 100 + (v.last.sd || 0) : 0);
  const now = all.filter((v) => v.continuing).sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name));
  const since2000 = all.filter(active2000);
  const tallest = all.filter((v) => v.elevation !== null).reduce((a, b) => ((b.elevation as number) > (a.elevation as number) ? b : a));
  const busiest = all.reduce((a, b) => (b.recent.length > a.recent.length ? b : a));
  const countries = buildAllCountries();
  const regions = [...new Set(all.map((v) => v.region))].sort((a, b) => a.localeCompare(b));
  const points: WorldMapPoint[] = all.map((v) => ({
    name: v.name,
    lat: v.lat,
    lon: v.lon,
    tier: v.continuing ? 2 : active2000(v) ? 1 : 0,
    detail: `${countryText(v.country)}; ${lastText(v)}`,
    href: v.href,
    region: v.region,
  }));
  const reports = await getSmithsonianWeeklyActivity();
  const byNumber = new Map(all.map((v) => [v.vn, v]));
  const weekly = reports.map((r) => ({ name: r.volcano_name, country: r.country, isNew: !!r.section && /new/i.test(r.section), href: r.volcano_number ? byNumber.get(r.volcano_number)?.href ?? null : null }));
  const counts = new Map<string, number>();
  for (const r of reports) if (r.date_range) counts.set(r.date_range, (counts.get(r.date_range) ?? 0) + 1);
  const range = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return { all, now, since2000, tallest, busiest, countries, regions, points, weekly, period: range ? formatPeriod(range) : null };
}

export async function generateMetadata(): Promise<Metadata> {
  const { all, now } = await figures();
  return pageMeta({
    title: `Every Volcano on Earth: Map of All ${fmt(all.length)}, ${now.length} Erupting Now`,
    description: `All ${fmt(all.length)} volcanoes on the Smithsonian’s list on one map, ${now.length} of them erupting now, with this week’s activity report, country pages and world rankings. Every figure sourced.`,
    path: '/',
  });
}

export default async function HomePage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { all, now, since2000, tallest, busiest, countries, regions, points, weekly, period } = await figures();
  const { retrieved, gvpVersion } = sourceDates();
  const realCountries = countries.filter((c) => c.volcanoes.length > 0 && !NOT_COUNTRIES.includes(c.name));
  const top = [...realCountries].sort((a, b) => b.volcanoes.length - a.volcanoes.length || a.name.localeCompare(b.name)).slice(0, 12);
  const nowCountries = new Set(now.flatMap((v) => countriesOf(v.country)).filter((c) => !NOT_COUNTRIES.includes(c))).size;

  const answer =
    `<strong>The Smithsonian lists ${fmt(all.length)} volcanoes active in the past 10,000 years, and all of them are on this map.</strong>${R1}` +
    ` ${now.length} are erupting now, in red, in ${nowCountries} countries; ${since2000.length - now.length} more have erupted since 2000, in pink.${R1}` +
    (weekly.length ? ` This week’s activity report covers ${weekly.length}.${R2}` : '');

  const explore: { href: string; title: string; text: string }[] = [
    { href: '/active-volcanoes', title: 'Volcanoes erupting now', text: `${now.length} eruptions going on, with how long each has lasted` },
    { href: '/latest-eruptions', title: 'Latest eruptions', text: weekly.length ? `${weekly.length} volcanoes in this week’s report, and US alert levels` : 'This week’s report and US alert levels' },
    { href: '/most-active-volcanoes', title: 'Most active volcanoes', text: `${busiest.name} leads with ${busiest.recent.length} eruptions since 1900` },
    { href: '/tallest-volcanoes', title: 'Tallest volcanoes', text: `${tallest.name}, ${height(tallest.elevation as number)}, tops the list` },
    { href: '/deadliest-eruptions', title: 'Deadliest eruptions', text: 'Ranked by NOAA’s death counts' },
    { href: '/supervolcanoes', title: 'Supervolcanoes', text: 'Eruptions of more than 240 cubic miles, compared' },
    { href: '/ring-of-fire', title: 'The Ring of Fire', text: 'The volcanic regions around the Pacific, mapped' },
    { href: '/types-of-volcanoes', title: 'Types of volcanoes', text: 'Stratovolcanoes, shields, calderas and more, counted' },
    { href: '/volcanic-explosivity-index', title: 'Volcanic Explosivity Index', text: 'The 0 to 8 scale, with every rated eruption' },
    { href: '/volcanoes', title: 'List of volcanoes', text: `All ${fmt(all.length)}, A to Z, searchable` },
    { href: '/countries', title: 'Volcanoes by country', text: `${realCountries.length} countries with volcanoes` },
    { href: '/map', title: 'Volcano map', text: 'The map above, full size, with region filters' },
  ];

  return (
    <article className="va-page">
      <header className="va-hero">
        <h1 className="va-h1">Every volcano on Earth</h1>
        <p className="va-dataline">
          Smithsonian data retrieved {longDate(retrieved)}
          {period ? (
            <>
              <span className="va-dot"> · </span>
              weekly report {period.long}
            </>
          ) : null}
          <span className="va-dot"> · </span>
          <a href="#va-sources">Sources</a>
        </p>
        <p className="va-answer va-answer-full" dangerouslySetInnerHTML={{ __html: answer }} />
        <WorldMapTool points={points} regions={regions} />
      </header>

      <div className="va-main">
        <section className="va-wide" id="va-now">
          <div>
            <h2 className="va-h2">Erupting now</h2>
            <p dangerouslySetInnerHTML={{ __html: `The ${now.length} eruptions the Smithsonian’s list marks as continuing, the longest-running first.${R1} <a href="/active-volcanoes">See them on a strip and map</a>.` }} />
            <ul className="va-cols">
              {now.map((v) => (
                <li key={v.vn}>
                  {v.href ? <Link href={v.href}>{v.name}</Link> : v.name} <span className="va-colsub">since {startLabel(v.last as NonNullable<CountryVolcano['last']>)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {weekly.length ? (
          <section className="va-wide" id="va-week">
            <div>
              <h2 className="va-h2">In this week’s activity report</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html: `${weekly.length} volcanoes in the Smithsonian / USGS Weekly Volcanic Activity Report${period ? ` for ${period.long}` : ''}; new activity is marked.${R2} <a href="/latest-eruptions">The report volcano by volcano</a>.`,
                }}
              />
              <ul className="va-cols">
                {weekly.map((w) => (
                  <li key={w.name}>
                    {w.href ? <Link href={w.href}>{w.name}</Link> : w.name} <span className="va-colsub">{w.country}</span>
                    {w.isNew ? <strong className="va-newtag"> new</strong> : null}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        <section className="va-wide" id="va-explore">
          <div>
            <h2 className="va-h2">Explore the record</h2>
            <ul className="va-explore">
              {explore.map((x) => (
                <li key={x.href}>
                  <Link href={x.href}>{x.title}</Link>
                  <span>{x.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="va-wide" id="va-countries">
          <div>
            <h2 className="va-h2">Countries with the most volcanoes</h2>
            <p className="va-tcap" id="va-t-countries">
              The 12 countries with the most volcanoes on the Smithsonian’s list
            </p>
            <div className="va-scroll" role="region" aria-labelledby="va-t-countries" tabIndex={0}>
              <table className="va-table" aria-labelledby="va-t-countries">
                <thead>
                  <tr>
                    <th scope="col">Country</th>
                    <th scope="col" className="va-num">
                      Volcanoes
                    </th>
                    <th scope="col" className="va-num">
                      Erupting now
                    </th>
                    <th scope="col">Tallest</th>
                  </tr>
                </thead>
                <tbody>
                  {top.map((c) => {
                    const href = countryHref(c.name);
                    return (
                      <tr key={c.name}>
                        <td>{href ? <Link href={href}>{DISPLAY[c.name] ?? c.name}</Link> : DISPLAY[c.name] ?? c.name}</td>
                        <td className="va-num">{c.volcanoes.length}</td>
                        <td className="va-num">{c.erupting.length}</td>
                        <td>{c.tallest ? <>{c.tallest.href ? <Link href={c.tallest.href}>{c.tallest.name}</Link> : c.tallest.name}, {height(c.tallest.elevation as number)}</> : 'not given'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p
              className="va-srcline"
              dangerouslySetInnerHTML={{
                __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} A volcano on a border counts for each country. <a href="/countries">All ${realCountries.length} countries</a>.`,
              }}
            />
          </div>
        </section>

        <section className="va-wide" id="va-sources">
          <h2 className="va-h2">Where the numbers come from</h2>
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
                Smithsonian Institution and U.S. Geological Survey.{' '}
                <a href={WEEKLY_PAGE} rel="noopener">
                  Weekly Volcanic Activity Report
                </a>
                , read from its feed at the last update of this page.
              </li>
            </ol>
            <ul className="va-calc">
              <li>
                <strong>Erupting now:</strong> an eruption the Smithsonian’s list marks as continuing.
              </li>
              <li>
                <strong>Active since 2000:</strong> a confirmed eruption that started, ended or continued in or after 2000.
              </li>
              <li>
                Every page names its own sources. <Link href="/about">About VolcanoAtlas</Link>.
              </li>
            </ul>
          </div>
        </section>
      </div>
    </article>
  );
}
