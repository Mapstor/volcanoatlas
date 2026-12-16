import Link from 'next/link';
import { preload } from 'react-dom';
import './record.css';
import JsonLd, { breadcrumbLd } from '@/components/JsonLd';
import LazyMap from '@/components/record/LazyMap';
import { SectionDrawing, Timeline } from '@/components/record/figures';
import { getVolcanoList } from '@/lib/data';
import { endLabel, fmt, isoToYmd, longDate, METHOD_LABEL, MONTHS, NOAA_TOLL, startLabel } from '@/lib/eruptions';
import { buildRecordData, fill, noaaDate, plain, possessive, rich, type RecordProfile, type RecordSection } from '@/lib/recordProfile';
import { countryHref, resolveInternalPath } from '@/lib/routes';
import { AUTHOR, SITE_URL, gvpVolcanoUrl } from '@/lib/site';
import CiteThis from '@/components/record/CiteThis';
import { getUsgsStatus } from '@/lib/usgs';
import { getWeeklyEntry } from '@/lib/weekly';
// the day this page was built, shown in the reference until the browser puts in the reader's own date
const BUILT = new Date();

/**
 * A rebuilt volcano profile ("record page"). Text comes from data/profiles/<slug>.json, every number from
 * data/sources/ through lib/recordProfile.ts. Look: DESIGN.md.
 */

const NOAA_EVENT = 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-more-info/';
const WEEKLY_HOME = 'https://volcano.si.edu/reports_weekly.cfm';
/** Where a USGS alert level stands among the four the agency uses. */
const USGS_RANK: Record<string, string> = { NORMAL: 'the lowest', ADVISORY: 'the second', WATCH: 'the third', WARNING: 'the highest' };

/** Country names that take an article in running text: "in the Philippines", "in the United States". */
const withArticle = (country: string) =>
  /^(Philippines|United States|United Kingdom|Solomon Islands|Netherlands|Comoros|Maldives|Marshall Islands)$/.test(country) ? `the ${country}` : country;

/** A date in a table cell stays on one line; a marker in brackets after it ("(uncertain)") may drop to a second line. */
const dateCell = (text: string) => text.replace(/ (?!\()/g, '\u00a0');

/** A length of time in a table cell breaks between its parts, never inside one: "at least | about 3 years | 11 months | so far". */
const tie = (text: string) =>
  text
    .replace(/\bat (least|most)\b/g, 'at\u00a0$1')
    .replace(/\b(about|so) (?=\S)/g, '$1\u00a0')
    .replace(/(\d) (years?|months?|days?|minutes?)\b/g, '$1\u00a0$2');

function Html({ html, as: Tag = 'p', className }: { html: string; as?: 'p' | 'span' | 'li' | 'figcaption'; className?: string }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default async function RecordPage({ profile }: { profile: RecordProfile }) {
  const data = buildRecordData(profile);
  const { volcano, stats, noaa, ctx, retrieved } = data;
  const weekly = await getWeeklyEntry(profile.volcano_number);
  const usgs = volcano.country === 'United States' ? await getUsgsStatus(profile.volcano_number) : null;
  // Without a live USGS level, the dated check of the volcano's own observatory goes into the status box at the top.
  const checkInBox = !usgs && Boolean(profile.since_check);

  // Sources are numbered in the order of the profile's list. The two live reports are listed only when they are cited.
  const sources = profile.sources.filter((source) => (source.id !== 'weekly' || weekly) && (source.id !== 'hans' || usgs));
  const ids = sources.map((source) => source.id);
  const r = (text: string) => rich(text, ctx, ids);
  const refNumber = (id: string) => ids.indexOf(id) + 1;
  const ref = (id: string) => (ids.includes(id) ? `<sup class="va-ref"><a href="#va-src-${refNumber(id)}" aria-label="Source ${refNumber(id)}">${refNumber(id)}</a></sup>` : '');

  preload('/fonts/archivo-latin-wght-normal.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/caveat-700-basic.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });

  const path = `/volcano/${profile.slug}`;
  const name = profile.name;
  const countryLink = countryHref(volcano.country);
  const gvpUrl = gvpVolcanoUrl(profile.volcano_number);
  const retrievedMonth = `${MONTHS[retrieved[1]]} ${retrieved[0]}`;
  const gvpLine = `Source: Global Volcanism Program, Volcanoes of the World v. ${ctx.gvp_version}, retrieved ${retrievedMonth}.${ref('gvp')}`;
  const vei = resolveInternalPath('/volcanic-explosivity-index');

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Countries', path: '/countries' },
    ...(countryLink ? [{ name: volcano.country, path: countryLink }] : []),
    { name, path },
  ];

  const keyFacts: [string, string][] = [];
  const fact = (label: string, value: string | undefined | false) => {
    if (value) keyFacts.push([label, value]);
  };
  fact('Type', ctx.type);
  // a top under the sea (East Epi) is a depth, printed as such
  fact('Summit', ctx.summit_ft ? `${ctx.summit_ft} ft (${ctx.summit_m} m)` : ctx.summit_below_ft && `${ctx.summit_below_ft} ft (${ctx.summit_below_m} m) below sea level`);
  fact('Base', ctx.base_ft && `about ${ctx.base_ft} ft (${ctx.base_m} m) below sea level`);
  fact('Above the land around it', ctx.rise_ft && `about ${ctx.rise_ft} ft (${ctx.rise_m} m)`);
  fact('Current eruption', ctx.cur_since && `since ${ctx.cur_since}`);
  // a volcano with no eruption on the list is "Unknown", the Smithsonian's own word for it, never a blank
  fact('Last eruption', !ctx.cur_start && (ctx.agency_last || ctx.last_span || (ctx.n_all === '0' && 'Unknown')));
  // an observatory's later eruption leads (D-68); the newest on the Smithsonian's list stays beside it
  fact('Newest on the Smithsonian’s list', Boolean(ctx.agency_last) && ctx.last_span);
  fact('Recorded eruptions', ctx.n_all);
  fact('Largest recorded', ctx.max_vei && `VEI ${ctx.max_vei}${ctx.max_vei_note ?? ''}`);
  fact('Main rock', ctx.rock);
  fact('Coordinates', ctx.coords);
  fact('Smithsonian no.', String(profile.volcano_number));

  // The "where" section (the one with the map) sits right under the strip; the rest follow in the profile's order.
  const where = profile.sections.find((section) => section.map);
  const sections = profile.sections.filter((section) => section !== where);
  // where the key facts come from: the Smithsonian, plus the observatory for a summit or base height of its own
  const summitSource = profile.facts.summit_source;
  const baseSource = ctx.base_ft ? profile.facts.base_source : undefined;
  const summitBy = `${profile.facts.summit_source_name ?? 'the observatory'} for the summit`;
  const baseBy = `${profile.facts.base_source_name ?? 'the observatory'} for the base`;
  const gvpFirst = `Sources: Smithsonian Global Volcanism Program;${ref('gvp')}`;
  const factsSourceBase =
    summitSource && baseSource
      ? profile.facts.summit_source_name === profile.facts.base_source_name
        ? `${gvpFirst} ${summitBy}${ref(summitSource)} and the base.${ref(baseSource)}`
        : `${gvpFirst} ${summitBy};${ref(summitSource)} ${baseBy}.${ref(baseSource)}`
      : summitSource
        ? `${gvpFirst} ${summitBy}.${ref(summitSource)}`
        : baseSource
          ? `${gvpFirst} ${baseBy}.${ref(baseSource)}`
          : `Source: Smithsonian Global Volcanism Program.${ref('gvp')}`;
  // the observatory named for the last eruption (D-68): the last attribution's full stop becomes a semicolon
  const agency = profile.agency_last;
  const agencyBy = agency ? `${agency.name} for the last eruption.${ref(agency.source)}` : '';
  const factsSource = !agency
    ? factsSourceBase
    : summitSource || baseSource
      ? `${factsSourceBase.replace(/\.(<sup class="va-ref">(?:(?!<sup).)*<\/sup>)$/, ';$1')} ${agencyBy}`
      : `${gvpFirst} ${agencyBy}`;
  const factsFrom = data.ground?.from === 'etopo' ? `${factsSource} Height above the land around it: calculated from NOAA’s elevation grid.${ref('etopo')}` : factsSource;
  // the headline number: a number in the thousands (Chimborazo: "1,500") is set smaller, and its ring is as wide as its
  // digits, with the thousands separator counted as a third of one
  const bigNumber = plain(profile.big.number, ctx);
  const bigThousands = bigNumber.includes(',');
  const bigDigits = bigThousands ? bigNumber.replace(/[^0-9]/g, '').length + 0.3 : bigNumber.length;
  const mapDetail = `${ctx.coords}${ctx.summit_ft ? `, summit ${ctx.summit_ft} ft (${ctx.summit_m} m)` : ctx.summit_below_ft ? `, top ${ctx.summit_below_ft} ft (${ctx.summit_below_m} m) below sea level` : ''}`;
  const bigMap = `https://www.openstreetmap.org/?mlat=${volcano.lat}&mlon=${volcano.lon}#map=9/${volcano.lat}/${volcano.lon}`;

  // every other volcano with a profile page in the country, rebuilt pages without an old profile included
  const others = (await getVolcanoList())
    .filter((v) => v.hero.country === volcano.country && v.slug !== profile.slug)
    .map((v) => ({ slug: v.slug, name: v.hero.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const explore = [
    { href: '/latest-eruptions', text: 'Latest weekly eruption reports' },
    { href: '/most-active-volcanoes', text: 'Most active volcanoes' },
    { href: '/types-of-volcanoes', text: 'Types of volcanoes' },
    { href: '/map', text: 'World volcano map' },
  ]
    .map((link) => ({ ...link, href: resolveInternalPath(link.href) }))
    .filter((link): link is { href: string; text: string } => link.href !== null);

  const placeLd = {
    '@context': 'https://schema.org',
    '@type': 'Place',
    '@id': `${SITE_URL}${path}#place`,
    name,
    description: plain(profile.description, ctx),
    url: `${SITE_URL}${path}`,
    additionalType: 'https://schema.org/Volcano',
    geo: {
      '@type': 'GeoCoordinates',
      latitude: volcano.lat,
      longitude: volcano.lon,
      ...(data.summit ? { elevation: data.summit.m } : {}),
    },
    containedInPlace: { '@type': 'Country', name: volcano.country },
    sameAs: [gvpUrl],
  };
  const articleLd = profile.reviewed
    ? {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: plain(profile.title, ctx),
        description: plain(profile.description, ctx),
        mainEntityOfPage: `${SITE_URL}${path}`,
        dateModified: profile.reviewed,
        author: { '@type': 'Person', '@id': `${SITE_URL}${AUTHOR.page}#author`, name: AUTHOR.name, url: `${SITE_URL}${AUTHOR.page}` },
        about: { '@id': `${SITE_URL}${path}#place` },
      }
    : null;
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: profile.faq.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: plain(answer, ctx) },
    })),
  };

  // A table that prints "(or earlier)" or "(or later)" says under it what the mark means: the Smithsonian gives such a
  // date as a limit ("in or before", "on or before", "on or after").
  const limitNote = (labels: string[], withLengths = false) =>
    labels.some((label) => /\(or (earlier|later)\)/.test(label))
      ? ` “Or earlier” and “or later” are the Smithsonian’s limits on a date: on or before the one shown, or on or after it.${
          withLengths ? ' A length or gap counted from such a date is a limit too, and says “at least” or “at most”.' : ''
        }`
      : '';

  // newest rows only when the profile asks for that
  const periodRows = profile.table?.rows ? stats.periods.slice(-profile.table.rows) : stats.periods;
  const shortened = periodRows.length < stats.periods.length;
  // two approximate dates in one row ("about Jan 5, 1999" to "about Feb 24, 1999") make the table wider than the
  // text column; only then may its last heading take two lines
  const wideDates = periodRows.some((row) => row.startText.startsWith('about ') && row.endText.startsWith('about '));
  const periodsTable = periodRows.length > 0 && (
    <>
      <p className="va-tcap" id="va-t-periods">
        {shortened ? `${possessive(name)} last ${periodRows.length} eruptions` : `${possessive(name)} eruptions since ${ctx.open_before ?? periodRows[0].start[0]}`}
      </p>
      <div className="va-scroll" role="region" aria-labelledby="va-t-periods" tabIndex={0}>
        <table className="va-table" aria-labelledby="va-t-periods">
          <thead>
            <tr>
              <th scope="col">Started</th>
              <th scope="col">Ended</th>
              <th scope="col" className="va-dur">Lasted</th>
              <th scope="col" className="va-dur">{profile.table?.gap_label ?? 'Pause that followed'}</th>
              <th scope="col" className={wideDates ? 'va-num va-wraps' : 'va-num'}>Largest VEI</th>
            </tr>
          </thead>
          <tbody>
            {periodRows.map((row, i) => (
              <tr key={row.eruption.n}>
                <td className="va-when">{dateCell(row.startText)}</td>
                <td className="va-when">{dateCell(row.endText)}</td>
                {/* a continuing eruption is counted to today, like the page's main number */}
                <td className="va-dur">
                  {tie(
                    row.continuing && ctx.cur_number
                      ? `${(row.eruption.sdmod ?? row.eruption.smod) === '<' ? 'at least ' : ''}${ctx.cur_number} ${ctx.cur_unit} so far`
                      : i === periodRows.length - 1 && profile.table?.last_length
                        ? profile.table.last_length
                        : row.length,
                  )}
                </td>
                <td className="va-dur">
                  {row.continuing
                    ? ''
                    : tie(
                        row.pauseAfter ??
                          (i === periodRows.length - 1 && ctx.agency_gap
                            ? `${ctx.agency_gap}, to ${ctx.agency_last}`
                            : i === periodRows.length - 1 && ctx.quiet_span
                              ? `${ctx.quiet_span} so far`
                              : 'none'),
                      )}
                </td>
                <td className="va-num">{row.eruption.vei ?? 'not given'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Html
        className="va-srcline"
        html={`${gvpLine} ${plain(profile.table?.calc_note ?? 'Lengths and gaps are calculated from its dates.', ctx)}${
          ctx.agency_gap && profile.agency_last
            ? ` The last gap runs to the eruption of ${ctx.agency_last} that ${profile.agency_last.name} lists and the Smithsonian’s list does not have.${ref(profile.agency_last.source)}`
            : ''
        }${limitNote(periodRows.flatMap((row) => [row.startText, row.endText]), true)} VEI is the ${vei ? `<a href="${vei}">Volcanic Explosivity Index</a>` : 'Volcanic Explosivity Index'}.`}
      />
    </>
  );

  const noaaTable = noaa.length > 0 && (
    <>
      <p className="va-tcap" id="va-t-noaa">
        Significant events at {name} in NOAA’s database, {ctx.noaa_first === ctx.noaa_last ? ctx.noaa_first : `${ctx.noaa_first} to ${ctx.noaa_last}`}
      </p>
      <div className="va-scroll" role="region" aria-labelledby="va-t-noaa" tabIndex={0}>
        <table className="va-table" aria-labelledby="va-t-noaa">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col" className="va-num">VEI</th>
              <th scope="col" className="va-num">Deaths recorded</th>
              <th scope="col">Tsunami recorded</th>
            </tr>
          </thead>
          <tbody>
            {noaa.map((event) => (
              <tr key={event.id}>
                <td>
                  <a href={`${NOAA_EVENT}${event.id}`} rel="noopener">{noaaDate(event)}</a>
                </td>
                <td className="va-num">{event.vei ?? 'not given'}</td>
                {event.deaths > 0 || !event.dd || !NOAA_TOLL[event.dd] ? (
                  <td className="va-num">{event.deaths > 0 ? fmt(event.deaths) : 'none'}</td>
                ) : (
                  <td className="va-num va-toll">
                    {NOAA_TOLL[event.dd][0]} <small>({NOAA_TOLL[event.dd][1]})</small>
                  </td>
                )}
                <td>{event.tsunami ? 'yes' : 'no'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Html
        className="va-srcline"
        html={`Source: NOAA NCEI/WDS Global Significant Volcanic Eruptions Database, retrieved ${retrievedMonth}.${ref('noaa')} NOAA counts an eruption as significant if it killed someone, did about $1 million or more in damage, reached VEI 6, caused a tsunami or came with a significant earthquake.${noaa.some((event) => event.deaths > 0 || event.dd) ? ' Its totals count deaths from the eruption and from indirect causes that followed it, such as famine and disease.' : ''}${noaa.some((event) => !event.deaths && event.dd) ? ' Where it has no count, the table gives NOAA’s own description of the toll.' : ''} Each date opens NOAA’s page for that event.`}
      />
    </>
  );

  const recordTable = (
    <details className="va-details">
      <summary>{stats.all.length === 1 ? 'Show the one eruption' : <>Show all {stats.all.length} eruptions</>}</summary>
      <p className="va-tcap" id="va-t-record">
        Every eruption of {name} in the Smithsonian’s record
      </p>
      <div className="va-scroll" role="region" aria-labelledby="va-t-record" tabIndex={0}>
        <table className="va-table" aria-labelledby="va-t-record">
          <thead>
            <tr>
              <th scope="col">Started</th>
              <th scope="col">Ended</th>
              <th scope="col" className="va-num">VEI</th>
              <th scope="col">How it was dated</th>
            </tr>
          </thead>
          <tbody>
            {stats.all.map((eruption) => (
              <tr key={eruption.n}>
                <td>{startLabel(eruption)}</td>
                <td>{endLabel(eruption)}</td>
                <td className="va-num">
                  {eruption.vei ?? 'not given'}
                  {eruption.veiq === '?' ? '?' : ''}
                </td>
                <td className="va-dur">{eruption.method ? (METHOD_LABEL[eruption.method] ?? eruption.method.toLowerCase()) : 'not given'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Html className="va-srcline" html={`${gvpLine} “Uncertain” or a question mark means the Smithsonian marks the date or size as uncertain.${limitNote(stats.all.flatMap((eruption) => [startLabel(eruption), endLabel(eruption)]))} Where only a month or a year is shown, that is all the record gives.`} />
    </details>
  );

  const tables: Record<NonNullable<RecordSection['table']>, React.ReactNode> = { periods: periodsTable, noaa: noaaTable, record: recordTable };

  const callouts = (
    <div className="va-aside">
      {profile.callout_note && <p className="va-hand va-note2">{plain(profile.callout_note, ctx)}</p>}
      {profile.callouts.map((callout) => (
        <aside className="va-callout" key={callout.unit + callout.number}>
          <p className="va-cnum">
            {plain(callout.number, ctx)} <span>{callout.unit}</span>
          </p>
          <p className="va-ctxt">{plain(callout.text, ctx)}</p>
          <Html className="va-csrc" html={r(callout.source)} />
        </aside>
      ))}
    </div>
  );

  return (
    <>
      <JsonLd data={placeLd} />
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={faqLd} />
      {articleLd && <JsonLd data={articleLd} />}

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
          <h1 className="va-h1">{profile.h1}</h1>
          <p className="va-dataline">
            {profile.reviewed && (
              <>
                By <Link href={`${AUTHOR.page}#author`}>{AUTHOR.name}</Link>, {AUTHOR.credential}
                <span className="va-dot"> · </span>Reviewed {longDate(isoToYmd(profile.reviewed))}
                <span className="va-dot"> · </span>
              </>
            )}
            Data retrieved {longDate(retrieved)}
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>

          <div className="va-big">
            <p className="va-since">{plain(profile.big.line, ctx).replace(/\bat least\b/g, 'at\u00a0least')}</p>
            <p className={`va-years${bigNumber.length >= 3 ? ' va-years-long' : ''}`}>
              <span
                className={`va-yearsnum${bigNumber.length >= 3 ? ' va-yearsnum-long' : ''}${bigThousands ? ' va-yearsnum-xl' : ''}`}
                style={{ ['--va-digits' as string]: bigDigits }}
              >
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
              <span className="va-yearsunit">{plain(profile.big.unit, ctx)}</span>
            </p>
            <p className="va-hand va-note1">
              {weekly && !weekly.stale && profile.big.note_weekly ? fill(profile.big.note_weekly, { ...ctx, period: weekly.periodShort }) : plain(profile.big.note, ctx)}
            </p>
          </div>

          <Html className="va-answer" html={r(profile.answer)} />

          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <Timeline data={data} />
              <Timeline data={data} small />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <Html className="va-figcap" html={r(profile.timeline.caption)} />
        </header>

        {/* two columns that each pack upward: map, status and summary on the left; drawing and key facts on the right.
            On a phone the four parts stack in the order map, drawing, status and summary, key facts (record.css). */}
        <div className="va-band">
          <div className="va-flowcol">
          {where && (
            <section className="va-where" id={`va-${where.id}`} aria-labelledby="va-where-h">
              <LazyMap name={name} lat={volcano.lat} lon={volcano.lon} zoom={profile.map_zoom ?? 7} detail={mapDetail} label={profile.map_label} />
              <h2 id="va-where-h">{where.h}</h2>
              {where.paras.map((para, i) => (
                <Html key={i} html={r(para)} />
              ))}
              <p className="va-srcline">
                <a href={bigMap} rel="noopener">
                  Larger map on OpenStreetMap
                </a>
              </p>
            </section>
          )}
          <div className="va-bandtext">
            {/* Status box: the USGS alert level read live for a US volcano; otherwise what the volcano's own observatory
                showed on the day its page was read; and the weekly report when the volcano is in it. */}
            {(weekly || usgs || checkInBox) && (
              <div className="va-weekly">
                {checkInBox && profile.since_check && <Html html={r(profile.since_check)} />}
                {usgs && (
                  <p>
                    <strong>
                      USGS alert level: {usgs.alertLevel}, aviation color code {usgs.colorCode}.
                    </strong>{' '}
                    From the {usgs.observatory}’s notice of {usgs.noticeDate} (UTC).
                    <span dangerouslySetInnerHTML={{ __html: ref('hans') }} />
                    {USGS_RANK[usgs.alertLevel] ? ` ${usgs.alertLevel} is ${USGS_RANK[usgs.alertLevel]} of the agency’s four alert levels.` : ''}
                  </p>
                )}
                {/* A feed that has stopped is not "the latest": the Smithsonian's site can carry newer reports than its feed. */}
                {weekly && (
                  <p>
                    <strong>{weekly.stale ? `Weekly report of ${weekly.period}.` : `Latest weekly report: ${weekly.period}.`}</strong> {name}{' '}
                    {weekly.stale ? 'was' : 'is'} in the Smithsonian / USGS Weekly Volcanic Activity Report for that week
                    {weekly.section ? `, listed as “${weekly.section}”` : ''}.
                    <span dangerouslySetInnerHTML={{ __html: ref('weekly') }} />
                    {weekly.stale &&
                      ` The Smithsonian’s feed has not been updated since ${weekly.published}, so this may not be its newest report: its site may have later ones.`}
                  </p>
                )}
                <p className="va-weeklylinks">
                  {usgs && (
                    <a href={usgs.noticeUrl} rel="noopener">
                      Read the USGS notice
                    </a>
                  )}
                  {weekly && (
                    <>
                      <a href={weekly.link} rel="noopener">
                        Read the {name} entry
                      </a>
                      <Link href="/latest-eruptions">All volcanoes in that report</Link>
                    </>
                  )}
                </p>
              </div>
            )}
            <Html className="va-lede" html={r(profile.lede)} />
          </div>
          </div>
          <div className="va-flowcol">
          {profile.section.kind !== 'none' && (
            <figure className="va-fig va-bandfig">
              <SectionDrawing data={data} />
              <SectionDrawing data={data} compact />
              <Html as="figcaption" html={r(profile.section.caption ?? '')} />
            </figure>
          )}
          <section className="va-factbox" aria-labelledby="va-facts-h">
            <h2 id="va-facts-h">{name} key facts</h2>
            <dl className="va-facts">
              {keyFacts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Html className="va-csrc" html={factsFrom} />
          </section>
          </div>
        </div>

        <div className="va-main">
          {sections.map((section) => (
            <section className="va-sec-block" id={`va-${section.id}`} key={section.id}>
              {section.aside === 'callouts' && callouts}
              <div className="va-col">
                <h2 className="va-h2">{section.h}</h2>
                {section.paras.map((para, i) => (
                  <Html key={i} html={r(para)} />
                ))}
                {section.table && tables[section.table]}
                {section.note && <Html className="va-note" html={r(section.note)} />}
              </div>
            </section>
          ))}

          <section className="va-wide" id="va-faq">
            <h2 className="va-h2">{profile.faq_h}</h2>
            <div className="va-faqgrid">
              {profile.faq.map(([question, answer]) => (
                <div className="va-qa" key={question}>
                  <h3>{question}</h3>
                  <p>{plain(answer, ctx)}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="va-wide" id="va-sources">
            <h2 className="va-h2">Sources and how the numbers were calculated</h2>
            <div className="va-srcgrid">
              <ol className="va-srclist">
                {sources.map((source, i) => (
                  <li id={`va-src-${i + 1}`} key={source.id}>
                    {source.publisher}.{' '}
                    <a href={source.id === 'weekly' ? WEEKLY_HOME : source.id === 'hans' && usgs ? usgs.noticeUrl : source.url} rel="noopener">
                      {plain(source.title, ctx)}
                      {source.id === 'weekly' && weekly ? `, ${weekly.period}` : ''}
                      {source.id === 'hans' && usgs ? `, notice of ${usgs.noticeDate}` : ''}
                    </a>
                    .
                  </li>
                ))}
              </ol>
              <ul className="va-calc">
                {(profile.since_check && !checkInBox ? [profile.since_check, ...profile.calc] : profile.calc).map((line, i) => (
                  <Html as="li" key={i} html={r(line)} />
                ))}
              </ul>
            </div>
            <p className="va-srcline">
              Smithsonian and NOAA data retrieved {longDate(retrieved)}. The other sources were read on {longDate(isoToYmd(profile.observatory_read))}.
            </p>
            <CiteThis title={profile.h1} url={`${SITE_URL}${path}`} built={[BUILT.getUTCFullYear(), BUILT.getUTCMonth() + 1, BUILT.getUTCDate()]} />
          </section>

          {(others.length > 0 || explore.length > 0) && (
            <nav className="va-wide va-related" aria-labelledby="va-related-h">
              <h2 className="va-h2" id="va-related-h">More volcanoes</h2>
              <div className="va-relgrid">
                {others.length > 0 && (
                  <div>
                    <h3>In {withArticle(volcano.country)}</h3>
                    <ul>
                      {others.map((other) => (
                        <li key={other.slug}>
                          <Link href={`/volcano/${other.slug}`}>{other.name}</Link>
                        </li>
                      ))}
                      {countryLink && (
                        <li>
                          <Link href={countryLink}>
                            All {ctx.n_country} volcanoes in {withArticle(volcano.country)}
                          </Link>
                        </li>
                      )}
                    </ul>
                  </div>
                )}
                {explore.length > 0 && (
                  <div>
                    <h3>Around the world</h3>
                    <ul>
                      {explore.map((link) => (
                        <li key={link.href}>
                          <Link href={link.href}>{link.text}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </nav>
          )}
        </div>
      </article>
    </>
  );
}
