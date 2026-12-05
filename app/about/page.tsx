import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import TextPage from '@/components/TextPage';
import { getAllCountries, getVolcanoList } from '@/lib/data';
import { totalVolcanoes } from '@/lib/countryRecord';
import { fmt, longDate, sourceDates } from '@/lib/eruptions';
import { AUTHOR, SITE_URL, pageMeta } from '@/lib/site';

export const metadata = pageMeta({
  title: 'About VolcanoAtlas: Who Runs It and Where the Data Comes From',
  description: 'What VolcanoAtlas is, who reviews its pages, which agencies its volcano data comes from, how the site is made and how to report a mistake.',
  path: '/about',
});

const SOURCES: { name: string; what: string; url: string }[] = [
  { name: 'Global Volcanism Program, Smithsonian Institution', what: 'Volcanoes of the World: every volcano, its type, height and position, and its eruptions with their dates and VEI', url: 'https://volcano.si.edu/' },
  { name: 'Smithsonian Institution and U.S. Geological Survey', what: 'the Weekly Volcanic Activity Report', url: 'https://volcano.si.edu/reports_weekly.cfm' },
  { name: 'U.S. Geological Survey, Volcano Hazards Program', what: 'alert levels for US volcanoes, and what volcano types and the VEI mean', url: 'https://www.usgs.gov/programs/VHP/volcano-updates' },
  { name: 'NOAA National Centers for Environmental Information', what: 'the significant volcanic eruptions database: deaths and damage', url: 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-search' },
  { name: 'NOAA ETOPO 2022', what: 'the height of the land and sea floor around each volcano', url: 'https://doi.org/10.25921/fd45-gt74' },
  { name: 'Volcano observatories', what: 'bulletins and reports, named and linked on the volcano pages that use them', url: '' },
];

export default async function AboutPage() {
  const [profiles, countries] = await Promise.all([getVolcanoList(), getAllCountries()]);
  const { retrieved, gvpVersion } = sourceDates();
  const authorLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE_URL}${AUTHOR.page}#author`,
    name: AUTHOR.name,
    url: `${SITE_URL}${AUTHOR.page}`,
    alumniOf: { '@type': 'CollegeOrUniversity', name: AUTHOR.university },
    hasCredential: AUTHOR.degrees.map((degree) => ({ '@type': 'EducationalOccupationalCredential', credentialCategory: 'degree', name: degree })),
    sameAs: [AUTHOR.profile],
  };

  return (
    <>
      <JsonLd data={authorLd} />
      <TextPage
        path="/about"
        crumb="About"
        title="About VolcanoAtlas"
        lede={
          <p>
            <strong>VolcanoAtlas is a free reference to the world’s volcanoes</strong>, built on the records of the Smithsonian, the US Geological Survey,
            NOAA and the volcano observatories. Every number on it names its source.
          </p>
        }
        sections={[
          {
            id: 'va-what',
            h2: 'What is on the site',
            body: (
              <ul>
                <li>
                  A <Link href="/map">world map</Link> and a <Link href="/volcanoes">full list</Link> of the {fmt(totalVolcanoes())} volcanoes on the
                  Smithsonian’s list.
                </li>
                <li>
                  {fmt(profiles.length)} volcano profiles and {fmt(countries.length)} <Link href="/countries">country pages</Link>.
                </li>
                <li>
                  World rankings, from the <Link href="/active-volcanoes">volcanoes erupting now</Link> to the{' '}
                  <Link href="/deadliest-eruptions">deadliest eruptions</Link>, and <Link href="/latest-eruptions">this week’s activity report</Link>.
                </li>
              </ul>
            ),
          },
          {
            id: 'va-data',
            h2: 'Where the data comes from',
            body: (
              <>
                <ul>
                  {SOURCES.map((s) => (
                    <li key={s.name}>
                      {s.url ? (
                        <a href={s.url} rel="noopener">
                          {s.name}
                        </a>
                      ) : (
                        s.name
                      )}
                      : {s.what}.
                    </li>
                  ))}
                </ul>
                <p>
                  The Smithsonian’s list is version {gvpVersion}, retrieved {longDate(retrieved)}. Each page lists its sources at the end, with how every
                  calculated number was worked out.
                </p>
              </>
            ),
          },
          {
            id: 'va-who',
            h2: 'Who reviews the pages',
            body: (
              <>
                <p>
                  VolcanoAtlas is run by {AUTHOR.name}. He holds a {AUTHOR.degrees[0]}, and a {AUTHOR.degrees[1]}, both at the {AUTHOR.university}, Slovenia.
                  A page carries his name and a review date only after he has read it.
                </p>
                <p>
                  <a href={AUTHOR.profile} rel="me noopener">
                    {AUTHOR.name} on LinkedIn
                  </a>
                  .
                </p>
              </>
            ),
          },
          {
            id: 'va-made',
            h2: 'How the site is made',
            body: (
              <p>
                The texts were drafted with AI assistance. A page-by-page check of every figure against its source began in November 2026, and
                corrections are published as soon as they are found.
              </p>
            ),
          },
          {
            id: 'va-not',
            h2: 'What VolcanoAtlas is not',
            body: (
              <p>
                VolcanoAtlas is not a monitoring agency and issues no warnings or forecasts. If you live near a volcano or plan to visit one, follow its
                observatory and your civil protection authority.
              </p>
            ),
          },
          {
            id: 'va-mistake',
            h2: 'Report a mistake',
            body: (
              <p>
                Found a wrong number or a broken page? Write to <a href="mailto:info@volcanosatlas.com">info@volcanosatlas.com</a>, or see the{' '}
                <Link href="/contact">contact page</Link>.
              </p>
            ),
          },
        ]}
      />
    </>
  );
}
