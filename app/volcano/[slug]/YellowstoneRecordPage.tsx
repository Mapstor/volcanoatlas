import Link from "next/link";
import { preload } from "react-dom";
import "./record.css";
import JsonLd, { breadcrumbLd, faqLd } from "@/components/JsonLd";
import { RankBars, type RankBar } from "@/components/country/CountriesBars";
import LazyMap from "@/components/record/LazyMap";
import y from "@/data/sources/yellowstone.json";
import supers from "@/data/sources/supereruptions.json";
import { fmt } from "@/lib/eruptions";
import { countryHref } from "@/lib/routes";
import { getUsgsStatus } from "@/lib/usgs";
import CiteThis from "@/components/record/CiteThis";
import { SITE_URL } from "@/lib/site";

// the day this page was built, shown in the reference until the browser puts in the reader's own date
const BUILT = new Date();

/**
 * Yellowstone's page, in the look of the rebuilt volcano pages. Yellowstone is not in the Smithsonian's list of
 * volcanoes active in the past 10,000 years, so this page has no Smithsonian record: its figures are the USGS's
 * (data/sources/yellowstone.json and the Yellowstone rows of supereruptions.json, each naming its page) and the alert
 * level is read live from the USGS notification service.
 */

export const YELLOWSTONE_SLUG = "yellowstone";

type Key = keyof typeof y.sources;
const ORDER: Key[] = [
  "yvo1201",
  "faq-last",
  "history-questions",
  "history",
  "super-questions",
  "quakes",
  "yvo2024",
  "volcano-watch-2005",
];
const ref = (k: Key) => {
  const i = ORDER.indexOf(k) + 1;
  return `<sup class="va-ref"><a href="#va-src-${i}" aria-label="Source ${i}">${i}</a></sup>`;
};
const cuMi = (km3: number) => {
  const v = km3 * 0.239913;
  return v >= 10 ? fmt(Math.round(v)) : String(Number(v.toPrecision(2)));
};

function figures() {
  const calderas = supers.eruptions.filter((e) => e.volcano === "Yellowstone");
  const helens = supers.eruptions.find((e) => e.slug === "st-helens");
  if (calderas.length !== 3 || !helens)
    throw new Error(
      "Yellowstone page: expects the three caldera eruptions and Mount St. Helens in supereruptions.json",
    );
  for (const e of calderas)
    if (e.source !== "usgs-yellowstone-history")
      throw new Error(
        "Yellowstone page: the caldera rows must cite the USGS eruption history",
      );
  const byAge = [...calderas].sort((a, b) => b.km3 - a.km3);
  return { calderas, helens, byAge };
}

export function yellowstoneMeta() {
  return {
    title: "Yellowstone Volcano: Alert Level, Last Eruption & Supereruptions",
    description: `Yellowstone, the supervolcano under Yellowstone National Park: its USGS alert level, earthquakes this month, the last lava flow ${fmt(y.last_flow.years)} years ago, and the three caldera eruptions.`,
  };
}

export default async function YellowstoneRecordPage() {
  preload("/fonts/archivo-latin-wght-normal.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });
  preload("/fonts/caveat-700-basic.woff2", {
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  });
  const { calderas, helens, byAge } = figures();
  const usgs = await getUsgsStatus(y.usgs_vnum);
  const odds = supers.yellowstoneOdds;
  const m = y.monthly;
  const [huck, lava, mesa] = [
    "Huckleberry Ridge Tuff",
    "Lava Creek Tuff",
    "Mesa Falls Tuff",
  ].map((n) => calderas.find((e) => e.name === n)!);
  const us = countryHref("United States");
  const level = usgs
    ? `${usgs.alertLevel}, aviation color code ${usgs.colorCode}`
    : null;
  const S = ref;
  const HN = ORDER.length + 1;
  const H = `<sup class="va-ref"><a href="#va-src-${HN}" aria-label="Source ${HN}">${HN}</a></sup>`;

  const answer =
    `<strong>Yellowstone is not erupting.</strong> Its last eruption was a lava flow on the ${y.last_flow.place} about <strong>${fmt(y.last_flow.years)} years ago</strong>.${S("faq-last")}` +
    (usgs
      ? ` The USGS keeps it at alert level <strong>${usgs.alertLevel}</strong> (notice of ${usgs.noticeDate}).${H}`
      : "") +
    ` Its three great eruptions, about ${huck.when.replace("about ", "")}, ${mesa.when.replace("about ", "")} and ${lava.when.replace("about ", "")}, left calderas; the youngest is ${y.caldera.km[0]} by ${y.caldera.km[1]} km (${y.caldera.mi[0]} by ${y.caldera.mi[1]} miles).${S("history")}`;

  const bars = (small: boolean): RankBar[] =>
    [...byAge, helens].map((e) => ({
      label: e.name,
      value: e.km3,
      text: `${e.bound ? (small ? "<" : "under ") : ""}${cuMi(e.km3)}${small ? "" : " cu mi"}`,
      red: e.volcano === "Yellowstone" ? e.km3 : 0,
    }));

  const faq: [string, string][] = [
    [
      "Is Yellowstone erupting?",
      `No. Its last eruption was a lava flow about ${fmt(y.last_flow.years)} years ago${level ? `, and the USGS alert level is ${level}` : ""}.`,
    ],
    [
      "When did Yellowstone last erupt?",
      `About ${fmt(y.last_flow.years)} years ago, a lava flow that formed the ${y.last_flow.place}. The last caldera-forming eruption was ${lava.when}.`,
    ],
    [
      "What are the odds of Yellowstone erupting?",
      `The USGS puts the yearly chance of another caldera-forming eruption at about ${odds.text} (${odds.percent}) and says such an eruption is unlikely in the next few centuries.`,
    ],
    [
      "How big is the Yellowstone caldera?",
      `${y.caldera.km[0]} by ${y.caldera.km[1]} km (${y.caldera.mi[0]} by ${y.caldera.mi[1]} miles), by the USGS.`,
    ],
    [
      "How many earthquakes does Yellowstone have?",
      `${y.quakes_per_year.text} in a typical year, most too small to feel. In ${m.month} 2026 the network located ${m.quakes}, the largest magnitude ${m.largest}.`,
    ],
  ];

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Countries", path: "/countries" },
          ...(us ? [{ name: "United States", path: us }] : []),
          { name: "Yellowstone", path: `/volcano/${YELLOWSTONE_SLUG}` },
        ])}
      />
      <JsonLd
        data={faqLd(faq.map(([question, answer]) => ({ question, answer })))}
      />
      <article className="va-page">
        <header className="va-hero">
          <nav className="va-crumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/countries">Countries</Link>
              </li>
              {us ? (
                <li>
                  <Link href={us}>United States</Link>
                </li>
              ) : null}
              <li aria-current="page">Yellowstone</li>
            </ol>
          </nav>
          <h1 className="va-h1">Yellowstone</h1>
          <p className="va-dataline">
            USGS pages read December 7, 2026
            <span className="va-dot"> · </span>
            <a href="#va-sources">Sources</a>
          </p>
          <div className="va-big">
            <p className="va-since">Last eruption, a lava flow, about</p>
            <p className="va-years va-years-long">
              <span
                className="va-yearsnum va-yearsnum-long va-yearsnum-xl"
                style={{ ["--va-digits" as string]: 5.3 }}
              >
                {fmt(y.last_flow.years)}
                <svg
                  className="va-ring"
                  viewBox="0 0 220 150"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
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
              </span>{" "}
              <span className="va-yearsunit">years ago</span>
            </p>
            <p className="va-hand va-note1">
              {usgs
                ? `alert level ${usgs.alertLevel.toLowerCase()}`
                : "no eruption since"}
            </p>
          </div>
          <p
            className="va-answer"
            dangerouslySetInnerHTML={{ __html: answer }}
          />
          <figure className="va-strip">
            <div className="va-perf" aria-hidden="true" />
            <div className="va-stripin">
              <RankBars
                items={bars(false)}
                title="Volume of Yellowstone’s three caldera eruptions and of Mount St. Helens in 1980, in cubic miles"
              />
              <RankBars
                items={bars(true)}
                title="Volume of Yellowstone’s three caldera eruptions and of Mount St. Helens in 1980, in cubic miles"
                small
              />
            </div>
            <div className="va-perf" aria-hidden="true" />
          </figure>
          <p
            className="va-figcap"
            dangerouslySetInnerHTML={{
              __html: `Volume of ash and rock in Yellowstone’s three caldera-forming eruptions (red), with Mount St. Helens in 1980 for scale (under a quarter of a cubic mile).${S("history")}${S("volcano-watch-2005")}`,
            }}
          />
        </header>

        <div className="va-main">
          <section className="va-wide" id="va-now">
            <div>
              <h2 className="va-h2">Is Yellowstone erupting now?</h2>
              {usgs ? (
                <div className="va-weekly">
                  <p>
                    <strong>
                      USGS alert level: {usgs.alertLevel}, aviation color code{" "}
                      {usgs.colorCode}.
                    </strong>{" "}
                    From the {usgs.observatory}’s notice of {usgs.noticeDate}{" "}
                    (UTC).{" "}
                    <a href={usgs.noticeUrl} rel="noopener">
                      Read the notice
                    </a>
                  </p>
                </div>
              ) : null}
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `No. The Yellowstone Volcano Observatory’s update of ${m.date} put activity at background levels: ${m.quakes} earthquakes located in ${m.month}, the largest magnitude ${m.largest}, and no significant rise or fall of the ground in the caldera for several months.${S("yvo1201")}` +
                    ` That month Giant Geyser erupted four times and Steamboat Geyser, the world’s tallest, once.${S("yvo1201")}`,
                }}
              />
            </div>
          </section>

          <section className="va-wide" id="va-last">
            <div>
              <h2 className="va-h2">When did Yellowstone last erupt?</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `About ${fmt(y.last_flow.years)} years ago. Rhyolite lava flowed out then, and the largest flow formed the ${y.last_flow.place} in the southwest of Yellowstone National Park.${S("faq-last")}` +
                    ` Since the last caldera-forming eruption, about ${fmt(y.flows_since.since_years)} years ago, at least ${y.flows_since.rhyolite} rhyolite lava flows have come out of vents inside the caldera,${S("history-questions")} among about ${y.flows_since.nonexplosive} mostly non-explosive eruptions.${S("super-questions")}`,
                }}
              />
            </div>
          </section>

          <section className="va-wide" id="va-calderas">
            <div>
              <h2 className="va-h2">Yellowstone’s three caldera eruptions</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `Two of the three were supereruptions, over 240 cubic miles (1,000 km³) each; see <a href="/supervolcanoes">supervolcanoes</a>. The USGS gives the gap between them as ${y.recurrence.text}.${S("history-questions")}` +
                    ` The USGS dates the youngest to about 640,000 years ago on its eruption-history page and to about ${fmt(y.flows_since.since_years)} years ago on its questions page.${S("history")}${S("history-questions")}`,
                }}
              />
              <p className="va-tcap" id="va-t-cal">
                The three caldera-forming eruptions, largest first
              </p>
              <div
                className="va-scroll"
                role="region"
                aria-labelledby="va-t-cal"
                tabIndex={0}
              >
                <table className="va-table" aria-labelledby="va-t-cal">
                  <thead>
                    <tr>
                      <th scope="col">Eruption</th>
                      <th scope="col">When</th>
                      <th scope="col">Volume</th>
                      <th scope="col">Supereruption</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byAge.map((e) => (
                      <tr key={e.name}>
                        <td>{e.name}</td>
                        <td>{e.when}</td>
                        <td>
                          {cuMi(e.km3)} cubic miles ({fmt(e.km3)} km³)
                        </td>
                        <td>{e.super ? "yes" : "no"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p
                className="va-srcline"
                dangerouslySetInnerHTML={{
                  __html: `Source: USGS, Summary of Yellowstone eruption history.${S("history")} Cubic miles are converted.`,
                }}
              />
            </div>
          </section>

          <section className="va-wide" id="va-where">
            <div>
              <h2 className="va-h2">Where is Yellowstone?</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `In Yellowstone National Park, in the ${us ? `<a href="${us}">United States</a>` : "United States"}. The caldera is ${y.caldera.km[0]} by ${y.caldera.km[1]} km (${y.caldera.mi[0]} by ${y.caldera.mi[1]} miles).${S("history")}` +
                    ` The USGS gives the summit elevation as ${fmt(y.summit.ft)} ft (${fmt(y.summit.m)} m).${S("yvo1201")}`,
                }}
              />
              <LazyMap
                name="Yellowstone"
                lat={y.lat}
                lon={y.lon}
                zoom={8}
                detail={`last eruption about ${fmt(y.last_flow.years)} years ago`}
              />
            </div>
          </section>

          <section className="va-wide" id="va-quakes">
            <div>
              <h2 className="va-h2">
                How many earthquakes does Yellowstone have?
              </h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `${y.quakes_per_year.text} in a typical year; each year several of magnitude 3 to 4 are felt.${S("quakes")}` +
                    ` In 2024 the network located ${fmt(y.y2024.quakes)}, the largest magnitude ${y.y2024.largest}, and ${y.y2024.felt} were felt.${S("yvo2024")}` +
                    ` The strongest in the region on record, the magnitude ${y.hebgen.mw} Hebgen Lake earthquake of ${y.hebgen.year}, killed ${y.hebgen.deaths} people.${S("quakes")}`,
                }}
              />
            </div>
          </section>

          <section className="va-wide" id="va-hazards">
            <div>
              <h2 className="va-h2">Will Yellowstone erupt again?</h2>
              <p
                dangerouslySetInnerHTML={{
                  __html:
                    `The USGS puts the yearly chance of another caldera-forming eruption at about ${odds.text}, or ${odds.percent}, and says such an eruption is unlikely in the next few centuries. Lava flows are the most likely kind of future eruption, and the build-up to a big one would be detectable for weeks and perhaps months to years.${S("super-questions")}` +
                    ` On human timescales the most likely hazards are small hydrothermal explosions and strong earthquakes.${S("yvo2024")}`,
                }}
              />
              <p
                style={{ marginTop: "0.9em" }}
                dangerouslySetInnerHTML={{
                  __html: `Hydrothermal explosions, blasts of steam and rock from hot springs, happen now: at Biscuit Basin on ${y.biscuit.date} visitors had to run, and no one was hurt; at Norris Geyser Basin on ${y.norris.date} one left a crater about ${y.norris.ft} ft (${y.norris.m} m) across.${S("yvo2024")}`,
                }}
              />
            </div>
          </section>

          <section className="va-wide" id="va-faq">
            <h2 className="va-h2">Yellowstone questions and answers</h2>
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
            <h2 className="va-h2">
              Sources and how the numbers were calculated
            </h2>
            <div className="va-srcgrid">
              <ol className="va-srclist">
                {ORDER.map((k, i) => (
                  <li id={`va-src-${i + 1}`} key={k}>
                    {y.sources[k].publisher}.{" "}
                    <a href={y.sources[k].url} rel="noopener">
                      {y.sources[k].title}
                    </a>
                    .
                  </li>
                ))}
                <li id={`va-src-${HN}`}>
                  U.S. Geological Survey.{" "}
                  <a
                    href="https://volcanoes.usgs.gov/hans-public/"
                    rel="noopener"
                  >
                    Volcano Notification Service
                  </a>
                  {usgs ? `, notice of ${usgs.noticeDate}` : ""}.
                </li>
              </ol>
              <ul className="va-calc">
                <li>
                  Yellowstone is not on the Smithsonian’s list of volcanoes
                  active in the past 10,000 years, so every figure here is the
                  USGS’s.
                </li>
                <li>
                  <strong>Miles, feet and cubic miles</strong> are converted
                  from the USGS’s metric figures and rounded, except the summit,
                  whose feet the USGS gives.
                </li>
              </ul>
            </div>
            <CiteThis title="Yellowstone" url={`${SITE_URL}/volcano/${YELLOWSTONE_SLUG}`} built={[BUILT.getUTCFullYear(), BUILT.getUTCMonth() + 1, BUILT.getUTCDate()]} />
          </section>

          <nav className="va-wide va-related" aria-labelledby="va-related-h">
            <h2 className="va-h2" id="va-related-h">
              More to explore
            </h2>
            <div className="va-relgrid">
              <div>
                <ul>
                  <li>
                    <Link href="/supervolcanoes">Supervolcanoes</Link>
                  </li>
                  <li>
                    <Link href="/volcanic-explosivity-index">
                      Volcanic Explosivity Index (VEI)
                    </Link>
                  </li>
                  {us ? (
                    <li>
                      <Link href={us}>Volcanoes in the United States</Link>
                    </li>
                  ) : null}
                  <li>
                    <Link href="/active-volcanoes">Volcanoes erupting now</Link>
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
