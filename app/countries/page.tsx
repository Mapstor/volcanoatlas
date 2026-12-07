import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd, faqLd } from '@/components/JsonLd';
import { CountriesBars } from '@/components/country/CountriesBars';
import { withArticle } from '../[slug]/CountryRecordPage';
import { buildAllCountries, FROM_YEAR, NOT_COUNTRIES, totalVolcanoes, type CountryData } from '@/lib/countryRecord';
import { feet, fmt, longDate, MONTHS } from '@/lib/eruptions';
import { countryHref } from '@/lib/routes';
import { pageMeta } from '@/lib/site';

/**
 * Volcanoes by country, in the look of the rebuilt volcano pages. Every number comes from data/sources/ through
 * lib/countryRecord.ts, with the counting rule of the country pages (D-70).
 */

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const display = (name: string) => DISPLAY[name] ?? name;
const height = (m: number) => (m < 0 ? `${fmt(Math.round(feet(-m)))} ft (${fmt(-m)} m) below sea level` : `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`);

function figures() {
  const all = buildAllCountries();
  const countries = all.filter((c) => !NOT_COUNTRIES.includes(c.name));
  const others = all.filter((c) => NOT_COUNTRIES.includes(c.name));
  const eruptingIn = countries.filter((c) => c.erupting.length > 0);
  return { all, countries, others, eruptingIn, total: totalVolcanoes() };
}

export async function generateMetadata() {
  const { countries, eruptingIn } = figures();
  return pageMeta({
    title: `Which Country Has the Most Volcanoes? All ${countries.length} Ranked`,
    description: `${countries.length} countries have volcanoes on the Smithsonian’s list, and ${eruptingIn.length} have one erupting now. Every country ranked, with counts, eruptions and tallest.`,
    path: '/countries',
  });
}

export default function CountriesPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { all, countries, others, eruptingIn, total } = figures();
  const retrieved = all[0].retrieved;
  const retrievedMonth = `${MONTHS[retrieved[1]]} ${retrieved[0]}`;
  const R1 = '<sup class="va-ref"><a href="#va-src-1" aria-label="Source 1">1</a></sup>';
  const link = (c: CountryData) => {
    const href = countryHref(c.name);
    return href ? `<a href="${href}">${display(c.name)}</a>` : display(c.name);
  };
  const [first, second, third] = countries;
  const top = countries.slice(0, 20);
  const topSmall = countries.slice(0, 12);
  const antarctica = others.find((c) => c.name === 'Antarctica');
  const undersea = others.find((c) => c.name === 'Undersea Features');
  const shared = Object.values(all).reduce((n, c) => n + c.sharedCount, 0);

  const answer =
    `<strong>${countries.length} countries have volcanoes on the Smithsonian’s list</strong> of volcanoes active in the past 10,000 years, which holds ${fmt(total)} volcanoes in all.${R1}` +
    ` ${withArticle(display(first.name)).startsWith('the ') ? 'The ' : ''}${link(first)} has the most, ${first.volcanoes.length}, ahead of ${withArticle(display(second.name)).startsWith('the ') ? 'the ' : ''}${link(second)} with ${second.volcanoes.length} and ${withArticle(display(third.name)).startsWith('the ') ? 'the ' : ''}${link(third)} with ${third.volcanoes.length}.${R1}` +
    ` Volcanoes are erupting now, by the list, in ${eruptingIn.length} of them.${R1}` +
    (antarctica || undersea
      ? ` The list also has ${[antarctica && `${antarctica.volcanoes.length} volcanoes in Antarctica`, undersea && `${undersea.volcanoes.length} on the sea floor outside any country`].filter(Boolean).join(' and ')}.${R1}`
      : '');

  const byErupting = [...eruptingIn].sort((a, b) => b.erupting.length - a.erupting.length || a.name.localeCompare(b.name));
  const activeSince2000 = countries.filter((c) => c.since2000.length > 0);
  const bySince = [...countries].sort((a, b) => b.since2000.length - a.since2000.length || a.name.localeCompare(b.name));
  const names = (list: CountryData[]) => list.map((c) => withArticle(display(c.name))).join(', ');
  const faq: [string, string][] = [
    ['Which country has the most volcanoes?', `${withArticle(display(first.name)).replace(/^the /, 'The ')}, with ${first.volcanoes.length} on the Smithsonian’s list, ahead of ${withArticle(display(second.name))} with ${second.volcanoes.length} and ${withArticle(display(third.name))} with ${third.volcanoes.length}.`],
    ['Which countries have volcanoes erupting now?', `${byErupting.length}, by the eruptions the Smithsonian’s list marks as continuing: ${names(byErupting)}.`],
    ['Which country has the most active volcanoes?', `${withArticle(display(bySince[0].name)).replace(/^the /, 'The ')}, with ${bySince[0].since2000.length} volcanoes active at some time since 2000; ${activeSince2000.length} countries have at least one.`],
    ['How many volcanoes are there in the world?', `${fmt(total)} on the Smithsonian’s list of volcanoes active in the past 10,000 years, in ${countries.length} countries, Antarctica and on the sea floor.`],
  ];

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Countries', path: '/countries' },
  ];
  const listLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Volcanoes by country',
    numberOfItems: countries.length,
    itemListElement: countries
      .map((c) => ({ c, href: countryHref(c.name) }))
      .filter((x) => x.href)
      .map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: `Volcanoes in ${withArticle(display(x.c.name))}`, url: `https://www.volcanosatlas.com${x.href}` })),
  };

  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={listLd} />
      <JsonLd data={faqLd(faq.map(([question, answer]) => ({ question, answer })))} />
      <article className="va-page">
        <header className="va-hero">
          <nav className="va-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li aria-current="page">Countries</li>
            </ol>
          </nav>
          <h1 className="va-h1">Volcanoes by country</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">Countries with volcanoes</p>
            <p className="va-years">
              <span className="va-yearsnum" style={{ ['--va-digits' as string]: String(countries.length).length }}>
                {countries.length}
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
              <span className="va-yearsunit">countries</span>
            </p>
            <p className="va-hand va-note1">{eruptingIn.length} with one erupting now</p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <CountriesBars rows={top} display={display} />
              <CountriesBars rows={topSmall} display={display} small />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p
            className="va-figcap"
            dangerouslySetInnerHTML={{
              __html: `The ${top.length} countries with the most volcanoes on the Smithsonian’s list (${topSmall.length} on a phone).${R1} Each bar is the number of volcanoes; its red part, those active at some time since 2000. Every country is in the table below.`,
            }}
          />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-all">
            <div>
              <h2 className="va-h2">Every country with volcanoes</h2>
              <p className="va-tcap" id="va-t-all">
                The {countries.length} countries, most volcanoes first
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-all" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-all">
                  <thead>
                    <tr>
                      <th scope="col">Country</th>
                      <th scope="col" className="va-num">Volcanoes</th>
                      <th scope="col" className="va-num">Erupting now</th>
                      <th scope="col" className="va-num">Active since 2000</th>
                      <th scope="col" className="va-num">Eruptions since {FROM_YEAR}</th>
                      <th scope="col">Tallest</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...countries, ...others].map((c) => {
                      const href = countryHref(c.name);
                      return (
                        <tr key={c.name}>
                          <td>
                            {href ? <Link href={href}>{display(c.name)}</Link> : display(c.name)}
                            {NOT_COUNTRIES.includes(c.name) ? <small> (not a country)</small> : null}
                          </td>
                          <td className="va-num">{c.volcanoes.length}</td>
                          <td className="va-num">{c.erupting.length}</td>
                          <td className="va-num">{c.since2000.length}</td>
                          <td className="va-num">{fmt(c.recentCount)}</td>
                          <td>{c.tallest?.elevation != null ? `${c.tallest.name}, ${height(c.tallest.elevation)}` : 'not given'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${all[0].gvpVersion}, retrieved ${retrievedMonth}.${R1} A volcano on a border counts for each country the Smithsonian names (${shared} such entries in the table); one it lists as claimed or administered by another country counts for the first country only. “Erupting now”: an eruption the list marks as continuing. Only confirmed eruptions are counted. Countries with their own page are linked.`,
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
                    Volcanoes of the World, v. {all[0].gvpVersion}: volcano list and eruption records
                  </a>
                  .
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>Countries:</strong> every name in the Smithsonian’s country field, with Antarctica and the sea floor outside any country
                  (“Undersea Features”) counted apart.
                </li>
                <li>
                  <strong>Active since 2000:</strong> a volcano with a confirmed eruption that started, ended or continued in or after 2000.
                </li>
                <li>Feet are converted from the Smithsonian’s heights in meters and rounded.</li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian data retrieved {longDate(retrieved)}.</p>
          </section>
        </div>
      </article>
    </>
  );
}
