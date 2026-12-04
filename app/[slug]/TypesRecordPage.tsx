import Link from 'next/link';
import { preload } from 'react-dom';
import '../volcano/[slug]/record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import { RankBars, type RankBar } from '@/components/country/CountriesBars';
import { buildAllRows, type CountryVolcano } from '@/lib/countryRecord';
import { feet, fmt, longDate, MONTHS, sourceDates } from '@/lib/eruptions';

/**
 * The types-of-volcanoes page, in the look of the rebuilt volcano pages. Counts, examples and heights come from the
 * Smithsonian's list (source 1); what each type is comes from the USGS (source 2) and the National Park Service
 * (source 3), in our own words.
 */

export const TYPES_SLUG = 'types-of-volcanoes';

const GVP_SEARCH = 'https://volcano.si.edu/search_volcano.cfm';
const USGS_TYPES = 'https://www.usgs.gov/programs/vhp/about-volcanoes';
const NPS_TYPES = 'https://www.nps.gov/subjects/volcanoes/types-of-volcanoes.htm';
const ref = (i: number) => `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
const R1 = ref(1);
const R2 = ref(2);
const R3 = ref(3);
const height = (m: number) => (m < 0 ? `${fmt(Math.round(feet(-m)))} ft (${fmt(-m)} m) below sea level` : `${fmt(Math.round(feet(m)))} ft (${fmt(m)} m)`);
const active2000 = (v: CountryVolcano) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000));
const plural = (t: string) => (/[ox]$/.test(t) ? `${t.toLowerCase()}es` : `${t.toLowerCase()}s`);
/** The Smithsonian's type without its plural and question marks: "Stratovolcano(es)" and "Stratovolcano?" are stratovolcanoes. */
const baseType = (t: string | null) => (t ? t.replace(/\((es|s|pyroclastic)\)|\?/g, '').trim() : 'Not given');

interface TypeRow {
  type: string;
  list: CountryVolcano[];
  since2000: number;
  now: number;
  tallest: CountryVolcano | null;
  busiest: CountryVolcano | null;
}

/** What a type is, by the USGS (2) or the Park Service (3); the Smithsonian type it matches, where the names match. */
const ABOUT: { name: string; gvp: string | null; text: string }[] = [
  {
    name: 'Stratovolcanoes (composite volcanoes)',
    gvp: 'Stratovolcano',
    text: `Tall, usually steep-sided cones built of layer on layer of lava flows, ash, cinders, blocks and volcanic bombs; some stand more than 8,000 ft above the land around them.${R2} They erupt many times over their lives.${R3}`,
  },
  {
    name: 'Shield volcanoes',
    gvp: 'Shield',
    text: `Built almost entirely of runny lava flows from the summit or from rift zones, so they spread into broad, gently sloping domes; the Hawaiian Islands, Kīlauea and Mauna Loa among them, are shields.${R2}`,
  },
  {
    name: 'Cinder cones',
    gvp: null,
    text: `The simplest type: cinders thrown from a single vent pile up into a cone that rarely rises more than about a thousand feet above the land around it.${R2} Most are built in one eruption.${R3} The Smithsonian’s list has no type by that name.`,
  },
  {
    name: 'Lava domes',
    gvp: 'Lava dome',
    text: `Lava too thick to flow away piles up over its vent. The USGS counts a dome as something an eruption does more than as a kind of volcano, and a dangerous one: its cooled crust can shatter as new lava pushes from inside.${R2}`,
  },
  {
    name: 'Calderas',
    gvp: 'Caldera',
    text: `A basin left when the ground falls into a magma chamber that an eruption has emptied; Crater Lake in Oregon is one.${R3}`,
  },
  {
    name: 'Volcanic fields',
    gvp: 'Volcanic field',
    text: `Many small vents that each erupt once, spread over an area that can reach hundreds of square miles; the field as a whole stays active for a long time. Craters of the Moon in Idaho is one.${R3}`,
  },
  {
    name: 'Maars and tuff rings',
    gvp: 'Maar',
    text: `Craters blasted below the level of the land around them by violent explosions, usually in a single eruption.${R3}`,
  },
  {
    name: 'Fissure vents',
    gvp: 'Fissure vent',
    text: `Lava pours from long cracks in the ground and builds no cone and no crater.${R3}`,
  },
  {
    name: 'Complex volcanoes',
    gvp: 'Complex',
    text: `Several volcanic centers so close together that what they erupt mixes; Trident in Alaska’s Katmai National Park is one.${R3}`,
  },
];

function figures() {
  const all = buildAllRows();
  const groups = new Map<string, CountryVolcano[]>();
  for (const v of all) groups.set(baseType(v.type), [...(groups.get(baseType(v.type)) ?? []), v]);
  const rows: TypeRow[] = [...groups.entries()]
    .map(([type, list]) => {
      const withHeight = list.filter((v) => v.elevation !== null);
      const withRecent = list.filter((v) => v.recent.length > 0);
      return {
        type,
        list,
        since2000: list.filter(active2000).length,
        now: list.filter((v) => v.continuing).length,
        tallest: withHeight.length ? withHeight.reduce((a, b) => ((b.elevation as number) > (a.elevation as number) ? b : a)) : null,
        busiest: withRecent.length ? withRecent.reduce((a, b) => (b.recent.length > a.recent.length ? b : a)) : null,
      };
    })
    .sort((a, b) => b.list.length - a.list.length || a.type.localeCompare(b.type));
  for (const a of ABOUT) if (a.gvp && !groups.has(a.gvp)) throw new Error(`Types page: no "${a.gvp}" on the Smithsonian's list`);
  return { all, rows, byType: new Map(rows.map((r) => [r.type, r])) };
}

export function typesMeta() {
  const { all, rows } = figures();
  const top = rows[0];
  return {
    title: 'Types of Volcanoes: Stratovolcano, Shield, Caldera and More',
    description: `What each type of volcano is, and how many of each the Smithsonian lists: ${top.list.length} of its ${fmt(all.length)} volcanoes are ${plural(top.type)}, the most common type.`,
  };
}

export default function TypesRecordPage() {
  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const { all, rows, byType } = figures();
  const { retrieved, gvpVersion } = sourceDates();
  const [first, second, third] = rows;
  const named = rows.filter((r) => r.type !== 'Not given');
  const share = (n: number) => Math.round((n / all.length) * 100);
  const vlink = (v: CountryVolcano) => (v.href ? `<a href="${v.href}">${v.name}</a>` : v.name);
  const vName = (v: CountryVolcano) => (v.href ? <Link href={v.href}>{v.name}</Link> : v.name);

  const answer =
    `<strong>Geologists usually sort volcanoes into four main kinds: cinder cones, composite volcanoes (stratovolcanoes), shield volcanoes and lava domes.</strong>${R2}` +
    ` The Smithsonian files its ${fmt(all.length)} volcanoes under ${named.length} types, and ${first.list.length}, ${share(first.list.length)}%, are ${plural(first.type)}, the most common by far, ahead of ${second.list.length} ${plural(second.type)} and ${third.list.length} ${plural(third.type)}.${R1}`;

  const bars = (n: number): RankBar[] => named.slice(0, n).map((r) => ({ label: r.type, value: r.list.length, text: fmt(r.list.length) }));

  const strato = byType.get('Stratovolcano') as TypeRow;
  const mostNow = rows.reduce((a, b) => (b.now > a.now ? b : a));
  const shield = byType.get('Shield') as TypeRow;
  const faq: [string, string][] = [
    ['What are the main types of volcanoes?', 'Cinder cones, composite volcanoes (also called stratovolcanoes), shield volcanoes and lava domes, by the USGS. The Park Service adds calderas, maars and tuff rings, fissure volcanoes and volcanic fields.'],
    ['What is the most common type of volcano?', `The stratovolcano: ${strato.list.length} of the ${fmt(all.length)} volcanoes on the Smithsonian’s list, ${share(strato.list.length)}%.`],
    ['What is the tallest stratovolcano?', `${strato.tallest!.name}, ${height(strato.tallest!.elevation as number)}, by the Smithsonian’s summit heights.`],
    ['What is the difference between a shield volcano and a stratovolcano?', `A shield is built of runny lava that spreads into a broad, gentle dome; a stratovolcano is a steeper cone of alternating lava, ash and rock. The Smithsonian lists ${shield.list.length} shields and ${strato.list.length} stratovolcanoes.`],
    ['Which type of volcano is erupting most often now?', `${plural(mostNow.type).replace(/^./, (c) => c.toUpperCase())}: ${mostNow.now} of the ${rows.reduce((n, r) => n + r.now, 0)} volcanoes erupting now, by the Smithsonian’s list.`],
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
          { name: 'Types of volcanoes', path: `/${TYPES_SLUG}` },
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
              <li aria-current="page">Types of volcanoes</li>
            </ol>
          </nav>
          <h1 className="va-h1">Types of volcanoes</h1>
          <p className="va-dataline">
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">The most common type on the Smithsonian’s list</p>
            <p className="va-years va-years-long">
              <span className="va-yearsnum va-yearsnum-long va-yearsnum-xl" style={{ ['--va-digits' as string]: String(first.list.length).length + 0.3 }}>
                {first.list.length}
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
              <span className="va-yearsunit">{plural(first.type)}</span>
            </p>
            <p className="va-hand va-note1">{share(first.list.length)}% of all volcanoes</p>
          </div>
          <p className="va-answer" dangerouslySetInnerHTML={{ __html: answer }} />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <RankBars items={bars(12)} title="Volcanoes on the Smithsonian's list by type" />
              <RankBars items={bars(8)} title="Volcanoes on the Smithsonian's list by type" small />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p
            className="va-figcap"
            dangerouslySetInnerHTML={{
              __html: `Volcanoes on the Smithsonian’s list by the type it gives each one, the ${Math.min(12, named.length)} largest types.${R1} The full count of all ${named.length} types is in the table below.`,
            }}
          />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-kinds">
            <div>
              <h2 className="va-h2">What each type of volcano is</h2>
              <div className="va-faqgrid">
                {ABOUT.map((a) => {
                  const r = a.gvp ? byType.get(a.gvp) : null;
                  const data = r
                    ? ` The Smithsonian lists ${r.list.length}${r.tallest ? `; the tallest is ${vlink(r.tallest)}, ${height(r.tallest.elevation as number)}` : ''}${r.busiest && r.busiest.recent.length > 1 ? `, and ${vlink(r.busiest)} has erupted most since 1900, ${r.busiest.recent.length} times` : ''}.${R1}`
                    : '';
                  return (
                    <div className="va-qa" key={a.name}>
                      <h3>{a.name}</h3>
                      <p dangerouslySetInnerHTML={{ __html: a.text + data }} />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="va-wide" id="va-types">
            <div>
              <h2 className="va-h2">Every type on the Smithsonian’s list</h2>
              <p className="va-tcap" id="va-t-types">
                The {named.length} types, most volcanoes first
              </p>
              <div className="va-scroll" role="region" aria-labelledby="va-t-types" tabIndex={0}>
                <table className="va-table" aria-labelledby="va-t-types">
                  <thead>
                    <tr>
                      <th scope="col">Type</th>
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
                      <th scope="col">Most eruptions since 1900</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.type}>
                        <td>{r.type}</td>
                        <td className="va-num">{r.list.length}</td>
                        <td className="va-num">{r.since2000}</td>
                        <td className="va-num">{r.now}</td>
                        <td>
                          {r.tallest ? (
                            <>
                              {vName(r.tallest)}, {height(r.tallest.elevation as number)}
                            </>
                          ) : (
                            'not given'
                          )}
                        </td>
                        <td>
                          {r.busiest ? (
                            <>
                              {vName(r.busiest)}, {r.busiest.recent.length}
                            </>
                          ) : (
                            'none since 1900'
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
                  __html: `Source: Global Volcanism Program, Volcanoes of the World v. ${gvpVersion}, retrieved ${MONTHS[retrieved[1]]} ${retrieved[0]}.${R1} Types are the Smithsonian’s, with singular and plural forms counted together (“Stratovolcano(es)” with “Stratovolcano”); eruptions are confirmed eruptions that began in or after 1900.`,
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
                  U.S. Geological Survey, Volcano Hazards Program.{' '}
                  <a href={USGS_TYPES} rel="noopener">
                    About volcanoes: what are the main types of volcanoes?
                  </a>
                </li>
                <li id="va-src-3">
                  National Park Service.{' '}
                  <a href={NPS_TYPES} rel="noopener">
                    Types of volcanoes
                  </a>
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  <strong>Types:</strong> the primary type the Smithsonian gives each volcano.
                </li>
                <li>
                  <strong>Active since 2000:</strong> a confirmed eruption that started, ended or continued in or after 2000; erupting now: an eruption the list
                  marks as continuing.
                </li>
              </ul>
            </div>
            <p className="va-srcline">Smithsonian data retrieved {longDate(retrieved)}; USGS and Park Service pages read December 4, 2026.</p>
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">
              More to explore
            </h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  <li>
                    <Link href="/volcanoes">List of volcanoes</Link>
                  </li>
                  <li>
                    <Link href="/volcanic-explosivity-index">Volcanic Explosivity Index (VEI)</Link>
                  </li>
                  <li>
                    <Link href="/tallest-volcanoes">Tallest volcanoes in the world</Link>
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
