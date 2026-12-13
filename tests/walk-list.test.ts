import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bandedEvents, hasEveningBand } from "../src/lib/eventListGroups";
import { eventPriceText } from "../src/lib/eventPage";
import { eventSchema, type EventData } from "../src/lib/eventSchema";
import { eventChicagoDate, isLongSpanListing, showLongSpanOnce, sortByStart, weekendPageDays } from "../src/lib/events";
import { readAllSiteEvents } from "./helpers/events";

function ev(partial: Partial<EventData> & Pick<EventData, "id" | "title" | "start">): EventData {
  return eventSchema.parse({
    slug: partial.slug ?? partial.id,
    categories: [],
    city: "Springfield",
    city_slug: "springfield",
    state: "MO",
    ...partial,
  });
}

describe("day and weekend list order", () => {
  const morning = ev({ id: "am", title: "Market", start: "2026-12-12T09:00:00-06:00" });
  const noon = ev({ id: "noon", title: "Lunch", start: "2026-12-12T12:00:00-06:00" });
  const evening = ev({ id: "pm", title: "Show", start: "2026-12-12T17:00:00-06:00" });
  const lateAfternoon = ev({ id: "four", title: "Matinee", start: "2026-12-12T16:59:00-06:00" });
  const untimed = ev({ id: "tba", title: "Open house", start: "2026-12-12" });

  it("keeps a date-only start on the written day, after that day's timed rows", () => {
    const party = ev({ id: "party", title: "Watch party", start: "2026-12-18" });
    const show = ev({ id: "show", title: "Show", start: "2026-12-18T19:00:00-06:00" });
    const nightBefore = ev({ id: "eve", title: "Eve", start: "2026-12-17T20:00:00-06:00" });
    expect(eventChicagoDate(party)).toBe("2026-12-18");
    expect(sortByStart([party, show, nightBefore]).map((event) => event.id)).toEqual(["eve", "show", "party"]);
    expect(bandedEvents([party, show], "day", "2026-12-18").map((band) => [band.id, band.events.map((event) => event.id)])).toEqual([
      ["evening", ["show"]],
      ["unlisted", ["party"]],
    ]);
  });

  it("puts timed rows first and files the rest under Time not listed", () => {
    const bands = bandedEvents([untimed, evening, morning], "timed", "2026-12-12");
    expect(bands.map((band) => band.heading)).toEqual([null, "Time not listed"]);
    expect(bands[0]?.events.map((event) => event.id)).toEqual(["am", "pm"]);
    expect(bands[1]?.events.map((event) => event.id)).toEqual(["tba"]);
  });

  it("splits a day page into morning, afternoon, and evening, with a jump when evening exists", () => {
    const bands = bandedEvents([untimed, evening, lateAfternoon, noon, morning], "day", "2026-12-12");
    expect(bands.map((band) => [band.id, band.events.map((event) => event.id)])).toEqual([
      ["morning", ["am"]],
      ["afternoon", ["noon", "four"]],
      ["evening", ["pm"]],
      ["unlisted", ["tba"]],
    ]);
    expect(hasEveningBand([morning, evening], "2026-12-12")).toBe(true);
    expect(hasEveningBand([morning], "2026-12-12")).toBe(false);
  });

  it("shows a long untimed run once, and a Friday listing on Fridays only", () => {
    const karaoke = readAllSiteEvents().find((event) => event.slug === "finally-friday-karaoke-party-at-turtleheads");
    expect(karaoke, "Finally Friday Karaoke").toBeTruthy();
    expect(isLongSpanListing(karaoke!)).toBe(true);
    // Re-walk, Dec 12: "Finally Friday Karaoke" showed on Saturday and Sunday. It is a Friday night.
    const saturday = new Date("2026-12-12T18:00:00-06:00");
    const weekend = showLongSpanOnce(weekendPageDays([karaoke!], saturday));
    expect(weekend.filter((day) => day.events.some((event) => event.id === karaoke!.id))).toEqual([]);
    const friday = new Date("2026-12-11T12:00:00-06:00");
    const days = showLongSpanOnce(weekendPageDays([karaoke!], friday));
    const hits = days.filter((day) => day.events.some((event) => event.id === karaoke!.id));
    expect(hits.map((day) => day.date)).toEqual(["2026-12-11"]);
    const watch = ev({ id: "watch", title: "Chiefs Watch Party", start: "2026-12-12T21:00:00+00:00", end: "2026-12-28T05:00:00+00:00" });
    const runs = showLongSpanOnce(weekendPageDays([watch], friday));
    expect(runs.filter((day) => day.events.length > 0).map((day) => day.date)).toEqual(["2026-12-12"]);
    const onSunday = bandedEvents([karaoke!], "day", "2026-12-13");
    expect(onSunday.map((band) => band.id)).toEqual(["unlisted"]);
    const laterDay = ev({ id: "run", title: "Drew Lynch at Springfield Comedy Club", start: "2026-12-11T02:00:00+00:00", end: "2026-12-13T04:00:00+00:00" });
    expect(bandedEvents([laterDay], "day", "2026-12-12").map((band) => band.id)).toEqual(["unlisted"]);
    expect(bandedEvents([laterDay], "timed", "2026-12-12").map((band) => band.id)).toEqual(["unlisted"]);
  });
});

describe("event page price line", () => {
  it("uses the list price and leaves the line out when the price is unknown", () => {
    expect(eventPriceText(ev({ id: "priced", title: "Show", start: "2026-12-12T19:00:00-06:00", price: "$25" }))).toBe("Price: $25");
    expect(eventPriceText(ev({ id: "free", title: "Skate", start: "2026-12-12T19:00:00-06:00", hook: "Skate outside. Free, and open to all ages." }))).toBe("Price: Free");
    expect(eventPriceText(ev({ id: "unknown", title: "Mystery", start: "2026-12-12T19:00:00-06:00" }))).toBe("");
  });
});

describe("list pages wire the walk fixes", () => {
  it("dedupes inside every event list and shrinks the phone hero", () => {
    const list = readFileSync(new URL("../src/components/EventList.astro", import.meta.url), "utf8");
    const weekend = readFileSync(new URL("../src/components/WeekendPage.astro", import.meta.url), "utf8");
    const day = readFileSync(new URL("../src/components/DayPage.astro", import.meta.url), "utf8");
    const css = readFileSync(new URL("../src/styles/global.css", import.meta.url), "utf8");
    expect(list).toContain("dedupeListings");
    expect(weekend).toContain("dedupeListings");
    expect(weekend).toContain("showLongSpanOnce");
    expect(day).toContain('bands="day"');
    expect(day).toContain("Jump to evening");
    expect(css).toContain(".compact-hero .skyline { display: none; }");
    expect(css).toContain("max-width: 600px");
  });
});
