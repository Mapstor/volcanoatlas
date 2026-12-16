import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import ListFilter from '@/components/country/ListFilter';
import { buildAllRows, countriesOf, NOT_COUNTRIES, type CountryVolcano } from '@/lib/countryRecord';
import { endLabel, feet, fmt, longDate, MONTHS, sourceDates, startLabel } from '@/lib/eruptions';
import { countryHref } from '@/lib/routes';
import { pageMeta } from '@/lib/site';

/**
 * Every volcano on the Smithsonian's list, A to Z, in the look of the rebuilt volcano pages. Every value is read from
 * data/sources/ through lib/countryRecord.ts; nothing is typed.
 */

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const DISPLAY: Record<string, string> = { Turkiye: 'Türkiye' };
const R1 = '<sup class="va-ref"><a href="#va-src-1" aria-label="Source 1">1</a></sup>';
const height = (m: number) => (m < 0 ? `${fmt(Math.round(feet(-m)))} ft (${fmt(-m)} m) below sea level` : `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`);
const active2000 = (v: CountryVolcano) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000));
const lastText = (v: CountryVolcano) =>
  !v.last ? 'none confirmed' : v.continuing ? `erupting since ${startLabel(v.last)}` : endLabel(v.last) === 'not recorded' ? startLabel(v.last) : endLabel(v.last);
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letterOf = (name: string) => name.normalize('NFD').replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase();

function figures() {
  const all = buildAllRows().sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const now = all.filter((v) => v.continuing);
  const since2000 = all.filter(active2000);
  const withHeight = all.filter((v) => v.elevation !== null);
  const tallest = withHeight.reduce((a, b) => ((b.elevation as number) > (a.elevation as number) ? b : a));
  const countries = new Set(all.flatMap((v) => countriesOf(v.country)).filter((c) => !NOT_COUNTRIES.includes(c)));
  return { all, now, since2000, tallest, countries: countries.size };
}

export async function generateMetadata() {
  const { all, now } = figures();
  return pageMeta({
    title: `List of Volcanoes: All ${fmt(all.length)} in the World, A to Z`,
    description: `Every volcano on the Smithsonian’s list, ${fmt(all.length)} in all, with country, type, height and last eruption. ${now.length} are erupting now. Search by name or country.`,
    path: '/volcanoes',
  });
}

export default function VolcanoesPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { all, now, since2000, tallest, countries } = figures();
  const { retrieved, gvpVersion } = sourceDates();
  const answer =
    `<strong>The Smithsonian lists ${fmt(all.length)} volcanoes active in the past 10,000 years</strong>, in ${countries} countries, Antarctica and the sea floor; all of them are below, A to Z.${R1}` +
    ` ${now.length} are erupting now and ${since2000.length} have been active since 2000.${R1}` +
    ` The tallest is ${tallest.href ? `<a href="${tallest.href}">${tallest.name}</a>` : tallest.name}, ${height(tallest.elevation as number)}.${R1}`;
  const firstOf = new Map<string, number>();
  all.forEach((v, i) => {
    const l = letterOf(v.name);
    if (l && !firstOf.has(l)) firstOf.set(l, i);
  });
  const faq: [string, string][] = [
    ['How many volcanoes are there in the world?', `The Smithsonian’s list of volcanoes active in the past 10,000 years holds ${fmt(all.length)}.`],
    ['How many volcanoes are active?', `${since2000.length} have had a confirmed eruption going on at some time since 2000, and ${now.length} are erupting now, by the Smithsonian’s list.`],
    ['What is the tallest volcano in the world?', `${tallest.name}, ${height(tallest.elevation as number)} above sea level, by the Smithsonian’s summit heights.`],
  ];
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const bigNumber = fmt(all.length);
  // the 1,209 rows go in as one HTML string: as React elements they would be sent a second time in the page's data.
  // One table per letter, each in a block the browser lays out only when it nears the screen (content-visibility in
  // record.css): one table of 1,209 rows made the page slow to show and slow to answer the search box on phones.
  const rowHtml = (v: CountryVolcano) => {
      const tier = v.continuing ? 2 : active2000(v) ? 1 : 0;
      const country = countriesOf(v.country)
        .map((n) => {
          const href = NOT_COUNTRIES.includes(n) ? null : countryHref(n);
          const text = esc(DISPLAY[n] ?? n);
          return href ? `<a href="${href}">${text}</a>` : text;
        })
        .join(' / ');
      const name = v.href ? `<a href="${v.href}">${esc(v.name)}</a>` : esc(v.name);
      return `<tr data-tier="${tier}"><td>${name}</td><td>${country}</td><td>${esc(v.type ?? 'not given')}</td><td class="va-num">${v.elevation === null ? 'not given' : height(v.elevation)}</td><td>${esc(lastText(v))}</td></tr>`;
  };
  const head =
    '<colgroup><col class="va-c-name"><col class="va-c-country"><col class="va-c-type"><col class="va-c-summit"><col class="va-c-last"></colgroup>' +
    '<thead><tr><th scope="col">Volcano</th><th scope="col">Country</th><th scope="col">Type</th><th scope="col" class="va-num">Summit</th><th scope="col">Last eruption</th></tr></thead>';
  const letters = [...firstOf.keys()];
  const groupsHtml = letters
    .map((l, k) => {
      const rows = all.slice(firstOf.get(l), k + 1 < letters.length ? firstOf.get(letters[k + 1]) : all.length);
      // the row count sets the height kept for a block not drawn yet (record.css), so the page keeps about its length
      return `<div class="va-lgroup" id="va-l-${l}" data-group style="--va-rows:${rows.length}"><table class="va-table va-ltable"><caption>${l}</caption>${head}<tbody>${rows.map(rowHtml).join('')}</tbody></table></div>`;
    })
    .join('');

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: 'Home', path: '/' },
          { name: 'All volcanoes', path: '/volcanoes' },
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
              <li aria-current="page">All volcanoes</li>
            </ol>
          </nav>
          <h1 className="va-h1">List of volcanoes</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">Volcanoes on the Smithsonian’s list</p>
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
              <span className="va-yearsunit">volcanoes</span>
            </p>
            <p className="va-hand va-note1">{now.length} erupting now</p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-all">
            <div>
              <h2 className="va-h2">Every volcano, A to Z</h2>
              <ListFilter tableId="va-t-list" total={all.length} />
              <nav aria-label="Jump to a letter">
                <ul className="va-letters">
                  {[...firstOf.keys()].map((l) => (
                    <li key={l}>
                      <a href={`#va-l-${l}`}>{l}</a>
                    </li>
                  ))}
                </ul>
              </nav>
              <p className="va-tcap" id="va-t-cap">
                The {fmt(all.length)} volcanoes on the Smithsonian’s list, A to Z
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-cap" tabIndex={0}>
                <div id="va-t-list" dangerouslySetInnerHTML={{ __html: groupsHtml }} />
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} Names, countries, types and summit heights are the Smithsonian’s; feet are converted and rounded. “Last eruption” is the end of the newest confirmed eruption on the list, or its start where no end is given.`,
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
                  <strong>Erupting now:</strong> an eruption the Smithsonian’s list marks as continuing.
                </li>
                <li>
                  <strong>Active since 2000:</strong> a confirmed eruption that started, ended or continued in or after 2000.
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
                    <Link href="/map">Volcano map of the world</Link>
                  </li>
                  <li>
                    <Link href="/countries">Volcanoes by country</Link>
                  </li>
                  <li>
                    <Link href="/active-volcanoes">Volcanoes erupting now</Link>
                  </li>
                  <li>
                    <Link href="/tallest-volcanoes">Tallest volcanoes in the world</Link>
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
