import { NextRequest, NextResponse } from 'next/server';
import { getVolcanoList, getAllCountries, getAllSpecialPages, getSpecialPage } from '@/lib/data';

interface SearchResult {
  type: 'volcano' | 'country' | 'special' | 'ranking';
  title: string;
  subtitle: string;
  description: string;
  url: string;
  status?: string;
  lastEruption?: string;
  volcanoCount?: number;
}

/** A page the search can return, with the text its words are looked for in. */
interface Candidate {
  result: SearchResult;
  title: string;
  text: string;
}

// Words that say nothing about which page is wanted: "volcanoes in Italy" asks for Italy.
const STOP = new Set([
  'a', 'an', 'and', 'are', 'at', 'do', 'does', 'for', 'how', 'in', 'is', 'near', 'of', 'on', 'or', 'the', 'to',
  'volcanic', 'volcano', 'volcanoes', 'was', 'what', 'where', 'which',
]);

/** Lower case without accents, so "Popocatépetl" and "popocatepetl" find each other. */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The words of a query that can pick a page; all of its words when every one is a stop word ("volcanoes"). */
function queryWords(query: string): string[] {
  const words = fold(query)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word === 'mt' ? 'mount' : word));
  const kept = words.filter((word) => !STOP.has(word));
  return kept.length ? kept : words;
}

/**
 * Site search, word by word. A page matches when every word of the query is in its name, country, type, status or
 * title, in any order ("kilauea hawaii", "volcanoes in indonesia"). When no page has every word, the pages with the
 * most of them are returned, so a question with extra words still finds the volcano it names. Whole-query substring
 * matching returned nothing for any query of two or more words that did not stand in one field as typed.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q')?.trim() || '';
  const limit = parseInt(searchParams.get('limit') || '20');
  const category = searchParams.get('category') || 'all';

  if (!query || query.length < 2) {
    return NextResponse.json({
      results: [],
      total: 0,
      query,
    });
  }

  try {
    const candidates: Candidate[] = [];

    if (category === 'all' || category === 'volcanoes') {
      const volcanoes = await getVolcanoList();
      for (const volcano of volcanoes) {
        const { name, country, type, status } = volcano.hero;
        candidates.push({
          title: name,
          text: [name, country, type, status].join(' '),
          result: {
            type: 'volcano',
            title: name,
            subtitle: `${country} • ${type}`,
            description: `${volcano.hero.elevation_m.toLocaleString()}m • ${status}`,
            url: `/volcano/${volcano.slug}`,
            status,
            lastEruption: volcano.hero.last_eruption,
          },
        });
      }
    }

    if (category === 'all' || category === 'countries') {
      const countries = await getAllCountries();
      for (const country of countries) {
        candidates.push({
          title: country.title,
          text: [country.title, country.hero.subtitle].join(' '),
          result: {
            type: 'country',
            title: country.title,
            subtitle: country.hero.subtitle,
            description: `${country.hero.volcano_count} volcanoes${country.hero.active_count ? ` • ${country.hero.active_count} active` : ''}`,
            url: `/volcanoes-in-${country.slug}`,
            volcanoCount: country.hero.volcano_count,
          },
        });
      }
    }

    if (category === 'all' || category === 'pages') {
      const specialPages = await getAllSpecialPages();
      const pages = await Promise.all(specialPages.map(async (page) => ({ slug: page.slug, data: await getSpecialPage(page.slug) })));
      for (const { slug, data } of pages) {
        if (!data) continue;
        candidates.push({
          title: data.title,
          text: [data.title, data.hero.subtitle].join(' '),
          result: {
            type: data.page_type === 'ranking' ? 'ranking' : 'special',
            title: data.title,
            subtitle: data.hero.subtitle,
            description: data.page_type === 'ranking' ? 'Ranking' : 'Special Page',
            url: `/${slug}`,
          },
        });
      }
    }

    const words = queryWords(query);
    const phrase = fold(query);
    const scored = candidates
      .map((candidate) => {
        const title = fold(candidate.title);
        const text = fold(candidate.text);
        let hits = 0;
        let inTitle = 0;
        for (const word of words) {
          if (!text.includes(word)) continue;
          hits += 1;
          if (title.includes(word)) inTitle += 1;
        }
        return { candidate, hits, inTitle, exact: title === phrase, starts: title.startsWith(phrase) };
      })
      .filter((entry) => entry.hits > 0);

    // Every word when some page has them all, else the pages with the most of them.
    const most = scored.reduce((best, entry) => Math.max(best, entry.hits), 0);
    const kept = scored.filter((entry) => entry.hits === most);

    // Exact title first, then a title that starts with the query, then the most words in the title; otherwise the
    // order stays volcanoes, countries, pages (the sort is stable).
    kept.sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        Number(b.starts) - Number(a.starts) ||
        b.inTitle - a.inTitle,
    );

    return NextResponse.json({
      results: kept.slice(0, limit).map((entry) => entry.candidate.result),
      total: kept.length,
      query,
      category,
    });
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json(
      { error: 'Search failed', message: (error as Error).message },
      { status: 500 }
    );
  }
}
