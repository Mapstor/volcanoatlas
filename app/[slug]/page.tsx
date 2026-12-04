import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSpecialPage, getAllSpecialPages, getCountryBySlug, getAllCountries } from '@/lib/data';
import RankingTable from '@/components/RankingTable';
import ContentSections from '@/components/ContentSections';
import MapSection from '@/components/MapSection';
import { breakUpLongParagraphs } from '@/lib/textUtils';
import { RichText } from '@/components/RichText';
import JsonLd, { breadcrumbLd, faqLd } from '@/components/JsonLd';
import { eruptionGroup, getGvpByName } from '@/lib/gvp';
import { countryHref, resolveInternalPath, volcanoHref } from '@/lib/routes';
import { GVP_HOME, pageMeta } from '@/lib/site';
import { buildCountryData, type CountryData } from '@/lib/countryRecord';
import CountryRecordPage, { countryMeta } from './CountryRecordPage';
import RankingRecordPage, { RANKING_SLUGS, rankingMeta, type RankingSlug } from './RankingRecordPage';
import VeiRecordPage, { VEI_SLUG, veiMeta } from './VeiRecordPage';
import RingRecordPage, { RING_SLUG, ringMeta } from './RingRecordPage';
import TypesRecordPage, { TYPES_SLUG, typesMeta } from './TypesRecordPage';
import SuperRecordPage, { SUPER_SLUG, superMeta } from './SuperRecordPage';

/** The rebuilt country page's data: the country's name as the page prints it, and the name the Smithsonian files it under. */
const DATA_NAME: Record<string, string> = { 'Türkiye': 'Turkiye' };
function countryRecord(title: string): CountryData {
  const display = title.replace(/^Volcanoes in (the )?/, '');
  return { ...buildCountryData(DATA_NAME[display] ?? display), name: display };
}

// Only the pages listed by generateStaticParams exist; anything else is a 404.
export const dynamicParams = false;

export async function generateStaticParams() {
  const pages = await getAllSpecialPages();
  const countries = await getAllCountries();

  return [
    ...pages.map((page) => ({ slug: page.slug })),
    ...countries.map((country) => ({ slug: `volcanoes-in-${country.slug}` })),
  ];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;

  if (slug.startsWith('volcanoes-in-')) {
    const country = await getCountryBySlug(slug.replace('volcanoes-in-', ''));
    if (country) {
      const meta = countryMeta(countryRecord(country.title));
      return pageMeta({ title: meta.title, description: meta.description, path: `/${slug}`, type: 'article' });
    }
  }

  if ((RANKING_SLUGS as readonly string[]).includes(slug)) {
    const meta = rankingMeta(slug as RankingSlug);
    return pageMeta({ title: meta.title, description: meta.description, path: `/${slug}`, type: 'article' });
  }

  if (slug === SUPER_SLUG) {
    const meta = superMeta();
    return pageMeta({ title: meta.title, description: meta.description, path: `/${slug}`, type: 'article' });
  }

  if (slug === TYPES_SLUG) {
    const meta = typesMeta();
    return pageMeta({ title: meta.title, description: meta.description, path: `/${slug}`, type: 'article' });
  }

  if (slug === RING_SLUG) {
    const meta = ringMeta();
    return pageMeta({ title: meta.title, description: meta.description, path: `/${slug}`, type: 'article' });
  }

  if (slug === VEI_SLUG) {
    const meta = veiMeta();
    return pageMeta({ title: meta.title, description: meta.description, path: `/${slug}`, type: 'article' });
  }

  const page = await getSpecialPage(slug);
  if (!page) {
    return { title: 'Page not found', robots: { index: false, follow: true } };
  }

  return pageMeta({ title: page.meta_title, description: page.meta_description, path: `/${slug}`, type: 'article' });
}

function SourceLine({ citation }: { citation?: string }) {
  return (
    <p className="mt-12 text-sm text-gray-400">
      Source:{' '}
      <a href={GVP_HOME} target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:text-amber-300 underline">
        Global Volcanism Program, Smithsonian Institution
      </a>
      {citation ? `. ${citation}` : ''}
    </p>
  );
}

export default async function SpecialPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  if (slug.startsWith('volcanoes-in-')) {
    const country = await getCountryBySlug(slug.replace('volcanoes-in-', ''));
    if (!country) {
      notFound();
    }
    return <CountryRecordPage data={countryRecord(country.title)} slug={slug} />;
  }

  if ((RANKING_SLUGS as readonly string[]).includes(slug)) {
    return <RankingRecordPage slug={slug as RankingSlug} />;
  }

  if (slug === VEI_SLUG) return <VeiRecordPage />;
  if (slug === RING_SLUG) return <RingRecordPage />;
  if (slug === TYPES_SLUG) return <TypesRecordPage />;
  if (slug === SUPER_SLUG) return <SuperRecordPage />;

  const page = await getSpecialPage(slug);
  if (!page) {
    notFound();
  }

  const isRankingPage = page.page_type === 'ranking';

  // Breadcrumbs: the content files use "path" or "url"; drop crumbs that lead nowhere.
  const crumbs = (page.breadcrumbs || [])
    .map((crumb) => ({ label: crumb.label, href: crumb.path || crumb.url || '' }))
    .filter((crumb) => crumb.href && resolveInternalPath(crumb.href));

  // Link maps for the ranking table, checked against existing pages.
  const volcanoLinks: Record<string, string> = {};
  const countryLinks: Record<string, string> = {};
  const mapMarkers: any[] = [];

  if (page.ranked_table?.rows && page.ranked_table?.headers) {
    const headers = page.ranked_table.headers.map((h: string) => h.toLowerCase());
    const nameIndex = headers.indexOf('volcano');
    const slugIndex = headers.indexOf('slug');
    const countryIndex = headers.indexOf('country');
    const typeIndex = headers.indexOf('type');
    const elevationIndex = headers.indexOf('elevation');
    const lastIndex = headers.indexOf('last eruption');

    for (const row of page.ranked_table.rows) {
      const name = nameIndex >= 0 ? String(row[nameIndex] ?? '') : '';
      const rowSlug = slugIndex >= 0 ? String(row[slugIndex] ?? '') : '';
      const href = volcanoHref(rowSlug) ?? volcanoHref(name);
      if (name && href) volcanoLinks[name] = href;

      const countryName = countryIndex >= 0 ? String(row[countryIndex] ?? '') : '';
      const cHref = countryHref(countryName);
      if (countryName && cHref) countryLinks[countryName] = cHref;

      if (slug === 'active-volcanoes' && name) {
        const gvp = getGvpByName(name);
        if (gvp) {
          const year = lastIndex >= 0 ? Number.parseInt(String(row[lastIndex]), 10) : NaN;
          mapMarkers.push({
            title: name,
            slug: href || '',
            lat: gvp.Latitude,
            lon: gvp.Longitude,
            type: typeIndex >= 0 ? row[typeIndex] : '',
            elevation: elevationIndex >= 0 ? row[elevationIndex] : '',
            country: countryName,
            last_eruption: lastIndex >= 0 ? String(row[lastIndex]) : '',
            status: eruptionGroup(Number.isFinite(year) ? year : gvp.Last_Eruption_Year),
          });
        }
      }
    }
  }

  const jsonLdCrumbs = [{ name: 'Home', path: '/' }, { name: page.hero.title, path: `/${slug}` }];

  return (
    <>
      <JsonLd data={breadcrumbLd(jsonLdCrumbs)} />
      {page.faqs && page.faqs.length > 0 && <JsonLd data={faqLd(page.faqs)} />}

      <div className="min-h-screen">
        {/* Hero Section */}
        <section className="relative bg-gradient-to-b from-[#1a1a1a] to-[#0f0f0f] py-14 md:py-20 px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            {crumbs.length > 0 && (
              <nav className="text-sm mb-6" aria-label="Breadcrumb">
                <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-gray-400">
                  {crumbs.map((crumb, index) => (
                    <li key={index} className="flex items-center gap-2">
                      {index > 0 && <span className="text-gray-600" aria-hidden="true">/</span>}
                      {index === crumbs.length - 1 ? (
                        <span className="text-white" aria-current="page">{crumb.label}</span>
                      ) : (
                        <Link href={crumb.href} className="hover:text-amber-500">
                          {crumb.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            <div className="mb-12">
              <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">{page.hero.title}</h1>
              <p className="text-2xl text-amber-500 mb-6">{page.hero.subtitle}</p>

              {page.hero.stats && page.hero.stats.length > 0 && (
                <dl className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-[#1a1a1a] rounded-lg p-6 border border-gray-800">
                  {page.hero.stats.map((stat, index) => (
                    <div key={index} className="flex flex-col-reverse text-center">
                      <dt className="text-sm text-gray-400 mt-2">{stat.label}</dt>
                      <dd className="text-4xl font-bold text-amber-500">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </section>

        {/* Main Content */}
        <section className="py-12 px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            {page.introduction && (
              <div className="prose prose-lg prose-invert max-w-none mb-12">
                <RichText html={breakUpLongParagraphs(page.introduction, 3)} className="text-gray-300 leading-relaxed space-y-4" />
              </div>
            )}

            {slug === 'active-volcanoes' && mapMarkers.length > 0 && (
              <section className="mb-12">
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
                  <span className="w-1 h-8 bg-amber-500 mr-3"></span>
                  Map of volcanoes that have erupted since 2020
                </h2>
                <div className="rounded-xl overflow-hidden border border-gray-800 bg-[#1a1a1a]">
                  <MapSection markers={mapMarkers} heightClass="h-[420px] md:h-[500px]" />
                </div>
              </section>
            )}

            {isRankingPage && page.ranked_table && (
              <RankingTable
                title={page.ranked_table.title}
                description={page.ranked_table.description}
                headers={page.ranked_table.headers}
                rows={page.ranked_table.rows}
                volcanoLinks={volcanoLinks}
                countryLinks={countryLinks}
              />
            )}

            {page.sections && <ContentSections sections={page.sections} />}

            {page.quick_stats && page.quick_stats.length > 0 && (
              <div className="bg-amber-500/10 border-l-4 border-amber-500 rounded-lg p-6 mb-12">
                <h2 className="text-2xl font-bold text-white mb-4 flex items-center">
                  <span className="w-1 h-8 bg-amber-500 mr-3"></span>
                  Quick Facts
                </h2>
                <ul className="space-y-3">
                  {page.quick_stats.map((stat, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-amber-500 mr-2" aria-hidden="true">•</span>
                      <span className="text-gray-300">{stat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {page.key_stats && page.key_stats.length > 0 && (
              <div className="bg-[#1a1a1a] rounded-lg p-6 mb-12 border border-gray-800">
                <h2 className="text-2xl font-bold text-white mb-4 flex items-center">
                  <span className="w-1 h-8 bg-amber-500 mr-3"></span>
                  Key Statistics
                </h2>
                <ul className="grid md:grid-cols-2 gap-4">
                  {page.key_stats.map((stat, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-amber-500 mr-2" aria-hidden="true">•</span>
                      <span className="text-gray-300">{stat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {page.volcano_list && (
              <div className="mb-12">
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
                  <span className="w-1 h-8 bg-amber-500 mr-3"></span>
                  {page.volcano_list.title}
                </h2>
                <p className="text-gray-400 mb-6">{page.volcano_list.description}</p>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {page.volcano_list.volcanoes.map((volcano, index) => {
                    const href = volcanoHref(volcano.slug) ?? volcanoHref(volcano.name);
                    const body = (
                      <>
                        <h3 className="font-semibold text-amber-500 mb-1">{volcano.name}</h3>
                        <p className="text-sm text-gray-400">{volcano.country}</p>
                        <p className="text-xs text-gray-500 mt-1">{volcano.last_eruption}</p>
                      </>
                    );
                    return href ? (
                      <Link key={index} href={href} className="block p-4 bg-[#1a1a1a] rounded-lg hover:bg-[#252525] hover:border-amber-500/50 border border-transparent transition-all">
                        {body}
                      </Link>
                    ) : (
                      <div key={index} className="block p-4 bg-[#1a1a1a] rounded-lg border border-transparent">{body}</div>
                    );
                  })}
                </div>
              </div>
            )}

            {page.countries && (
              <div className="mb-12">
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
                  <span className="w-1 h-8 bg-amber-500 mr-3"></span>
                  Countries in the Ring of Fire
                </h2>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {page.countries.map((country, index) => {
                    const href = countryHref(country.slug) ?? countryHref(country.name);
                    const body = (
                      <>
                        <h3 className="font-semibold text-amber-500 mb-1">{country.name}</h3>
                        <p className="text-sm text-gray-400">{country.volcano_count} volcanoes</p>
                        {country.percentage && <p className="text-xs text-gray-500 mt-1">{country.percentage}% of Ring of Fire</p>}
                      </>
                    );
                    return href ? (
                      <Link key={index} href={href} className="block p-4 bg-[#1a1a1a] rounded-lg hover:bg-[#252525] hover:border-amber-500/50 border border-transparent transition-all">
                        {body}
                      </Link>
                    ) : (
                      <div key={index} className="block p-4 bg-[#1a1a1a] rounded-lg border border-transparent">{body}</div>
                    );
                  })}
                </div>
              </div>
            )}

            {page.faqs && page.faqs.length > 0 && (
              <div className="mb-12">
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center">
                  <span className="w-1 h-8 bg-amber-500 mr-3"></span>
                  Frequently Asked Questions
                </h2>
                <div className="space-y-4">
                  {page.faqs.map((faq, index) => (
                    <details key={index} className="group bg-[#1a1a1a] rounded-lg border border-gray-800">
                      <summary className="cursor-pointer px-6 py-4 font-semibold text-white hover:text-amber-500 transition-colors flex items-center justify-between">
                        <span>{faq.question}</span>
                        <svg className="w-5 h-5 text-gray-400 group-open:rotate-180 transition-transform flex-shrink-0 ml-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      <div className="px-6 pb-4">
                        <RichText html={faq.answer} className="text-gray-300" />
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            )}

            <SourceLine citation={page.source_citation} />

            <div className="mt-12 p-6 bg-[#1a1a1a] rounded-lg border border-gray-800">
              <h2 className="text-xl font-bold text-white mb-4">Explore more</h2>
              <div className="grid md:grid-cols-3 gap-4">
                <Link href="/map" className="block p-4 bg-[#252525] rounded-lg hover:bg-[#2a2a2a] hover:border-amber-500/50 border border-transparent transition-all">
                  <h3 className="font-semibold text-amber-500 mb-1">Volcano map</h3>
                  <p className="text-sm text-gray-400">Every profiled volcano on one map</p>
                </Link>
                <Link href="/latest-eruptions" className="block p-4 bg-[#252525] rounded-lg hover:bg-[#2a2a2a] hover:border-amber-500/50 border border-transparent transition-all">
                  <h3 className="font-semibold text-amber-500 mb-1">Latest eruptions</h3>
                  <p className="text-sm text-gray-400">This week&apos;s activity reports</p>
                </Link>
                <Link href="/countries" className="block p-4 bg-[#252525] rounded-lg hover:bg-[#2a2a2a] hover:border-amber-500/50 border border-transparent transition-all">
                  <h3 className="font-semibold text-amber-500 mb-1">Countries</h3>
                  <p className="text-sm text-gray-400">Volcanoes listed by country</p>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
