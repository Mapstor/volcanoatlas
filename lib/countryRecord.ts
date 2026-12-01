import { getContinuing, getEruptions, getNoaaEvents, sourceDates, type Eruption, type NoaaEvent } from './eruptions';
import fs from 'fs';
import path from 'path';
import { volcanoHrefByNumber } from './routes';

/**
 * Everything a rebuilt country page prints, read or calculated from the same retrieval of the Smithsonian's volcano and
 * eruption lists and NOAA's significant-eruption database that the volcano pages use (data/sources/). Nothing is typed.
 *
 * Which volcanoes belong to a country: every volcano the Smithsonian lists under that country's name, alone or as one of
 * the names of a shared border ("Mexico-Guatemala" counts for both). A name followed by "- claimed by" or
 * "- administered by" counts for the first country only, the one the Smithsonian lists it under.
 */

interface RawVolcano {
  name: string;
  country: string;
  type: string | null;
  elevation: number | null;
  lat: number;
  lon: number;
  region: string;
  subregion: string | null;
}

export interface CountryVolcano {
  vn: number;
  name: string;
  /** The Smithsonian's country field, when it names more than this country. */
  shared: string | null;
  /** The Smithsonian's country field as it stands. */
  country: string;
  type: string | null;
  elevation: number | null;
  lat: number;
  lon: number;
  /** The Smithsonian's volcanic region, without its closing "Volcanic Regions". */
  region: string;
  /** The Smithsonian's finer volcanic region (e.g. "Kuril Volcanic Arc"). */
  subregion: string | null;
  href: string | null;
  /** Newest confirmed eruption on the list, by its start. */
  last: Eruption | null;
  continuing: boolean;
  /** Confirmed eruptions that started in or after FROM_YEAR. */
  recent: Eruption[];
  confirmed: number;
  maxVei: number | null;
  noaa: NoaaEvent[];
}

export interface CountryData {
  name: string;
  volcanoes: CountryVolcano[];
  sharedCount: number;
  erupting: CountryVolcano[];
  /** Volcanoes with a confirmed eruption going on in or after 2000 (started, ended or continuing). */
  since2000: CountryVolcano[];
  /** Volcanoes with at least one confirmed eruption on the list. */
  withEruptions: CountryVolcano[];
  tallest: CountryVolcano | null;
  /** The confirmed eruption that started last in the country, and its volcano. */
  newest: { volcano: CountryVolcano; eruption: Eruption } | null;
  /** Confirmed eruptions that started in or after FROM_YEAR, all volcanoes together. */
  recentCount: number;
  busiest: CountryVolcano | null;
  noaaDeaths: number;
  noaaEvents: number;
  deadliest: { volcano: CountryVolcano; event: NoaaEvent } | null;
  gvpVersion: string;
  retrieved: [number, number, number];
}

export const FROM_YEAR = 1900;

let raw: Record<string, RawVolcano> | null = null;
function volcanoes(): Record<string, RawVolcano> {
  if (!raw) raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/sources/gvp-volcanoes.json'), 'utf8')).volcanoes;
  return raw!;
}

/** The country names a Smithsonian country field counts for. */
export function countriesOf(field: string): string[] {
  const head = field.replace(/\s*-\s*(claimed|administered) by .*$/, '');
  return head.split(/\s*-\s*/);
}

const startKey = (e: Eruption) => e.sy * 10000 + (e.sm || 0) * 100 + (e.sd || 0);

/** The Smithsonian files some names inverted ("Fournaise, Piton de la"); a page prints them the right way round. */
export function displayName(name: string): string {
  const m = name.match(/^(.+?), (.+)$/);
  return m ? `${m[2]} ${m[1]}` : name;
}

function makeRow(vn: number, v: RawVolcano, continuing: Set<number>, country: string | null): CountryVolcano {
  const confirmed = getEruptions(vn).filter((e) => e.confirmed);
  const sorted = [...confirmed].sort((a, b) => startKey(a) - startKey(b));
  const veis = confirmed.map((e) => e.vei).filter((x): x is number => x !== null);
  return {
    vn,
    name: displayName(v.name),
    shared: country === null || v.country === country ? null : v.country,
    country: v.country,
    type: v.type ? v.type.replace(/\((es|s)\)/g, '').replace(/(\S)\(/g, '$1 (') : null,
    elevation: v.elevation,
    lat: v.lat,
    lon: v.lon,
    region: v.region.replace(/ Volcanic Regions?$/, ''),
    subregion: v.subregion ?? null,
    href: volcanoHrefByNumber(vn),
    last: sorted.length ? sorted[sorted.length - 1] : null,
    continuing: continuing.has(vn),
    recent: sorted.filter((e) => e.sy >= FROM_YEAR),
    confirmed: confirmed.length,
    maxVei: veis.length ? Math.max(...veis) : null,
    noaa: getNoaaEvents(vn),
  };
}

/** Every volcano on the Smithsonian's list as a row, for the world rankings. */
export function buildAllRows(): CountryVolcano[] {
  const continuing = new Set(getContinuing().map((c) => c.volcanoNumber));
  return Object.entries(volcanoes()).map(([vn, v]) => makeRow(Number(vn), v, continuing, null));
}

export function buildCountryData(name: string): CountryData {
  const continuing = new Set(getContinuing().map((c) => c.volcanoNumber));
  const list: CountryVolcano[] = [];
  for (const [vnText, v] of Object.entries(volcanoes())) {
    if (!countriesOf(v.country).includes(name)) continue;
    list.push(makeRow(Number(vnText), v, continuing, name));
  }
  if (list.length === 0) throw new Error(`country page: the Smithsonian lists no volcano under "${name}"`);
  list.sort((a, b) => a.name.localeCompare(b.name));
  const withElevation = list.filter((v) => v.elevation !== null);
  const tallest = withElevation.length ? withElevation.reduce((a, b) => ((b.elevation as number) > (a.elevation as number) ? b : a)) : null;
  let newest: CountryData['newest'] = null;
  for (const v of list) if (v.last && (!newest || startKey(v.last) > startKey(newest.eruption))) newest = { volcano: v, eruption: v.last };
  const withRecent = list.filter((v) => v.recent.length > 0);
  const busiest = withRecent.length ? withRecent.reduce((a, b) => (b.recent.length > a.recent.length ? b : a)) : null;
  let deadliest: CountryData['deadliest'] = null;
  let noaaDeaths = 0;
  let noaaEvents = 0;
  for (const v of list)
    for (const event of v.noaa) {
      noaaEvents += 1;
      noaaDeaths += event.deaths;
      if (event.deaths > 0 && (!deadliest || event.deaths > deadliest.event.deaths)) deadliest = { volcano: v, event };
    }
  const dates = sourceDates();
  return {
    name,
    volcanoes: list,
    sharedCount: list.filter((v) => v.shared).length,
    erupting: list.filter((v) => v.continuing),
    since2000: list.filter((v) => v.continuing || (v.last !== null && (v.last.sy >= 2000 || (v.last.ey ?? 0) >= 2000))),
    withEruptions: list.filter((v) => v.confirmed > 0),
    tallest,
    newest,
    recentCount: list.reduce((sum, v) => sum + v.recent.length, 0),
    busiest,
    noaaDeaths,
    noaaEvents,
    deadliest,
    gvpVersion: dates.gvpVersion,
    retrieved: dates.retrieved,
  };
}

/** Names on the Smithsonian's list that are not countries: they are counted apart on the countries page. */
export const NOT_COUNTRIES = ['Antarctica', 'Undersea Features'];

/** Every country name the counting rule finds on the Smithsonian's list, with its data, most volcanoes first. */
export function buildAllCountries(): CountryData[] {
  const names = new Set<string>();
  for (const v of Object.values(volcanoes())) for (const name of countriesOf(v.country)) names.add(name);
  return [...names].map((name) => buildCountryData(name)).sort((a, b) => b.volcanoes.length - a.volcanoes.length || a.name.localeCompare(b.name));
}

/** How many volcanoes the Smithsonian's list holds in all. */
export function totalVolcanoes(): number {
  return Object.keys(volcanoes()).length;
}
