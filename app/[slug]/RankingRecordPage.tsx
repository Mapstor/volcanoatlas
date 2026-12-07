import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import { CountryStrip } from '@/components/country/CountryStrip';
import { RankBars, type RankBar } from '@/components/country/CountriesBars';
import LazyCountryMap from '@/components/country/LazyCountryMap';
import type { CountryMapPoint } from '@/components/country/CountryMap';
import { buildAllRows, countriesOf, FROM_YEAR, NOT_COUNTRIES, type CountryData, type CountryVolcano } from '@/lib/countryRecord';
import { daysBetween, durationText, endLabel, feet, fmt, longDate, MONTHS, sourceDates, startLabel, type NoaaEvent, type Ymd } from '@/lib/eruptions';
import { countryHref, resolveInternalPath } from '@/lib/routes';
import { SITE_URL } from '@/lib/site';

/**
 * The four world rankings (active, most active, deadliest, tallest) in the look of the rebuilt volcano pages. Every
 * number is read or calculated from data/sources/ (the Smithsonian's lists and NOAA's database); nothing is typed.
 */

export const RANKING_SLUGS = ['active-volcanoes', 'most-active-volcanoes', 'deadliest-eruptions', 'tallest-volcanoes'] as const;
export type RankingSlug = (typeof RANKING_SLUGS)[number];

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const NOAA_SEARCH = 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-search';
const NOAA_EVENT = 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-more-info/';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const countryText = (field: string) => countriesOf(field).map((n) => DISPLAY[n] ?? n).join(' / ');
const height = (m: number) => (m < 0 ? `${fmt(Math.round(feet(-m)))} ft (${fmt(-m)} m) below sea level` : `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`);
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const R2 = ref(2);
const vlink = (v: CountryVolcano) => (v.href ? `<a href="${v.href}">${v.name}</a>` : v.name);
const yr = (y: number) => (y < 0 ? `${-y} BCE` : y < 1000 ? `${y} CE` : String(y));
const noaaDate = (e: { y: number; m: number; d: number }) => (e.m && e.d ? longDate([e.y, e.m, e.d]) : e.m ? `${MONTHS[e.m]} ${yr(e.y)}` : yr(e.y));
/** "on April 10, 1815" for a date with a day, "in 1883" otherwise. */
const onNoaa = (e: { y: number; m: number; d: number }) => `${e.m && e.d ? 'on' : 'in'} ${noaaDate(e)}`;
const ymd = (y: number, m: number, d: number): Ymd => [y, m || 7, d || 1];
/** Active at some time since 2000: a confirmed eruption that started, ended or continued in or after 2000. */
const active2000 = (v: CountryVolcano) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000));
const H1: Record<RankingSlug, string> = {
  'active-volcanoes': 'Volcanoes erupting now',
  'most-active-volcanoes': 'Most active volcanoes',
  'deadliest-eruptions': 'Deadliest volcanic eruptions',
  'tallest-volcanoes': 'Tallest volcanoes in the world',
};

interface Ranking {
  title: string;
  description: string;
  h1: string;
  bigLine: string;
  bigNumber: string;
  bigUnit: string;
  note: string;
  answer: string;
  figure: React.ReactNode;
  figcap: string;
  map?: CountryMapPoint[];
  mapH?: string;
  mapText?: string;
  tableH: string;
  tableCap: string;
  head: string[];
  numCols: number[];
  rows: React.ReactNode[][];
  tableNote: string;
  faq: [string, string][];
  noaa: boolean;
  calc: string[];
}

function build(slug: RankingSlug): Ranking {
  const all = buildAllRows();
  const { retrieved, gvpVersion } = sourceDates();
  const today = retrieved;
  const world = { name: 'the world', retrieved } as unknown as CountryData;
  const vName = (v: CountryVolcano) => (v.href ? <Link href={v.href}>{v.name}</Link> : v.name);
  const cName = (v: CountryVolcano) => {
    const names = countriesOf(v.country);
    return names.map((n, i) => {
      const href = NOT_COUNTRIES.includes(n) ? null : countryHref(n);
      const text = DISPLAY[n] ?? n;
      return (
        <span key={n}>
          {i > 0 ? ' / ' : ''}
          {href ? <Link href={href}>{text}</Link> : text}
        </span>
      );
    });
  };

  if (slug === 'active-volcanoes') {
    const now = all
      .filter((v) => v.continuing && v.last)
      .sort((a, b) => (b.last!.sy - a.last!.sy) * 10000 + ((b.last!.sm || 0) - (a.last!.sm || 0)) * 100 + ((b.last!.sd || 0) - (a.last!.sd || 0)));
    const countries = new Map<string, number>();
    for (const v of now) for (const c of countriesOf(v.country)) if (!NOT_COUNTRIES.includes(c)) countries.set(c, (countries.get(c) ?? 0) + 1);
    const [topCountry, topCount] = [...countries.entries()].sort((a, b) => b[1] - a[1])[0];
    const oldest = now[now.length - 1];
    const newest = now[0];
    const since = (v: CountryVolcano) => durationText(Math.max(0, daysBetween(ymd(v.last!.sy, v.last!.sm, v.last!.sd), today)));
    return {
      title: `Active Volcanoes Erupting Now: All ${now.length}, Mapped`,
      description: `${now.length} volcanoes are erupting now by the Smithsonian’s list, in ${countries.size} countries. Each one mapped, with the date its eruption began and how long it has lasted.`,
      h1: 'Volcanoes erupting now',
      bigLine: 'Erupting now, by the Smithsonian’s list',
      bigNumber: String(now.length),
      bigUnit: 'volcanoes',
      note: `in ${countries.size} countries`,
      answer:
        `<strong>${now.length} volcanoes are erupting now</strong>, by the eruptions the Smithsonian’s list marks as continuing.${R1}` +
        ` ${DISPLAY[topCountry] ?? topCountry} has the most, ${topCount}.${R1}` +
        ` The longest-running is ${vlink(oldest)}, erupting since ${startLabel(oldest.last!)}; the newest began at ${vlink(newest)} on ${startLabel(newest.last!)}.${R1}`,
      figure: (
        <>
          <CountryStrip data={world} rows={now.slice(0, 30)} />
          <CountryStrip data={world} rows={now.slice(0, 14)} small />
        </>
      ),
      figcap: `Drawn from the Smithsonian’s eruption dates, not an instrument record.${R1} One row per volcano erupting now, the newest eruption first (${Math.min(30, now.length)} rows; 14 on a phone); each bar is one confirmed eruption since ${FROM_YEAR}, red while it goes on. All ${now.length} are in the table below.`,
      map: now.map((v) => ({
        name: v.name,
        lat: v.lat,
        lon: v.lon,
        tier: 2,
        detail: `${countryText(v.country)}; erupting since ${startLabel(v.last!)}`,
        href: v.href,
      })),
      mapH: 'Where are the volcanoes erupting now?',
      mapText: `Every volcano erupting now by the Smithsonian’s list, at the position it gives.${R1} Tap one for its country and the date its eruption began.`,
      tableH: 'Every volcano erupting now',
      tableCap: `The ${now.length} volcanoes erupting now, newest eruption first`,
      head: ['Volcano', 'Country', 'Erupting since', 'So far', 'Type'],
      numCols: [],
      rows: now.map((v) => [vName(v), cName(v), startLabel(v.last!), since(v), v.type ?? 'not given']),
      tableNote: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} “Erupting now”: an eruption the list marks as continuing. “So far” is counted from its start to the day the data was retrieved. The Smithsonian adds an eruption to its list some time after it begins, so the newest may be missing.`,
      faq: [
        ['How many volcanoes are erupting right now?', `${now.length}, by the eruptions the Smithsonian’s list marks as continuing.`],
        ['How many active volcanoes are there in the world?', `The Smithsonian’s list holds ${fmt(all.length)} volcanoes active in the past 10,000 years; ${now.length} of them are erupting now.`],
        ['Which volcano has been erupting the longest?', `${oldest.name}, erupting since ${startLabel(oldest.last!)}, by the Smithsonian’s list.`],
        ['Which country has the most volcanoes erupting now?', `${DISPLAY[topCountry] ?? topCountry}, with ${topCount}.`],
      ],
      noaa: false,
      calc: ['<strong>Erupting now:</strong> an eruption the Smithsonian’s list marks as continuing.', '<strong>So far:</strong> from the start the list gives to the day the data was retrieved.'],
    };
  }

  if (slug === 'most-active-volcanoes') {
    const ranked = all.filter((v) => v.recent.length > 0).sort((a, b) => b.recent.length - a.recent.length || a.name.localeCompare(b.name));
    const top = ranked.slice(0, 50);
    const first = ranked[0];
    const total = all.reduce((n, v) => n + v.recent.length, 0);
    const bars = (n: number): RankBar[] => ranked.slice(0, n).map((v) => ({ label: v.name, value: v.recent.length, red: v.continuing ? v.recent.length : 0 }));
    return {
      title: `Most Active Volcanoes: Most Eruptions Since ${FROM_YEAR}`,
      description: `${first.name} has had ${first.recent.length} eruptions since ${FROM_YEAR}, the most on the Smithsonian’s list. The 50 most active volcanoes ranked, with which are erupting now.`,
      h1: 'Most active volcanoes',
      bigLine: `Most eruptions since ${FROM_YEAR}`,
      bigNumber: String(first.recent.length),
      bigUnit: 'eruptions',
      note: first.name,
      answer:
        `<strong>${vlink(first)} has had the most eruptions since ${FROM_YEAR}</strong>, ${first.recent.length}, by the Smithsonian’s list.${R1}` +
        ` Next come ${vlink(ranked[1])} with ${ranked[1].recent.length} and ${vlink(ranked[2])} with ${ranked[2].recent.length}.${R1}` +
        ` In all, ${fmt(ranked.length)} volcanoes have had at least one confirmed eruption since ${FROM_YEAR}, ${fmt(total)} eruptions together.${R1}`,
      figure: (
        <>
          <RankBars items={bars(20)} title={`The 20 volcanoes with the most eruptions since ${FROM_YEAR}`} />
          <RankBars items={bars(12)} title={`The 12 volcanoes with the most eruptions since ${FROM_YEAR}`} small />
        </>
      ),
      figcap: `The 20 volcanoes with the most confirmed eruptions since ${FROM_YEAR} on the Smithsonian’s list (12 on a phone).${R1} Red: erupting now. The top 50 are in the table below.`,
      map: top.map((v) => ({ name: v.name, lat: v.lat, lon: v.lon, tier: v.continuing ? 2 : 1, detail: `${countryText(v.country)}; ${v.recent.length} eruptions since ${FROM_YEAR}`, href: v.href })),
      mapH: 'Where are the most active volcanoes?',
      mapText: `The 50 volcanoes with the most eruptions since ${FROM_YEAR}, at the positions the Smithsonian gives.${R1} Red: erupting now.`,
      tableH: `The 50 most active volcanoes since ${FROM_YEAR}`,
      tableCap: `Volcanoes ranked by confirmed eruptions since ${FROM_YEAR}`,
      head: ['#', 'Volcano', 'Country', `Eruptions since ${FROM_YEAR}`, 'Erupting now'],
      numCols: [0, 3],
      rows: top.map((v, i) => [String(i + 1), vName(v), cName(v), String(v.recent.length), v.continuing ? 'yes' : 'no']),
      tableNote: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} Only confirmed eruptions that started in or after ${FROM_YEAR} are counted; one long eruption counts once, however many years it lasts. Volcanoes with the same count share the order of their names.`,
      faq: [
        ['What is the most active volcano in the world?', `By eruptions since ${FROM_YEAR} on the Smithsonian’s list, ${first.name}, with ${first.recent.length}.`],
        [`How many volcanoes have erupted since ${FROM_YEAR}?`, `${fmt(ranked.length)}, with ${fmt(total)} confirmed eruptions together.`],
      ],
      noaa: false,
      calc: [`<strong>Eruptions since ${FROM_YEAR}:</strong> confirmed eruptions on the Smithsonian’s list that started in or after ${FROM_YEAR}. A long eruption counts once.`],
    };
  }

  if (slug === 'deadliest-eruptions') {
    const events: { v: CountryVolcano; e: NoaaEvent }[] = all.flatMap((v) => v.noaa.filter((e) => e.deaths > 0).map((e) => ({ v, e })));
    events.sort((a, b) => b.e.deaths - a.e.deaths);
    const top = events.slice(0, 50);
    const first = top[0];
    const totalDeaths = events.reduce((n, x) => n + x.e.deaths, 0);
    const bars = (n: number): RankBar[] => top.slice(0, n).map((x) => ({ label: `${x.v.name}, ${yr(x.e.y)}`, value: x.e.deaths, text: fmt(x.e.deaths) }));
    return {
      title: `Deadliest Volcanic Eruptions: The 50 Worst, by NOAA`,
      description: `The eruption of ${first.v.name} in ${yr(first.e.y)} killed ${fmt(first.e.deaths)} people by NOAA’s count, the most in its database. The 50 deadliest eruptions ranked, with dates and sources.`,
      h1: 'Deadliest volcanic eruptions',
      bigLine: 'Deaths in the deadliest eruption',
      bigNumber: fmt(first.e.deaths),
      bigUnit: 'deaths',
      note: `${first.v.name}, ${yr(first.e.y)}`,
      answer:
        `<strong>The deadliest eruption in NOAA’s database is that of ${vlink(first.v)} ${onNoaa(first.e)}</strong>, with ${fmt(first.e.deaths)} deaths counted.${R2}` +
        ` Next come ${vlink(top[1].v)} in ${yr(top[1].e.y)}, ${fmt(top[1].e.deaths)}, and ${vlink(top[2].v)} in ${yr(top[2].e.y)}, ${fmt(top[2].e.deaths)}.${R2}` +
        ` NOAA counts deaths for ${fmt(events.length)} eruptions, ${fmt(totalDeaths)} in all.${R2}`,
      figure: (
        <>
          <RankBars items={bars(20)} title="The 20 deadliest eruptions in NOAA's database" />
          <RankBars items={bars(12)} title="The 12 deadliest eruptions in NOAA's database" small />
        </>
      ),
      figcap: `The 20 eruptions with the most deaths in NOAA’s database (12 on a phone).${R2} Its totals count deaths from the eruption and from what followed it, such as famine and disease. The top 50 are in the table below.`,
      tableH: 'The 50 deadliest eruptions',
      tableCap: 'Eruptions ranked by the deaths NOAA counts',
      head: ['#', 'Date', 'Volcano', 'Country', 'VEI', 'Deaths'],
      numCols: [0, 4, 5],
      rows: top.map((x, i) => [
        String(i + 1),
        <a key="d" href={`${NOAA_EVENT}${x.e.id}`} rel="noopener">
          {noaaDate(x.e)}
        </a>,
        vName(x.v),
        cName(x.v),
        x.e.vei === null ? 'not given' : String(x.e.vei),
        fmt(x.e.deaths),
      ]),
      tableNote: `Source: NOAA NCEI/WDS Global Significant Volcanic Eruptions Database, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R2} Its totals count deaths from the eruption and from indirect causes that followed it. Each date opens NOAA’s page for that event. Country: the Smithsonian’s, for the volcano.${R1}`,
      faq: [
        ['What was the deadliest volcanic eruption?', `${first.v.name}, ${onNoaa(first.e).replace(/^(on|in) /, '')}, with ${fmt(first.e.deaths)} deaths in NOAA’s database.`],
        ['What were the 10 deadliest volcanic eruptions?', `By NOAA’s death counts: ${top.slice(0, 10).map((x) => `${x.v.name} (${x.e.y < 0 ? `${-x.e.y} BCE` : x.e.y < 1000 ? `${x.e.y} CE` : x.e.y}, ${fmt(x.e.deaths)})`).join(', ')}.`],
        ['How many people have volcanic eruptions killed?', `NOAA counts ${fmt(totalDeaths)} deaths over ${fmt(events.length)} eruptions in its database of significant eruptions.`],
      ],
      noaa: true,
      calc: ['<strong>Deaths:</strong> NOAA’s count for each event, which includes deaths from famine, disease and other causes that followed the eruption.'],
    };
  }

  // tallest
  const ranked = all.filter((v) => v.elevation !== null).sort((a, b) => (b.elevation as number) - (a.elevation as number));
  const top = ranked.slice(0, 50);
  const first = ranked[0];
  const bars = (n: number): RankBar[] => top.slice(0, n).map((v) => ({ label: v.name, value: v.elevation as number, text: `${fmt(Math.round(feet(v.elevation as number)))} ft`, red: active2000(v) ? (v.elevation as number) : 0 }));
  const lastText = (v: CountryVolcano) => (!v.last ? 'none on record' : v.continuing ? `erupting since ${startLabel(v.last)}` : endLabel(v.last) === 'not recorded' ? startLabel(v.last) : endLabel(v.last));
  return {
    title: 'Tallest Volcanoes in the World: The 50 Highest',
    description: `${first.name} is the tallest volcano on the Smithsonian’s list, ${height(first.elevation as number)}. The 50 highest ranked, with their countries and last eruptions.`,
    h1: 'Tallest volcanoes in the world',
    bigLine: 'The tallest volcano’s summit',
    bigNumber: fmt(Math.round(feet(first.elevation as number))),
    bigUnit: 'ft',
    note: first.name,
    answer:
      `<strong>${vlink(first)} is the tallest volcano on the Smithsonian’s list</strong>, ${height(first.elevation as number)} above sea level.${R1}` +
      ` Next come ${vlink(ranked[1])}, ${height(ranked[1].elevation as number)}, and ${vlink(ranked[2])}, ${height(ranked[2].elevation as number)}.${R1}` +
      ` These are heights above sea level, as the Smithsonian lists them; how far a volcano rises above the land around it is another number.${R1}`,
    figure: (
      <>
        <RankBars items={bars(20)} title="The 20 tallest volcanoes on the Smithsonian's list" />
        <RankBars items={bars(12)} title="The 12 tallest volcanoes on the Smithsonian's list" small />
      </>
    ),
    figcap: `The 20 tallest volcanoes on the Smithsonian’s list, by summit height above sea level (12 on a phone).${R1} Red: active at some time since 2000. The top 50 are in the table below.`,
    map: top.map((v) => ({ name: v.name, lat: v.lat, lon: v.lon, tier: v.continuing ? 2 : active2000(v) ? 1 : 0, detail: `${countryText(v.country)}; ${height(v.elevation as number)}`, href: v.href })),
    mapH: 'Where are the tallest volcanoes?',
    mapText: `The 50 tallest volcanoes on the Smithsonian’s list, at the positions it gives.${R1} Red: erupting now; pink: active at some time since 2000; white: not active since 2000.`,
    tableH: 'The 50 tallest volcanoes',
    tableCap: 'Volcanoes ranked by summit height above sea level',
    head: ['#', 'Volcano', 'Country', 'Summit', 'Last eruption'],
    numCols: [0, 3],
    rows: top.map((v, i) => [String(i + 1), vName(v), cName(v), height(v.elevation as number), lastText(v)]),
    tableNote: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} Summit heights are the Smithsonian’s; feet are converted and rounded. “Last eruption” is the end of the newest confirmed eruption on the list, or its start where no end is given.`,
    faq: [
      ['What is the tallest volcano in the world?', `${first.name}, at ${height(first.elevation as number)} above sea level, by the Smithsonian’s list.`],
      ['Which are the tallest volcanoes?', `${top.slice(0, 5).map((v) => v.name).join(', ')}, by the Smithsonian’s summit heights.`],
    ],
    noaa: false,
    calc: ['<strong>Height:</strong> the summit height above sea level the Smithsonian lists, in meters; feet are converted and rounded.', '<strong>Active since 2000:</strong> a confirmed eruption that started, ended or continued in or after 2000.'],
  };
}

export function rankingMeta(slug: RankingSlug) {
  const r = build(slug);
  return { title: r.title, description: r.description };
}

export default function RankingRecordPage({ slug }: { slug: RankingSlug }) {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const r = build(slug);
  const { retrieved, gvpVersion } = sourceDates();
  const path = `/${slug}`;
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: r.h1, path },
  ];
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: r.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const vei = resolveInternalPath('/volcanic-explosivity-index');
  const bigLen = r.bigNumber.replace(/[^0-9]/g, '').length + (r.bigNumber.includes(',') ? 0.3 : 0);

  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={faqLd} />
      <article className="va-page">
        <header className="va-hero">
          <nav className="va-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li aria-current="page">{r.h1}</li>
            </ol>
          </nav>
          <h1 className="va-h1">{r.h1}</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">{r.bigLine}</p>
            <p className={`va-years${r.bigNumber.length >= 3 ? ' va-years-long' : ''}`}>
              <span
                className={`va-yearsnum${r.bigNumber.length >= 3 ? ' va-yearsnum-long' : ''}${r.bigNumber.includes(',') ? ' va-yearsnum-xl' : ''}`}
                style={{ ['--va-digits' as string]: bigLen }}
              >
                {r.bigNumber}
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
              <span className="va-yearsunit">{r.bigUnit}</span>
            </p>
            <p className="va-hand va-note1">{r.note}</p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: r.answer }} />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">{r.figure}</div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p className="va-figcap" dangerouslySetInnerHTML={{ __html: r.figcap }} />
        </header>

        {r.map && (
          <div className="va-band">
            <div className="va-flowcol">
              <section className="va-where" id="va-where" aria-labelledby="va-where-h">
                <LazyCountryMap country="the world" points={r.map} waitText={r.mapH} />
              </section>
            </div>
            <div className="va-flowcol">
              <section className="va-bandtext">
                <h2 id="va-where-h" className="va-h2">
                  {r.mapH}
                </h2>
                <p dangerouslySetInnerHTML={{ __html: r.mapText ?? '' }} />
              </section>
            </div>
          </div>
        )}

        <div className="va-main">
          <section className="va-wide" id="va-all">
            <div>
              <h2 className="va-h2">{r.tableH}</h2>
              <p className="va-tcap" id="va-t-all">
                {r.tableCap}
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-all" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-all">
                  <thead>
                    <tr>
                      {r.head.map((h, i) => (
                        <th key={h} scope="col" className={r.numCols.includes(i) ? 'va-num' : undefined}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {r.rows.map((row, k) => (
                      <tr key={k}>
                        {row.map((cell, i) => (
                          <td key={i} className={r.numCols.includes(i) ? 'va-num' : undefined}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="va-srcline" dangerouslySetInnerHTML={{ __html: `${r.tableNote}${vei && r.noaa ? ` VEI is the <a href="${vei}">Volcanic Explosivity Index</a>.` : ''}` }} />
            </div>
          </section>

          {slug === 'active-volcanoes' && (
            <section className="va-wide" id="va-embed">
              <h2 className="va-h2">Put this map on your site</h2>
              <p className="va-embedtext">
                The map of the volcanoes erupting now can go on any website or classroom page for free. It updates with the
                Smithsonian’s list and carries a link back here. Copy this code into your page:
              </p>
              <textarea
                className="va-embedcode"
                readOnly
                rows={3}
                aria-label="Code to embed the map of volcanoes erupting now"
                value={`<iframe src="${SITE_URL}/embed/erupting-now" title="Volcanoes erupting now" width="100%" height="460" style="border:0" loading="lazy"></iframe>`}
              />
              <p className="va-embedtext">
                <Link href="/embed/erupting-now">See the embedded map on its own</Link>
              </p>
            </section>
          )}

          <section className="va-wide" id="va-faq">
            <h2 className="va-h2">Questions and answers</h2>
            <div className="va-faqgrid">
              {r.faq.map(([q, a]) => (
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
                {r.noaa && (
                  <li id="va-src-2">
                    NOAA National Centers for Environmental Information.{' '}
                    <a href={NOAA_SEARCH} rel="noopener">
                      NCEI/WDS Global Significant Volcanic Eruptions Database
                    </a>
                    .
                  </li>
                )}
              </ol>
              <ul className="va-calc">
                {r.calc.map((line, i) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: line }} />
                ))}
              </ul>
            </div>
            <p className="va-srcline">
              {r.noaa ? 'Smithsonian and NOAA data' : 'Smithsonian data'} retrieved {longDate(retrieved)}.
            </p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">More rankings</h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  {RANKING_SLUGS.filter((s) => s !== slug).map((s) => (
                    <li key={s}>
                      <Link href={`/${s}`}>{H1[s]}</Link>
                    </li>
                  ))}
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

