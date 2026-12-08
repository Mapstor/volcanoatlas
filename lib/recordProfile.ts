import fs from 'fs';
import path from 'path';
import {
  countVolcanoesIn,
  daysBetween,
  eruptionStats,
  feet,
  fmt,
  getEruptions,
  getNoaaEvents,
  getSourceVolcano,
  isoToYmd,
  longDate,
  METHOD_LABEL,
  MONTHS,
  roundTo,
  sourceDates,
  spanBetween,
  dateText,
  precisionOf,
  yearText,
  getGround,
  type EruptionStats,
  type NoaaEvent,
  type Precision,
  type SourceVolcano,
  type Ymd,
} from './eruptions';
import { resolveInternalPath, volcanoHrefByNumber } from './routes';

/**
 * Rebuilt volcano profiles ("record pages"): text in data/profiles/<slug>.json, numbers from data/sources/.
 * The text carries {tokens}; every token is filled here from the source data. An unknown token stops the build,
 * so a page can never ship with a blank or hand-typed figure.
 */

export interface RecordSection {
  id: string;
  h: string;
  paras: string[];
  aside?: 'callouts' | 'keyfacts';
  table?: 'periods' | 'noaa' | 'record';
  note?: string;
  map?: boolean;
}

/** A height the source gives: meters, the feet it prints, and the words drawn beside it. */
export interface Level {
  m: number;
  ft: number;
  label: string;
  /** shorter words for the phone drawing */
  short?: string;
}

/** A height or depth of a flooded caldera: meters as the source prints them, and the words drawn beside it. */
export interface LagoonLevel {
  m: number;
  label: string;
  /** shorter words for the phone drawing */
  short?: string;
  /** feet as the source prints them (the lagoon drawing and its tokens); without it, feet are converted and rounded to 10 */
  ft?: number;
}

export interface RecordProfile {
  slug: string;
  volcano_number: number;
  name: string;
  country: string;
  title: string;
  description: string;
  h1: string;
  facts: {
    /**
     * Summit height from the country's own observatory, in the meters and feet it prints, with its source id and short
     * name. Used in place of the Smithsonian's figure when the two differ; the Smithsonian's stays in {gvp_summit_m}.
     */
    summit_m?: number;
    summit_ft?: number;
    summit_source?: string;
    summit_source_name?: string;
    /** Depth of the volcano's base below sea level in meters, from the source named in base_source. Left out for a volcano on land. */
    base_m?: number;
    /** Source id and short name for the base depth, shown under the key facts. */
    base_source?: string;
    base_source_name?: string;
    terrace_m?: [number, number];
    alt_top_m?: number;
    /** Eruptions are counted from this year for {n_since}. */
    count_from?: number;
    /**
     * Height of the land around the volcano in meters, for a volcano on land. "etopo" takes the median height of the
     * land 14 to 16 km from the summit from NOAA's grid (data/sources/etopo-ground.json); a number comes from the
     * source named in ground_source.
     */
    ground?: 'etopo' | number;
    ground_source?: string;
  };
  /** note_weekly replaces note while the volcano is in the newest weekly report and the feed is fresh; it may use {period}. */
  big: { line: string; number: string; unit: string; note: string; note_weekly?: string };
  lede: string;
  answer: string;
  timeline: {
    from: number;
    to: number;
    marks: { year: number; label: string }[];
    /** Eruptions once reported that the Smithsonian lists as discredited (Blup Blup: 1616, 1830): drawn as a dashed mark
     * crossed out in red pencil, never as part of the line. The caption says what they are and where that is stated. */
    struck?: { year: number; label: string }[];
    caption: string;
    /** Word for the lower level of the line: "paused" (default) or "quiet". */
    low_label?: string;
    /** How many of the longest gaps get a red pencil label; all of them when left out. */
    label_gaps?: number;
    /** Red pencil note. note_at is its place along the strip (0 to 1) or "bottom" for the lower left corner. */
    note?: string;
    note_at?: number | 'bottom';
  };
  /** Zoom of the locator map; 7 (a region a few hundred miles across) when left out. */
  map_zoom?: number;
  /** puts the name under, over or to the left of the map marker, for a map whose own labels sit beside the marker */
  map_label?: 'below' | 'above' | 'left';
  /**
   * kind: "cone" (island cone with its base on the sea floor), "shield" (broad shield with the part pressed into the
   * sea floor), "land" (a volcano standing on land or rising straight from the sea surface), "caldera" (the summit
   * cut open: rim, caldera floor, a collapse pit and the lava that has refilled it), "lagoon" (a caldera flooded by
   * the sea, cut across: the ring of cliffs, the water inside and the young island in the middle), "seamount" (a
   * cone whose top lies under the sea, cut across) or "none" (no drawing: for a volcano whose shape no readable source
   * gives the heights for; the page then shows the facts beside the map, and `note` and `caption` are left out).
   */
  section: {
    kind?: 'cone' | 'shield' | 'land' | 'caldera' | 'lagoon' | 'basin' | 'seamount' | 'cones' | 'none';
    /**
     * Lagoon: heights in meters from the source named in the caption, each with the words drawn beside it. `wall` is
     * the top of the cliffs above the water, `depth` the deepest water inside the caldera (a positive number) and
     * `island` the top of the young island in the middle. The volcano's summit is drawn as the high point of the rim.
     * Feet are converted and rounded to 10; the text takes the same figures from {wall_ft}, {depth_ft}, {island_ft}.
     * `edge: true` is for a caldera whose young cone stands on the far edge of the hollow (Krakatau): `wall` is then
     * the top of the one remnant of the old island, `island` the young cone and at the same time the height the page
     * prints for the volcano (the build stops when the two differ, and {island_ft} is the summit's feet), and
     * `former` (below) draws an earlier, higher top of the cone as a dashed outline. This layout has a vent.
     */
    lagoon?: { wall: LagoonLevel; depth: LagoonLevel; island: LagoonLevel; edge?: boolean; lake?: LagoonLevel };
    /*
     * `lake` is for a caldera lake that stands above the sea (Crater Lake): its surface above sea level, with the words
     * drawn at the waterline. `wall`, `depth` and `island` are then measured from the lake's surface, while the summit
     * stays above sea level. The water fills only the caldera, and with `facts.ground` the land outside is drawn at the
     * height of the land around the volcano. The text takes the lake's figures from {lake_m} and {lake_ft}.
     */
    /**
     * Basin: a dry crater or caldera on land with lava domes on its floor (Pululahua), cut across. Meters from the
     * sources named in the caption, each with the words drawn beside it: `floor` is the height of the crater floor above
     * sea level, `depth` how far the floor lies below the rim and `dome` how far the domes rise above the floor. The
     * volcano's summit is drawn as the high point beside the rim. Feet are converted and rounded to 10; the text takes
     * the same figures from {floor_ft}, {depth_ft}, {dome_ft}.
     */
    basin?: { floor: LagoonLevel; depth: LagoonLevel; dome: LagoonLevel };
    /**
     * Cones: a wide dry caldera on an island with cones standing on its floor (Ambrym's Marum and Benbow), cut across.
     * `floor` is the caldera floor's height above sea level; each cone's `m` is its top's height above sea level, as its
     * source gives it, and `active: true` marks the cone the latest report names as erupting (a burst is drawn on it only
     * while the Smithsonian lists the eruption as continuing). `width` is the caldera's width as its source gives it. Sea
     * level, the floor and the cone tops are to one scale; the walls and outer slopes are schematic, which the caption
     * has to say. `inland: true` draws no sea, only a dashed sea-level line, for a caldera on a mainland. Tokens: {floor_m}, {floor_ft}, {cone1_m}, {cone1_ft}, {cone2_m}, {cone2_ft}, {width_km}, {width_mi}.
     */
    cones?: { floor: LagoonLevel; cones: { name: string; m: number; active?: boolean }[]; width?: { km: number; mi: number }; inland?: boolean };
    /**
     * Seamount: a cone whose top lies under the sea (East Epi's Epi B), cut across. The top's depth is the summit in
     * `facts` (summit_m and summit_ft below zero, with their source). `height` is the cone's height from its foot on the
     * sea floor to its top, `crater` the depth of the crater floor below the sea surface, `foot` the cone's width at its
     * foot and `crater_width` the crater's, all as the source gives them (`about: true` prints "about"; feet as the page
     * prints them). Depths are to one scale; widths are squeezed, which the caption has to say. `foot` may be left out
     * when no source gives the width (Kavachi): the width bracket is then not drawn. While the volcano is listed as
     * erupting, a burst is drawn at the sea surface above the top. Tokens: {cone_height_m}, {cone_height_ft}, {crater_floor_m},
     * {crater_floor_ft}, {foot_km}, {foot_mi}, {crater_width_m}, {crater_width_ft}.
     */
    seamount?: {
      name: string;
      height: LagoonLevel & { about?: boolean };
      crater?: LagoonLevel;
      foot?: { km: number; mi: number; about?: boolean };
      crater_width?: { m: number; ft: number };
    };
    /**
     * Caldera: heights above sea level in meters with the feet the source prints, each with the words drawn beside
     * it. `fills` are the tops of the lava layers that refilled the pit, oldest first; the last one is the surface.
     * `fountain` is the tallest lava fountain on record, drawn from its vent only while the eruption continues.
     */
    cut?: {
      rim: Level;
      floor: Level;
      pit: Level;
      before?: Level;
      fills: Level[];
      fountain?: Level & { vent_m: number; when?: string };
    };
    /** Red pencil note in the drawing (not for kind "none"). */
    note?: string;
    /** Caption under the drawing (every kind but "none"). */
    caption?: string;
    /** Name of the sea, written in the water. */
    sea?: string;
    /** Cone: name of a flank feature. */
    flank_label?: string;
    /** Shield: how far the volcano has pressed the sea floor down, in meters, and the summit caldera's name and depth. */
    root_m?: number;
    caldera?: string;
    caldera_depth_m?: number;
    /** Land, and a lagoon with `edge`: an earlier, higher summit drawn as a dashed outline (meters and feet as the source prints them, and a label). */
    former?: { m: number; ft: number; label: string };
    /** Land: depth of the summit crater in meters, drawn to scale; the name written beside it. */
    crater_depth_m?: number;
    /** The same depth in feet when the source prints feet; otherwise it is converted. */
    crater_depth_ft?: number;
    /** Replaces the printed depth when the source gives it as a bound, e.g. "over 2,100 ft deep". */
    crater_depth_text?: string;
    crater?: string;
    /** Land: width of the crater as a share of the drawn base (schematic), and a lava dome on its floor, height in meters. */
    crater_share?: number;
    dome_m?: number;
    /**
     * Land: the vent that erupts is a lava dome low on the flank, not the summit (Santa María's Santiaguito domes).
     * A dome is drawn on the right flank with its top at this height in meters, to scale. The conduit and the lava
     * burst of a continuing eruption go there, and the pencil note points at it. A phone drawing has no pencil note:
     * there `label` (the dome's name, one or two words) is written under the dome with its height in feet. Gives the
     * tokens {flank_m} and {flank_ft} (feet rounded to 100).
     */
    flank?: { m: number; label: string };
    /** Land: ice or snow covers the volcano above this height in meters. */
    ice_from_m?: number;
    ice_label?: string;
    /** Land: what the bottom line is called when the volcano rises from water ("sea level" when left out). */
    baseline?: string;
    /**
     * Land, with `baseline`: the named water lies so little above the sea that the drawing cannot show the difference
     * (Lake Taal, 3 m). The summit label then stays "above sea level", as the source gives the height, and the
     * caption has to say how high the water lies.
     */
    baseline_at_sea?: boolean;
    /** Land, rising from water: no waves are drawn (frozen sea). */
    still_water?: boolean;
    /**
     * Land drawing only: the volcano is a field of crater rows and has no mountain (Reykjanes). It is drawn as a low
     * lava field with this many small cones in a row (3, 5 or 7); only the middle one reaches the summit height. The
     * summit and the land around it stay to one scale, the outline is schematic, and the caption has to say so.
     */
    rows?: number;
  };
  /** The table of recent eruptions: how many rows (newest), and the heading of the gap column. */
  /** last_length replaces the calculated length of the newest eruption when a report gives it more exactly than the dates do. */
  table?: { rows?: number; gap_label?: string; calc_note?: string; last_length?: string };
  /** Values the text relies on. The build stops when the data no longer gives them, so the sentence gets re-read. */
  expect?: Record<string, string>;
  sections: RecordSection[];
  callouts: { number: string; unit: string; text: string; source: string }[];
  /** Red pencil note above the callouts. */
  callout_note?: string;
  faq_h: string;
  faq: [string, string][];
  sources: { id: string; publisher: string; title: string; url: string }[];
  calc: string[];
  /** Day the non-dataset sources (observatory and agency pages) were read, YYYY-MM-DD. */
  observatory_read: string;
  /**
   * For a volcano the Smithsonian does not list as erupting: one sentence, with its source, saying what the
   * observatory showed on the day it was read (`{read_date}`). The Smithsonian's eruption list can run months behind
   * a volcano (Krakatau, November 2026), so "last erupted" is never printed from the list alone. Required.
   */
  since_check?: string;
  /**
   * The last eruption by the volcano's own observatory, for a volcano whose observatory dates one later than the newest
   * on the Smithsonian's list (Miyakejima: Japan's weather agency lists a very small eruption in January 2013, the list
   * ends on July 21, 2010). The headline and the key facts follow the observatory; the list stays the record (D-68).
   * `date` is YYYY-MM-DD, or YYYY-MM when the observatory gives only the month; `source` is a source id; `name` is how
   * the key facts name the observatory. Tokens: {agency_last}, {agency_last_year}, {agency_quiet_number},
   * {agency_quiet_unit}, {agency_quiet_span} and {agency_gap} (from the list's last end to the observatory's date).
   * The build stops once the list reaches that date: the field is then dropped.
   * A second form, for an observatory that gives its last eruption as an age and not a date (Mount Rainier: the USGS
   * says "about 1,000 years ago", the list's newest entry is about 1450): `text` holds the observatory's own words and
   * `ago` the round number of years in them. Tokens: {agency_last} (the text) and {agency_ago}. No time is counted from
   * it, and the strip's end is labeled as the newest eruption on the list. When the observatory gives an approximate
   * year instead (Taranaki: GeoNet's "around 1854"), `year` holds it and {agency_ago} is this year minus that year, to
   * the nearest 10 years.
   */
  agency_last?: { date?: string; text?: string; ago?: number; year?: number; source: string; name: string };
  /**
   * Vents the page counts on their own, for a volcano whose eruptions the Smithsonian files under several vents
   * (Tongariro: Ngauruhoe, Red Crater, Te Maari). Each value is a pattern tested, without regard to case, against the
   * list's "area" field of every confirmed eruption (from `facts.count_from` on, when that is set). Tokens:
   * {n_vent_<key>} (how many) and {vent_last_<key>} (the start of the newest one, no more exactly than the list gives
   * it). The build stops when a pattern matches nothing, or when the newest match carries a mark on its date.
   */
  vents?: Record<string, string>;
  /** Day the author read and approved this page, YYYY-MM-DD. Null until he has: no byline is shown before that. */
  reviewed: string | null;
}

const DIR = path.join(process.cwd(), 'data', 'profiles');
const cache = new Map<string, RecordProfile | null>();

export function getRecordSlugs(): string[] {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
}

/**
 * Rebuilt pages of volcanoes that never had an old profile in data/content (the first: Langila, November 2026).
 * The site's lists, counts, map and search of profiled volcanoes are drawn from the old profiles; getVolcanoList() in
 * lib/data.ts adds these pages to them from here. Every value is the Smithsonian's, as the page itself prints it.
 */
export interface RecordOnlyPage {
  slug: string;
  name: string;
  country: string;
  type: string | undefined;
  /** Summit height as the page itself prints it. */
  elevation_m: number;
  elevation_ft: number;
  lat: number;
  lon: number;
  /** Year of the last known eruption, and how a list prints it: "2015–present" while the Smithsonian lists the eruption as continuing. */
  last_eruption_year: number | null;
  last_eruption: string;
}

export function getRecordOnlyPages(): RecordOnlyPage[] {
  const content = path.join(process.cwd(), 'data', 'content');
  return getRecordSlugs()
    .filter((slug) => !fs.existsSync(path.join(content, `volcano-${slug}.json`)))
    .map((slug) => {
      const profile = getRecordProfile(slug) as RecordProfile;
      const volcano = getSourceVolcano(profile.volcano_number);
      if (!volcano || volcano.elevation === null) {
        throw new Error(`record profile ${slug}: the lists of profiled volcanoes need a row with an elevation for volcano ${profile.volcano_number} in data/sources/gvp-volcanoes.json`);
      }
      const type = volcano.type ? volcano.type.replace(/\((es|s)\)/g, '').trim() : undefined;
      const own = profile.facts.summit_m !== undefined && profile.facts.summit_ft !== undefined;
      const stats = eruptionStats(profile.volcano_number);
      return {
        slug,
        name: profile.name,
        country: volcano.country,
        type: type ? (TYPE_LABEL[type] ?? type) : undefined,
        elevation_m: own ? (profile.facts.summit_m as number) : volcano.elevation,
        elevation_ft: own ? (profile.facts.summit_ft as number) : Math.round(feet(volcano.elevation)),
        lat: volcano.lat,
        lon: volcano.lon,
        last_eruption_year: volcano.last,
        last_eruption: stats.current ? `${yearText(stats.currentStart ? stats.currentStart[0] : stats.current.sy)}–present` : volcano.last !== null ? yearText(volcano.last) : 'Unknown',
      };
    });
}

export function getRecordProfile(slug: string): RecordProfile | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  // the local dev server reads the file again on every request, so an edit to a profile shows without a restart
  if (process.env.NODE_ENV !== 'production' || !cache.has(slug)) {
    const file = path.join(DIR, `${slug}.json`);
    cache.set(slug, fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as RecordProfile) : null);
  }
  return cache.get(slug) ?? null;
}

/** The Smithsonian's short type names, as a reader would say them. */
const TYPE_LABEL: Record<string, string> = { Shield: 'Shield volcano', Complex: 'Complex volcano', Compound: 'Compound volcano', Submarine: 'Submarine volcano' };

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function noaaDate(e: NoaaEvent, long = false): string {
  if (e.y < 0) return `${-e.y} BCE`;
  if (e.m && e.d) return long ? longDate([e.y, e.m, e.d]) : `${MON[e.m]} ${e.d}, ${e.y}`;
  if (e.m) return `${long ? MONTHS[e.m] : MON[e.m]} ${e.y}`;
  return String(e.y);
}

/** "Stromboli’s", "Mount St. Helens’". */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}

function listText(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export interface RecordData {
  profile: RecordProfile;
  volcano: SourceVolcano;
  stats: EruptionStats;
  noaa: NoaaEvent[];
  ctx: Record<string, string>;
  retrieved: Ymd;
  /** Summit height the page prints: the observatory's when the profile gives one, otherwise the Smithsonian's. */
  summit: { m: number; ft: number } | null;
  /** Height of the land around the volcano, rounded to 50 m, and where it comes from ("etopo" or a source id). */
  ground: { m: number; from: string } | null;
}

export function buildRecordData(profile: RecordProfile): RecordData {
  const volcano = getSourceVolcano(profile.volcano_number);
  if (!volcano) throw new Error(`record profile ${profile.slug}: volcano ${profile.volcano_number} is not in the Smithsonian list`);
  const stats = eruptionStats(profile.volcano_number);
  const noaa = getNoaaEvents(profile.volcano_number);
  const dates = sourceDates();
  const ctx: Record<string, string> = {};
  const set = (key: string, value: string | number | null | undefined) => {
    if (value !== null && value !== undefined && value !== '') ctx[key] = String(value);
  };

  set('read_date', longDate(isoToYmd(profile.observatory_read)));
  if (!stats.current && !profile.since_check) {
    throw new Error(
      `record profile ${profile.slug}: the Smithsonian does not list this volcano as erupting, so the profile needs "since_check": ` +
        'what its observatory showed on the day it was read, with the source. The eruption list can run months behind.',
    );
  }
  // a continuing eruption whose start the record gives by year only (a radiocarbon date, Yasur's 1270 ± 110): the
  // year, its margin, and whole years to the day the page is rendered
  if (stats.current && !stats.currentStart) {
    const c = stats.current;
    set('cur_since', `${yearText(c.sy)}${c.sunc ? ` (± ${c.sunc} years)` : ''}`);
    set('cur_start_year', yearText(c.sy));
    set('cur_number', new Date().getUTCFullYear() - c.sy);
    set('cur_unit', 'years');
  }
  // current eruption and its place among continuing ones
  if (stats.currentStart && stats.currentLast) {
    // the start is written no more exactly than the record gives it: "at least" when the record only has an upper
    // limit (on the day, or on the year of a date whose day has no mark: Bagana's 2000), "(date uncertain)" when the
    // record puts a question mark on the day
    const startPrecision = precisionOf(stats.current?.sdunc);
    set('cur_start', dateText(stats.currentStart, startPrecision, true));
    set(
      'cur_since',
      `${(stats.current?.sdmod ?? stats.current?.smod) === '<' ? 'at least ' : ''}${dateText(stats.currentStart, startPrecision, true)}${stats.current?.sdmod === '?' ? ' (date uncertain)' : ''}`,
    );
    set('cur_start_year', stats.currentStart[0]);
    set('cur_last', longDate(stats.currentLast));
    set('cur_years', stats.currentYears);
    // time in eruption up to the day the page is rendered, while the Smithsonian lists the eruption as continuing:
    // months until two years have passed, years after that (the same rule as the time since a last eruption)
    {
      const now = new Date();
      const days = daysBetween(stats.currentStart, [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()]);
      const years = Math.floor(days / 365.2425);
      const months = Math.max(1, Math.floor(days / 30.44));
      set('cur_number', years >= 2 ? years : months);
      set('cur_unit', years >= 2 ? 'years' : months === 1 ? 'month' : 'months');
    }
    set('n_cont', stats.continuingCount);
    set('older_count_word', word(stats.olderContinuing.length));
    set(
      'older',
      listText(
        stats.olderContinuing.map((o) => {
          const v = getSourceVolcano(o.volcanoNumber);
          if (!v) throw new Error(`continuing eruption at ${o.volcanoNumber}: volcano not in the list`);
          const href = volcanoHrefByNumber(o.volcanoNumber);
          return `${href ? `[${v.name}](${href})` : v.name} in ${v.country} (${o.approximate ? 'around ' : ''}${o.year})`;
        }),
      ),
    );
  }
  // the eruption before the current one, or before the last one when the volcano is not erupting
  {
    const ended = stats.periods.filter((row) => !row.continuing && row.eruption.ey);
    const prev = ended[ended.length - (stats.current ? 1 : 2)];
    if (prev) {
      const e = prev.eruption;
      // "September 15 to September 20, 2024": the year is said once when both dates are exact and in the same year
      const sameYear = e.sy === e.ey && prev.startPrecision === 'day' && prev.endPrecision === 'day';
      set('prev_start', sameYear ? `${MONTHS[e.sm]} ${e.sd}` : dateText([e.sy, e.sm, e.sd], prev.startPrecision, true));
      set('prev_end', dateText([e.ey as number, e.em, e.ed], prev.endPrecision, true));
    }
  }
  // the last eruption, when the volcano is not erupting, and the time since. "Today" is the day the page is rendered.
  if (!stats.current && stats.lastStart && stats.lastEnd) {
    const now = new Date();
    const today: Ymd = [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()];
    const sameYear = stats.lastStart[0] === stats.lastEnd[0];
    const exact = stats.lastStartPrecision === 'day' && stats.lastEndPrecision === 'day';
    // dates are written no more exactly than the Smithsonian gives them
    set('last_start', sameYear && exact ? `${MONTHS[stats.lastStart[1]]} ${stats.lastStart[2]}` : dateText(stats.lastStart, stats.lastStartPrecision, true));
    // "(date uncertain)" when the record puts a question mark on an end date it gives to the day (the rule of cur_since)
    set('last_end', `${dateText(stats.lastEnd, stats.lastEndPrecision, true)}${stats.lastEndQuestioned ? ' (date uncertain)' : ''}`);
    set('last_end_short', dateText(stats.lastEnd, stats.lastEndPrecision));
    // an eruption that began and ended on one day is printed as that day, not as a range
    const oneDay = exact && stats.lastStart.every((part, i) => part === stats.lastEnd![i]);
    // the same holds when both dates print alike because the record gives them only to the month (Okataina: "May 1981")
    set('last_span', oneDay || ctx.last_start === ctx.last_end ? ctx.last_end : `${ctx.last_start} to ${ctx.last_end}`);
    set('last_year', stats.lastEnd[0]);
    set('last_end_unc_days', stats.lastEndUncertaintyDays);
    const length = spanBetween(stats.lastStart, stats.lastStartPrecision, stats.lastEnd, stats.lastEndPrecision);
    set('last_length', length.approx ? `about ${length.text}` : length.text);
    const days = daysBetween(stats.lastEnd, today);
    const quiet = spanBetween(stats.lastEnd, stats.lastEndPrecision, today, 'day', true);
    set('quiet_span', quiet.approx ? `about ${quiet.text}` : quiet.text);
    const years = Math.floor(days / 365.2425);
    if (years >= 2) {
      set('quiet_number', years);
      set('quiet_unit', 'years');
    } else {
      const months = Math.max(1, Math.floor(days / 30.44));
      set('quiet_number', months);
      set('quiet_unit', months === 1 ? 'month' : 'months');
    }
  }
  // a last eruption the record gives only by year (Pico de Orizaba: 1846): the year, and the calendar years since.
  // {last_start} and {last_end} stay unset, so a sentence that needs a day cannot be written for such a volcano.
  if (!stats.current && stats.lastYearOnly !== null) {
    const newest = stats.all[stats.all.length - 1];
    const years = new Date().getUTCFullYear() - stats.lastYearOnly;
    set('last_year', stats.lastYearOnly);
    set('last_span', newest.ey && newest.ey !== newest.sy ? `${newest.sy} to ${newest.ey}` : String(newest.sy));
    set('quiet_number', years);
    set('quiet_unit', years === 1 ? 'year' : 'years');
    set('quiet_span', `about ${years} ${years === 1 ? 'year' : 'years'}`);
  }
  // a last eruption the record dates from deposits, as a year with a margin (Chimborazo: 550 CE ± 150 years): the year
  // with its era, the margin, and the years since rounded to the size of the margin, never counted to the year
  if (!stats.current && stats.lastYearMargin) {
    const { year, margin } = stats.lastYearMargin;
    const step = margin < 50 ? 10 : margin < 500 ? 100 : 1000;
    // there is no year 0: from a year before the common era the count is one less than the plain difference
    const since = roundTo(new Date().getUTCFullYear() - year - (year < 0 ? 1 : 0), step);
    set('last_year', yearText(year));
    set('last_margin', fmt(margin));
    set('last_span', `about ${yearText(year)} (± ${fmt(margin)} years)`);
    set('quiet_number', fmt(since));
    set('quiet_unit', 'years');
    set('quiet_span', `about ${fmt(since)} years`);
    set('quiet_round', fmt(step));
  }
  // a last eruption whose year the record marks with a question mark and gives no margin (Pululahua: "0290 ?"): the year
  // with its era and the word uncertain, and the years since to the nearest 100
  if (!stats.current && stats.lastYearQuestioned !== null) {
    const year = stats.lastYearQuestioned;
    const since = roundTo(new Date().getUTCFullYear() - year - (year < 0 ? 1 : 0), 100);
    set('last_year', yearText(year));
    set('last_span', `about ${yearText(year)} (date uncertain)`);
    set('quiet_number', fmt(since));
    set('quiet_unit', 'years');
    set('quiet_span', `about ${fmt(since)} years`);
    set('quiet_round', '100');
  }
  // the observatory's last eruption, when it is later than the newest on the list (D-68)
  if (profile.agency_last && !profile.agency_last.date) {
    // the observatory gives an age, not a date: its own words lead the headline and the key facts, nothing is counted
    const { text, ago, year, source } = profile.agency_last;
    if (!text) throw new Error(`record profile ${profile.slug}: agency_last needs a date or a text`);
    if (!profile.sources.some((s) => s.id === source)) {
      throw new Error(`record profile ${profile.slug}: agency_last.source "${source}" is not among the page's sources`);
    }
    if (stats.current) {
      throw new Error(`record profile ${profile.slug}: the Smithsonian lists this volcano as erupting; drop agency_last and re-read the page`);
    }
    set('agency_last', text);
    if (ago !== undefined) set('agency_ago', fmt(ago));
    else if (year !== undefined) set('agency_ago', fmt(roundTo(new Date().getUTCFullYear() - year, 10)));
  } else if (profile.agency_last) {
    const { source } = profile.agency_last;
    const date = profile.agency_last.date as string;
    const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(date);
    if (!match) throw new Error(`record profile ${profile.slug}: agency_last.date "${date}" is not YYYY-MM-DD or YYYY-MM`);
    if (!profile.sources.some((s) => s.id === source)) {
      throw new Error(`record profile ${profile.slug}: agency_last.source "${source}" is not among the page's sources`);
    }
    const precision = match[3] ? 'day' : 'month';
    const agency: Ymd = [Number(match[1]), Number(match[2]), match[3] ? Number(match[3]) : 1];
    // the list's newest eruption, as a date that can be compared with the observatory's
    const listNewest: Ymd | null = stats.current
      ? null
      : stats.lastEnd ??
        (stats.lastYearOnly !== null ? [stats.lastYearOnly, 12, 31] : stats.lastYearMargin ? [stats.lastYearMargin.year, 12, 31] : null);
    const before = (a: Ymd, b: Ymd) => a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2];
    if (stats.current || (listNewest && !before(precision === 'month' ? [listNewest[0], listNewest[1], 1] : listNewest, agency))) {
      throw new Error(
        `record profile ${profile.slug}: the Smithsonian's list now reaches the observatory's last eruption (${date}); ` +
          'drop agency_last and re-read the headline, the key facts and every sentence that names that eruption',
      );
    }
    const now = new Date();
    const today: Ymd = [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()];
    set('agency_last', dateText(agency, precision, true));
    set('agency_last_year', agency[0]);
    // the time since: a month-only date is counted from the month's last day, so neither the span nor the whole years
    // or months are ever more than the time that has passed (Whakaari, October 2026: "1 month", not "about 2 months")
    const monthEnd: Ymd = [agency[0], agency[1], new Date(Date.UTC(agency[0], agency[1], 0)).getUTCDate()];
    const since: Ymd = precision === 'month' ? monthEnd : agency;
    const quiet = spanBetween(since, precision, today, 'day', true);
    set('agency_quiet_span', quiet.approx ? `about ${quiet.text}` : quiet.text);
    const days = daysBetween(since, today);
    const years = Math.floor(days / 365.2425);
    if (years >= 2) {
      set('agency_quiet_number', years);
      set('agency_quiet_unit', 'years');
    } else {
      const months = Math.max(1, Math.floor(days / 30.44));
      set('agency_quiet_number', months);
      set('agency_quiet_unit', months === 1 ? 'month' : 'months');
    }
    if (stats.lastEnd) {
      const gap = spanBetween(stats.lastEnd, stats.lastEndPrecision, agency, precision);
      set('agency_gap', gap.approx ? `about ${gap.text}` : gap.text);
    }
  }
  if (profile.facts.count_from) {
    set('since_year', profile.facts.count_from);
    set('n_since', stats.all.filter((e) => e.sy >= (profile.facts.count_from as number)).length);
  }
  // eruptions by vent, from the list's own "area" field
  if (profile.vents) {
    const from = profile.facts.count_from;
    const pool = stats.all.filter((e) => from === undefined || e.sy >= from);
    for (const [key, pattern] of Object.entries(profile.vents)) {
      const re = new RegExp(pattern, 'i');
      const hits = pool.filter((e) => e.area && re.test(e.area));
      if (!hits.length) throw new Error(`record profile ${profile.slug}: no eruption on the list names the vent "${pattern}"`);
      const newest = hits[hits.length - 1];
      if (newest.smod || newest.sdmod) throw new Error(`record profile ${profile.slug}: the newest eruption at "${pattern}" carries a mark on its date; write that sentence by hand`);
      const precision: Precision = newest.sm && newest.sd ? precisionOf(newest.sdunc) : newest.sm ? 'month' : 'year';
      set(`n_vent_${key}`, hits.length);
      set(`vent_last_${key}`, dateText([newest.sy, newest.sm || 1, newest.sd || 1], precision, true));
    }
  }

  // pauses and share of time in eruption
  if (stats.countedFrom) {
    set('n_pauses_word', word(stats.pauses.length));
    set('pause_years', stats.pauseYears.toFixed(1));
    // to the nearest year: rounded up, a span of 169.3 years printed as "almost 170" once the list's last update moved
    set('span_years', Math.round(stats.spanYears));
    set('share', stats.sharePercent.toFixed(0));
    const first = stats.periods.find((row) => !row.openStart);
    const precision = first ? first.startPrecision : 'day';
    set('counted_from', dateText(stats.countedFrom, precision, true));
    set('counted_year', stats.countedFrom[0]);
    set('counted_month_year', precision === 'year' ? String(stats.countedFrom[0]) : `${MONTHS[stats.countedFrom[1]]} ${stats.countedFrom[0]}`);
  }
  if (stats.periods.length && stats.periods[0].openStart) set('open_before', stats.periods[0].start[0]);
  if (stats.pauses.length) {
    const longest = stats.pauses.reduce((x, y) => (y.days > x.days ? y : x));
    set('longest_gap_years', Math.floor(longest.days / 365.2425));
    set('longest_gap_from_year', longest.from[0]);
    set('longest_gap_to_year', longest.to[0]);
  }

  // heights
  const own = profile.facts.summit_m !== undefined && profile.facts.summit_ft !== undefined;
  if (own !== (profile.facts.summit_source !== undefined)) throw new Error(`record profile ${profile.slug}: summit_m, summit_ft and summit_source go together`);
  const summit: RecordData['summit'] = own
    ? { m: profile.facts.summit_m as number, ft: profile.facts.summit_ft as number }
    : volcano.elevation !== null
      ? { m: volcano.elevation, ft: Math.round(feet(volcano.elevation)) }
      : null;
  let ground: RecordData['ground'] = null;
  if (profile.facts.ground === 'etopo') {
    const row = getGround(profile.volcano_number);
    if (!row || row.land_m === null) throw new Error(`record profile ${profile.slug}: no land height in etopo-ground.json`);
    ground = { m: roundTo(row.land_m, 50), from: 'etopo' };
  } else if (typeof profile.facts.ground === 'number') {
    if (!profile.facts.ground_source) throw new Error(`record profile ${profile.slug}: a typed ground height needs ground_source`);
    ground = { m: profile.facts.ground, from: profile.facts.ground_source };
  }
  if (ground && summit) {
    const rise = roundTo(summit.m - ground.m, 50);
    set('ground_m', fmt(ground.m));
    set('ground_ft', fmt(roundTo(feet(ground.m), 100)));
    set('rise_m', fmt(rise));
    set('rise_ft', fmt(roundTo(feet(rise), 100)));
    set('ring_km', 15);
    set('ring_mi', 9);
  }
  // a caldera drawing's levels, so the text prints the same numbers as the drawing
  const cut = profile.section.cut;
  if (cut) {
    const level = (key: string, l: { m: number; ft: number }) => {
      set(`${key}_m`, fmt(l.m));
      set(`${key}_ft`, fmt(l.ft));
    };
    const surface = cut.fills[cut.fills.length - 1];
    level('rim', cut.rim);
    level('cfloor', cut.floor);
    level('pit', cut.pit);
    if (cut.before) level('before', cut.before);
    cut.fills.forEach((l, i) => level(`fill${i + 1}`, l));
    if (surface) {
      level('surface', surface);
      // differences are taken in each unit from the source's own figures
      set('refill_m', fmt(surface.m - cut.pit.m));
      set('refill_ft', fmt(surface.ft - cut.pit.ft));
      if (cut.before) {
        set('short_m', fmt(cut.before.m - surface.m));
        set('short_ft', fmt(cut.before.ft - surface.ft));
      }
    }
    if (cut.before) {
      set('drop_m', fmt(cut.before.m - cut.pit.m));
      set('drop_ft', fmt(cut.before.ft - cut.pit.ft));
    }
    if (cut.fountain) level('fountain', cut.fountain);
  }
  // a flooded caldera's levels, so the text prints the same numbers as the drawing
  const basin = profile.section.basin;
  if (basin) {
    for (const [key, level] of [['floor', basin.floor], ['depth', basin.depth], ['dome', basin.dome]] as const) {
      set(`${key}_m`, fmt(level.m));
      set(`${key}_ft`, fmt(roundTo(feet(level.m), 10)));
    }
  }
  const cones = profile.section.cones;
  if (cones) {
    set('floor_m', fmt(cones.floor.m));
    set('floor_ft', fmt(Math.round(feet(cones.floor.m))));
    cones.cones.forEach((c, i) => {
      set(`cone${i + 1}_m`, fmt(c.m));
      set(`cone${i + 1}_ft`, fmt(Math.round(feet(c.m))));
    });
    if (cones.width) {
      set('width_km', fmt(cones.width.km));
      set('width_mi', fmt(cones.width.mi));
    }
  }
  const lagoon = profile.section.lagoon;
  if (lagoon) {
    for (const [key, level] of [['wall', lagoon.wall], ['depth', lagoon.depth], ['island', lagoon.island]] as const) {
      set(`${key}_m`, fmt(level.m));
      set(`${key}_ft`, fmt(level.ft ?? roundTo(feet(level.m), 10)));
    }
    if (lagoon.lake) {
      if (lagoon.edge) throw new Error(`record profile ${profile.slug}: lagoon.lake and lagoon.edge cannot be combined`);
      set('lake_m', fmt(lagoon.lake.m));
      set('lake_ft', fmt(lagoon.lake.ft ?? roundTo(feet(lagoon.lake.m), 10)));
    }
    // on the hollow's edge the young cone is the summit: one figure for both, in the feet the page prints
    if (lagoon.edge && summit) set('island_ft', fmt(summit.ft));
  }
  if (profile.section.former) {
    set('former_m', fmt(profile.section.former.m));
    set('former_ft', fmt(profile.section.former.ft));
    if (summit) {
      set('lost_m', fmt(profile.section.former.m - summit.m));
      set('lost_ft', fmt(profile.section.former.ft - summit.ft));
    }
  }
  if (volcano.elevation !== null) {
    set('gvp_summit_m', fmt(volcano.elevation));
    set('gvp_summit_ft', fmt(Math.round(feet(volcano.elevation))));
  }
  if (profile.section.kind === 'none') {
    const { kind: _kind, ...rest } = profile.section;
    void _kind;
    if (Object.keys(rest).length) throw new Error(`record profile ${profile.slug}: section.kind "none" draws nothing, so it takes no other section fields (found ${Object.keys(rest).join(', ')})`);
  } else if (!profile.section.caption || !profile.section.caption.trim()) {
    throw new Error(`record profile ${profile.slug}: a section drawing needs its caption`);
  }
  const seamount = profile.section.seamount;
  const rows = profile.section.rows;
  const flank = profile.section.flank;
  if (flank) {
    if (profile.section.kind !== 'land' || rows !== undefined || profile.section.former || profile.section.ice_from_m !== undefined) throw new Error(`record profile ${profile.slug}: section.flank belongs to the land drawing and cannot be combined with crater rows, an earlier summit or an ice line`);
    if (!summit || flank.m >= summit.m || flank.m <= (ground?.m ?? 0)) throw new Error(`record profile ${profile.slug}: section.flank.m must lie between the land around the volcano and its summit`);
    if (!flank.label || !flank.label.trim()) throw new Error(`record profile ${profile.slug}: section.flank needs a label, the dome's name for the phone drawing`);
    set('flank_m', fmt(flank.m));
    set('flank_ft', fmt(Math.round(feet(flank.m) / 100) * 100));
  }
  if (rows !== undefined && (profile.section.kind !== 'land' || ![3, 5, 7].includes(rows))) throw new Error(`record profile ${profile.slug}: section.rows is 3, 5 or 7 and belongs to the land drawing`);
  if (profile.section.baseline_at_sea && (!profile.section.baseline || profile.facts.ground)) throw new Error(`record profile ${profile.slug}: section.baseline_at_sea needs section.baseline and a volcano drawn rising from water (no facts.ground)`);
  if (rows !== undefined && (profile.section.crater || profile.section.crater_share || profile.section.crater_depth_m !== undefined || profile.section.dome_m || profile.section.former || profile.section.ice_from_m !== undefined)) throw new Error(`record profile ${profile.slug}: section.rows cannot be combined with a crater, a dome, an ice line or an earlier summit`);
  if ((profile.section.kind === 'seamount') !== Boolean(seamount)) throw new Error(`record profile ${profile.slug}: section.kind "seamount" and section.seamount go together`);
  // a top under the sea is printed as a depth ("111 ft (34 m) below sea level"), never as a height with a minus sign
  if (summit && summit.m < 0 && !seamount) throw new Error(`record profile ${profile.slug}: a summit below sea level needs the seamount drawing`);
  if (seamount) {
    if (!summit || summit.m >= 0 || summit.ft >= 0 || !own) throw new Error(`record profile ${profile.slug}: the seamount drawing needs the top's depth as summit_m and summit_ft below zero, with summit_source`);
    if (seamount.crater && seamount.crater.m <= -summit.m) throw new Error(`record profile ${profile.slug}: the crater floor must lie deeper than the top`);
    if (ground) throw new Error(`record profile ${profile.slug}: a seamount has no land around it: leave facts.ground out`);
    set('cone_height_m', fmt(seamount.height.m));
    set('cone_height_ft', fmt(seamount.height.ft ?? roundTo(feet(seamount.height.m), 10)));
    if (seamount.crater) {
      set('crater_floor_m', fmt(seamount.crater.m));
      set('crater_floor_ft', fmt(seamount.crater.ft ?? roundTo(feet(seamount.crater.m), 10)));
    }
    if (seamount.foot) {
      set('foot_km', seamount.foot.km);
      set('foot_mi', seamount.foot.mi);
    }
    if (seamount.crater_width) {
      set('crater_width_m', fmt(seamount.crater_width.m));
      set('crater_width_ft', fmt(seamount.crater_width.ft));
    }
  }
  if (profile.section.root_m !== undefined) {
    set('root_m', fmt(profile.section.root_m));
    set('root_ft', fmt(roundTo(feet(profile.section.root_m), 50)));
  }
  if (summit && summit.m < 0) {
    set('summit_below_m', fmt(-summit.m));
    set('summit_below_ft', fmt(-summit.ft));
  } else if (summit) {
    set('summit_m', fmt(summit.m));
    set('summit_ft', fmt(summit.ft));
    if (profile.facts.base_m !== undefined) {
      const total = summit.m + profile.facts.base_m;
      set('base_m', fmt(profile.facts.base_m));
      set('base_ft', fmt(roundTo(feet(profile.facts.base_m), 100)));
      set('total_exact_m', fmt(total));
      set('total_m', fmt(roundTo(total, 100)));
      set('total_ft', fmt(roundTo(feet(total), 100)));
    }
    if (profile.facts.terrace_m) {
      set('terr_m0', profile.facts.terrace_m[0]);
      set('terr_m1', profile.facts.terrace_m[1]);
      set('terr_ft0', fmt(roundTo(feet(profile.facts.terrace_m[0]), 100)));
      set('terr_ft1', fmt(roundTo(feet(profile.facts.terrace_m[1]), 10)));
    }
    if (profile.facts.alt_top_m !== undefined) {
      set('alt_top_m', profile.facts.alt_top_m);
      set('top_diff', profile.facts.alt_top_m - summit.m);
    }
  }

  // the eruption record
  set('n_all', stats.all.length);
  // the count in words, for a sentence ("all three eruptions"); numbers past the word list stay figures
  set('n_all_word', word(stats.all.length));
  // the two longest eruptions in the record that have both dates, as "1823 to 1894" and whole years
  const longOnes = stats.spans
    .filter((span) => !span.continuing && !span.openStart && span.eruption.ey)
    .map((span) => ({ span, days: daysBetween(span.start, span.end) }))
    .sort((a, b) => b.days - a.days)
    .slice(0, 2);
  longOnes.forEach(({ span, days }, i) => {
    set(`long${i + 1}_span`, `${span.start[0]} to ${span.end[0]}`);
    set(`long${i + 1}_years`, Math.floor(days / 365.2425));
  });
  if (stats.all.length) set('oldest', stats.all[0].sy < 0 ? `${-stats.all[0].sy} BCE` : `${stats.all[0].sy} CE`);
  set('n_mag', stats.methods['Correlation: Magnetism'] ?? 0);
  const radiocarbon = (stats.methods['Isotopic: 14C (uncalibrated)'] ?? 0) + (stats.methods['Isotopic: 14C (calibrated)'] ?? 0);
  set('n_rc', radiocarbon);
  set('n_rc_word', word(radiocarbon));
  set('n_vei0', stats.all.filter((e) => e.vei === 0).length);
  set('n_written', stats.methods['Observations: Reported'] ?? 0);
  // eruptions dated by matching ash layers, and the smallest and largest margin the list puts on a year (Chimborazo: 75 and 2,500 years)
  set('n_tephra', stats.methods['Correlation: Tephrochronology'] ?? 0);
  set('n_tephra_word', word(stats.methods['Correlation: Tephrochronology'] ?? 0));
  const margins = stats.all.map((e) => e.sunc).filter((m): m is number => typeof m === 'number' && m > 0);
  if (margins.length) {
    set('margin_min', fmt(Math.min(...margins)));
    set('margin_max', fmt(Math.max(...margins)));
    set('n_margin', margins.length);
  }
  // eruptions someone saw (reports, photos, instruments) against those dated from the rocks afterwards
  const observed = Object.entries(stats.methods).reduce((sum, [method, n]) => sum + (method.startsWith('Observations:') ? n : 0), 0);
  set('n_observed', observed);
  set('n_dated', stats.all.length - observed);
  set('max_vei', stats.maxVei);
  {
    // the newest eruption's size, as the record table prints it
    const newest = stats.all[stats.all.length - 1];
    if (newest && newest.vei !== null && newest.vei !== undefined) set('last_vei', `${newest.vei}${newest.veiq === '?' ? '?' : ''}`);
  }
  if (stats.maxVei !== null && stats.maxVei !== undefined) {
    // the largest eruptions in the list: how many reach the top size, and the year of the newest of them
    const top = stats.all.filter((e) => e.vei === stats.maxVei);
    if (top.length) {
      const newest = top[top.length - 1];
      set('n_max_vei', top.length);
      // when the Smithsonian questions the size of every eruption at the top of the list, the key fact says so (Pico de Orizaba: 5?)
      if (top.every((e) => e.veiq === '?')) set('max_vei_note', ' (uncertain)');
      // how many of them the Smithsonian gives without a question mark (Etna: one of its two VEI 5)
      set('n_max_vei_firm', top.filter((e) => e.veiq !== '?').length);
      set('largest_year', newest.sy < 0 ? `${-newest.sy} BCE` : String(newest.sy));
    }
    for (const size of [1, 2, 3, 4, 5, 6, 7]) set(`n_vei${size}`, stats.all.filter((e) => e.vei === size).length);
  }
  set('n_vei_none', stats.all.filter((e) => e.vei === null).length);
  // sizes the Smithsonian marks with a question mark ("5?" in the record table)
  set('n_vei_marked', stats.all.filter((e) => e.veiq === '?').length);
  // entries the Smithsonian lists as uncertain eruptions: they are in none of the counts and tables above
  {
    const unconfirmed = getEruptions(profile.volcano_number).filter((e) => !e.confirmed).length;
    set('n_unconfirmed', unconfirmed);
    set('n_unconfirmed_word', word(unconfirmed));
  }
  set('n_other', stats.all.length - (stats.methods['Observations: Reported'] ?? 0));
  if (volcano.rock) set('rock', volcano.rock.toLowerCase().replace(/\s*\/\s*/g, ' to '));
  if (volcano.type) {
    const type = volcano.type.replace(/\((es|s)\)/g, '').trim();
    set('type', TYPE_LABEL[type] ?? type);
  }

  // NOAA significant events
  set('noaa_n', 0);
  if (noaa.length) {
    const fatal = noaa.filter((e) => e.deaths > 0);
    const tsu = noaa.filter((e) => e.tsunami);
    set('noaa_n', noaa.length);
    set('noaa_n_word', word(noaa.length));
    set('noaa_first', noaa[0].y < 0 ? `${-noaa[0].y} BCE` : noaa[0].y);
    set('noaa_last', noaa[noaa.length - 1].y);
    set('noaa_fatal_count', fatal.length);
    set('noaa_fatal_word', cap(word(fatal.length)));
    // events whose toll NOAA describes (few, some, many, very many) without a count: the table prints the description,
    // and the text has to say so, which the expect line below enforces
    const described = noaa.filter((e) => !e.deaths && e.dd);
    set('noaa_described_count', described.length);
    set('noaa_described_word', word(described.length));
    if (described.length && profile.expect?.noaa_described_count === undefined) {
      throw new Error(`record profile ${profile.slug}: NOAA describes the death toll of ${described.length} event(s) without a count (${described.map((e) => e.y).join(', ')}). Say so in the text and add noaa_described_count to expect.`);
    }
    // with a thousands separator: a bare 1913 reads as a year
    set('noaa_deaths', fmt(fatal.reduce((sum, e) => sum + e.deaths, 0)));
    set('noaa_tsu', tsu.length);
    if (tsu.length) set('last_tsu_date', noaaDate(tsu[tsu.length - 1], true));
    if (fatal.length) {
      const worst = fatal.reduce((a, b) => (b.deaths > a.deaths ? b : a));
      set('worst_date', noaaDate(worst, true));
      set('worst_deaths', fmt(worst.deaths));
      set('worst_injuries', worst.injuries);
      set('last_death_date', noaaDate(fatal[fatal.length - 1], true));
    }
  }

  set('coords', `${Math.abs(volcano.lat)}°${volcano.lat >= 0 ? 'N' : 'S'}, ${Math.abs(volcano.lon)}°${volcano.lon >= 0 ? 'E' : 'W'}`);
  set('n_country', countVolcanoesIn(volcano.country));
  set('gvp_version', dates.gvpVersion);
  set('gvp_version_date', `${dates.gvpVersionDate[2]} ${MON[dates.gvpVersionDate[1]]} ${dates.gvpVersionDate[0]}`);

  // a dating method the page has no words for would be printed raw in the record table: stop instead (the list renamed
  // one in v. 5.4.1, and Fernandina's table read "observations: satellite (visible)" until the words were added)
  for (const e of stats.all) {
    if (e.method && !METHOD_LABEL[e.method]) throw new Error(`record profile ${profile.slug}: no reader words for the dating method "${e.method}". Add it to METHOD_LABEL in lib/eruptions.ts.`);
  }
  // typed sentences that lean on a value: stop the build when the data moves away from it
  for (const [key, value] of Object.entries(profile.expect ?? {})) {
    if (ctx[key] !== value) throw new Error(`record profile ${profile.slug}: the text expects {${key}} = "${value}", the data gives "${ctx[key]}". Re-read the sentences that use it.`);
  }

  return { profile, volcano, stats, noaa, ctx, retrieved: dates.retrieved, summit, ground };
}

/** Replace {tokens}. An unknown token is a build error, never an empty string. */
export function fill(text: string, ctx: Record<string, string>): string {
  return text.replace(/\{([a-z0-9_]+)\}/g, (_, key: string) => {
    if (!(key in ctx)) throw new Error(`record page: no value for {${key}}`);
    return ctx[key];
  });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Plain text of a content string: tokens filled, markup removed. For metadata and structured data. */
export function plain(text: string, ctx: Record<string, string>): string {
  return fill(text, ctx)
    .replace(/\[\[[a-z0-9]+\]\]/g, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
}

/** HTML of a content string: tokens filled, **bold**, [links](url) and [[source]] references rendered. */
export function rich(text: string, ctx: Record<string, string>, sourceIds: string[]): string {
  let html = esc(fill(text, ctx));
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\[\[([a-z0-9]+)\]\]/g, (_, id: string) => {
    const n = sourceIds.indexOf(id) + 1;
    if (!n) throw new Error(`record page: unknown source [[${id}]]`);
    return `<sup class="va-ref"><a href="#va-src-${n}" aria-label="Source ${n}">${n}</a></sup>`;
  });
  // Internal links only when the target page exists (lib/routes.ts decides).
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text: string, href: string) => {
    if (!href.startsWith('/')) return `<a href="${href}" rel="noopener">${text}</a>`;
    const target = resolveInternalPath(href);
    return target ? `<a href="${target}">${text}</a>` : text;
  });
  return html;
}
