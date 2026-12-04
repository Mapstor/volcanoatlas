import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import { RankBars, type RankBar } from '@/components/country/CountriesBars';
import supers from '@/data/sources/supereruptions.json';
import { buildAllRows, type CountryVolcano } from '@/lib/countryRecord';
import { fmt, getEruptions, longDate, sourceDates } from '@/lib/eruptions';
import { volcanoHref } from '@/lib/routes';

/**
 * The supervolcanoes page, in the look of the rebuilt volcano pages. Volumes and ages are the USGS's and GeoNet's
 * (data/sources/supereruptions.json, each row naming its page); the VEI counts come from the Smithsonian's list.
 */

export const SUPER_SLUG = 'supervolcanoes';

type SourceKey = keyof typeof supers.sources;
/** The order sources are numbered on the page: Smithsonian first, then the pages the eruptions cite. */
const ORDER: SourceKey[] = ['usgs-faq-supervolcano', 'usgs-supervolcano-questions', 'usgs-yellowstone-history', 'usgs-volcano-watch-2005', 'geonet-taupo-2022'];
const num = (k: SourceKey) => ORDER.indexOf(k) + 2;
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const USGS_VEI = 'https://www.usgs.gov/observatories/yvo/news/volcanic-explosivity-index-a-tool-comparing-sizes-explosive-volcanic';
const cuMi = (km3: number) => {
  const v = km3 * 0.239913;
  return v >= 10 ? fmt(Math.round(v)) : String(Number(v.toPrecision(2)));
};
const vol = (e: { km3: number; bound: string | null }) => {
  const b = e.bound ? `${e.bound} ` : '';
  return `${b}${cuMi(e.km3)} cubic miles (${b}${fmt(e.km3)} km³)`;
};

function figures() {
  const rows = buildAllRows();
  let rated = 0;
  let seven: { v: CountryVolcano; sy: number }[] = [];
  for (const v of rows)
    for (const e of getEruptions(v.vn)) {
      if (!e.confirmed || e.vei === null) continue;
      rated += 1;
      if (e.vei === 7) seven = [...seven, { v, sy: e.sy }];
      if (e.vei === 8) throw new Error('Supervolcanoes page: the Smithsonian list now holds a VEI 8 eruption; rewrite the answer');
    }
  seven.sort((a, b) => b.sy - a.sy);
  const eruptions = supers.eruptions.map((e) => ({ ...e, href: e.slug ? volcanoHref(e.slug) : null }));
  return { rated, seven, eruptions, superOnes: eruptions.filter((e) => e.super) };
}

export function superMeta() {
  const { superOnes } = figures();
  return {
    title: 'Supervolcanoes: Every Supereruption, Size and Age',
    description: `A supervolcano has had an eruption of more than 240 cubic miles (1,000 km³), VEI 8. ${superOnes.length} supereruptions compared, Yellowstone, Toba and Taupō among them, with USGS volumes and ages.`,
  };
}

export default function SuperRecordPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { rated, seven, eruptions, superOnes } = figures();
  const { retrieved, gvpVersion } = sourceDates();
  const S = (k: SourceKey) => ref(num(k));
  const Q = 'usgs-supervolcano-questions' as SourceKey;
  const F = 'usgs-faq-supervolcano' as SourceKey;
  const newest = superOnes.find((e) => e.slug === 'taupo');
  const largest = superOnes.reduce((a, b) => (b.km3 > a.km3 ? b : a));
  if (!newest) throw new Error('Supervolcanoes page: the answer names the Ōruanui eruption');
  const yLink = volcanoHref('yellowstone');
  const odds = supers.yellowstoneOdds;

  const answer =
    `<strong>A supervolcano is a volcano that has had at least one eruption of more than 240 cubic miles (1,000 km³) of ash and rock, a VEI 8 eruption.</strong>${S(F)}` +
    ` The most recent supereruption was Taupō’s ${newest.name} in New Zealand, ${newest.when}.${S(newest.source as SourceKey)}` +
    ` None of the ${fmt(rated)} rated eruptions on the Smithsonian’s list of the past 10,000 years reached VEI 8; the largest, ${seven.length}, are VEI 7.${R1}`;

  const bars = (small: boolean): RankBar[] =>
    eruptions
      .filter((e) => !small || e.km3 >= 5)
      .map((e) => ({ label: e.name, value: e.km3, text: `${e.bound ? (small ? (e.bound === 'over' ? '>' : '<') : `${e.bound} `) : ''}${cuMi(e.km3)}${small ? '' : ' cu mi'}`, red: e.super ? e.km3 : 0 }));

  const faq: [string, string][] = [
    ['What is a supervolcano?', 'A volcano that has had at least one eruption of more than 240 cubic miles (1,000 km³) of material, which is VEI 8 on the Volcanic Explosivity Index, by the USGS definition.'],
    ['When was the last supereruption?', `Taupō’s ${newest.name} in New Zealand, ${newest.when}, by GeoNet, New Zealand’s volcano monitoring service.`],
    ['How likely is Yellowstone to erupt?', `The USGS puts the yearly chance of another caldera-forming eruption at about ${odds.text} (${odds.percent}), an average of three past eruptions that it says is hardly enough to judge by, and sees no sign of one coming.`],
    ['What is the largest eruption on record?', `Of the eruptions on this page, the ${largest.name} from the ${largest.volcano}, ${largest.when}: ${vol(largest)}, by the USGS.`],
    ['How many supervolcanoes are there?', 'The USGS calls Yellowstone one of a few dozen volcanoes on Earth able to produce a supereruption, with others in Japan, Indonesia and South America; it gives no exact count.'],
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
          { name: 'Supervolcanoes', path: `/${SUPER_SLUG}` },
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
              <li aria-current="page">Supervolcanoes</li>
            </ol>
          </nav>
          <h1 className="va-h1">Supervolcanoes</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">A supereruption throws out more than</p>
            <p className="va-years va-years-long">
              <span className="va-yearsnum va-yearsnum-long va-yearsnum-xl" style={{ ['--va-digits' as string]: 3.3 }}>
                240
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
              <span className="va-yearsunit">cubic miles</span>
            </p>
            <p className="va-hand va-note1">1,000 km³: VEI 8</p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <RankBars items={bars(false)} title="Volume of supereruptions and of famous smaller eruptions, in cubic miles" />
              <RankBars items={bars(true)} title="Volume of supereruptions and of famous smaller eruptions, in cubic miles" small />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p
            className="va-figcap"
            dangerouslySetInnerHTML={{
              __html: `Volume of ash and rock thrown out, in cubic miles: supereruptions in red, well-known smaller eruptions in gray for scale.${S('usgs-volcano-watch-2005')}${S('usgs-yellowstone-history')}${S('geonet-taupo-2022')} Mount St. Helens in 1980 threw out under a quarter of a cubic mile.${S('usgs-volcano-watch-2005')}`,
            }}
          />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-list">
            <div>
              <h2 className="va-h2">Supereruptions and smaller eruptions compared</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `Yellowstone has had two supereruptions; its third great caldera-forming eruption, the Mesa Falls Tuff, threw out ${vol(eruptions.find((e) => e.name === 'Mesa Falls Tuff')!)}, under the line.${S('usgs-yellowstone-history')}` +
                    ` A supereruption leaves a caldera, a broad circular hollow where the ground collapsed${S(F)}; the northern part of Lake Taupō fills the one the Ōruanui eruption left.${S('geonet-taupo-2022')}`,
                }}
              />
              <p className="va-tcap" id="va-t-list">
                {eruptions.length} eruptions, largest first: volume and age as the USGS and GeoNet give them
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-list" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-list">
                  <thead>
                    <tr>
                      <th scope="col">Eruption</th>
                      <th scope="col">Volcano</th>
                      <th scope="col">When</th>
                      <th scope="col">Volume</th>
                      <th scope="col">Supereruption</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eruptions.map((e) => (
                      <tr key={e.name}>
                        <td>
                          {e.name}
                          <sup className="va-ref">
                            <a href={`#va-src-${num(e.source as SourceKey)}`} aria-label={`Source ${num(e.source as SourceKey)}`}>
                              {num(e.source as SourceKey)}
                            </a>
                          </sup>
                        </td>
                        <td>
                          {e.href ? <Link href={e.href}>{e.volcano}</Link> : e.volcano}, {e.country}
                        </td>
                        <td>{e.when}</td>
                        <td>{vol(e)}</td>
                        <td>{e.super ? 'yes' : 'no'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="va-srcline">
                Volumes are as each source gives them, rounded as it rounds them; cubic miles are converted. Sources differ on some of these figures, so each row
                names the one it uses.
              </p>
            </div>
          </section>

          <section className="va-wide" id="va-yellowstone">
            <div>
              <h2 className="va-h2">Will Yellowstone erupt again?</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `The USGS puts the yearly chance of another caldera-forming eruption at ${yLink ? `<a href="${yLink}">Yellowstone</a>` : 'Yellowstone'} at roughly ${odds.text}, or ${odds.percent}.${S(Q)}` +
                    ` It warns that the figure is only an average of the gaps between three past eruptions, too few to judge by, that its scientists are not sure there will ever be another, and that nothing points to one in the next few centuries.${S(Q)}`,
                }}
              />
              <p
                dangerouslySetInnerHTML={{
                  __html: `On the Smithsonian’s list of the past 10,000 years, the largest eruptions are VEI 7, ten times smaller than the line for a supereruption: ${seven.length} of them, the newest at ${seven[0].v.href ? `<a href="${seven[0].v.href}">${seven[0].v.name}</a>` : seven[0].v.name}, which began in ${seven[0].sy}.${R1} See the <a href="/volcanic-explosivity-index">Volcanic Explosivity Index</a> for every level.`,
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
                {ORDER.map((k) => (
                  <li id={`va-src-${num(k)}`} key={k}>
                    {supers.sources[k].publisher}.{' '}
                    <a href={supers.sources[k].url} rel="noopener">
                      {supers.sources[k].title}
                    </a>
                    .
                  </li>
                ))}
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>VEI 8:</strong> more than 1,000 km³ (240 cubic miles) of deposits; the VEI scale itself is explained by{' '}
                  <a href={USGS_VEI} rel="noopener">
                    the USGS
                  </a>
                  .
                </li>
                <li>
                  <strong>Cubic miles:</strong> cubic kilometers × 0.2399, rounded.
                </li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian data retrieved {longDate(retrieved)}; USGS and GeoNet pages read December 4, 2026.</p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">
              More to explore
            </h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  <li>
                    <Link href="/volcanic-explosivity-index">Volcanic Explosivity Index (VEI)</Link>
                  </li>
                  <li>
                    <Link href="/deadliest-eruptions">Deadliest volcanic eruptions</Link>
                  </li>
                  <li>
                    <Link href="/types-of-volcanoes">Types of volcanoes</Link>
                  </li>
                  {yLink ? (
                    <li>
                      <Link href={yLink}>Yellowstone</Link>
                    </li>
                  ) : null}
                </ul>
              </div>
            </div>
          </nav>
        </div>
      </article>
    </>
  );
}
