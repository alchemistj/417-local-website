import { describe, expect, it } from "vitest";
import { eventCardModel } from "../src/lib/eventCard";
import { familyEventsOnDate } from "../src/lib/calendarView";
import { eventSchema, type EventData } from "../src/lib/eventSchema";
import { multiDayBounds, multiDayRangeLabel } from "../src/lib/events";
import {
  eventDisplayTitle,
  eventHookText,
  eventMetaDescription,
  eventPageTitle,
  eventWhoChip,
  tameShoutyTitle,
} from "../src/lib/eventPage";
import { readSiteEvents } from "./helpers/events";

const base = {
  id: "x",
  slug: "x",
  start: "2026-12-19T19:30:00-06:00",
  city: "Springfield",
  state: "MO",
  categories: ["live-music"],
  source_urls: ["https://example.com"],
} as const;

function event(partial: Partial<EventData> & Pick<EventData, "title">): EventData {
  return eventSchema.parse({ ...base, ...partial });
}

function title(t: string, extra: Partial<EventData> = {}): string {
  return eventPageTitle(event({ title: t, ...extra }));
}

const PLACE = " in Springfield · Dec 19";

describe("eventPageTitle", () => {
  it("keeps a short title whole, with the city, the date, and the brand", () => {
    expect(title("Larry Fleet")).toBe(`Larry Fleet${PLACE} | 417 Local`);
  });

  it("uses display_title and keeps the city when the brand no longer fits", () => {
    const named = title("CHIEFS WATCH PARTY @ THE WHERE HOUSE BAR", { display_title: "Chiefs Watch Party" });
    expect(named).toBe(`Chiefs Watch Party${PLACE} | 417 Local`);
    const fitted = title("Garden Lights at the Botanical");
    expect(fitted).toBe(`Garden Lights at the Botanical${PLACE}`);
    expect(fitted).not.toContain("| 417 Local");
    expect(fitted).toContain(" in Springfield · ");
  });

  it("shortens a long name at a word boundary and never drops the city or the date", () => {
    const raw = "Small Business Planning and Funding: A National Veterans Small Business Week Workshop";
    const t = title(raw);
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t.endsWith(PLACE)).toBe(true);
    expect(t).not.toContain("| 417 Local");
    const name = t.slice(0, -PLACE.length);
    expect(raw.startsWith(name)).toBe(true);
    expect(raw[name.length] === " " || raw[name.length] === ":" || raw.length === name.length).toBe(true);
    expect(name.endsWith(" ")).toBe(false);
  });

  it("uses the multi-day range in the title, not only the opening day", () => {
    const lion = readSiteEvents().find((item) => item.public_slug === "disney-s-lion-king-2026-12-02");
    expect(lion).toBeTruthy();
    const t = eventPageTitle(lion!);
    expect(t.length).toBeLessThanOrEqual(60);
    expect(t).toContain(" in Springfield · Dec 2–12");
    expect(t).not.toContain("Dec 2, 2026");
    expect(multiDayRangeLabel(lion!)).toBe("Dec 2–12");
  });
});

describe("display title, hook, and who chip", () => {
  it("falls back to the tamed title when display_title and hook are missing", () => {
    const shouty = event({ title: "CHIEFS WATCH PARTY @ THE WHERE HOUSE BAR" });
    expect(eventDisplayTitle(shouty)).toBe("Chiefs Watch Party @ The Where House Bar");
    expect(eventHookText(shouty)).toBe("");
    expect(eventWhoChip(shouty)).toBe("");
    const card = eventCardModel(shouty);
    expect(card.title).toBe("Chiefs Watch Party @ The Where House Bar");
    expect(card.hook).toBe("");
    expect(card.who).toBe("");
  });

  it("shows display_title, the hook, and a Who chip when the export has them", () => {
    const listed = event({
      title: "Anime & Game Pop Up Con with a Holiday Twist: Free Springfield Event",
      display_title: "Free Anime & Game Pop-Up Con",
      hook: "Free fan-art pop-up with Santa and Grinch photo ops and a free print. A quick stop for teens.",
      suits: "teens_up",
    });
    expect(eventDisplayTitle(listed)).toBe("Free Anime & Game Pop-Up Con");
    expect(eventHookText(listed)).toBe("Free fan-art pop-up with Santa and Grinch photo ops and a free print. A quick stop for teens.");
    expect(eventWhoChip(listed)).toBe("Who: Teens and up");
    expect(eventMetaDescription(listed)).toBe(eventHookText(listed));
    expect(eventMetaDescription(listed).startsWith("This is")).toBe(false);
    const card = eventCardModel(listed);
    expect(card.title).toBe("Free Anime & Game Pop-Up Con");
    expect(card.hook).toContain("Santa and Grinch");
    expect(card.who).toBe("Who: Teens and up");
  });

  it("drops an unknown suits value instead of failing the export", () => {
    const parsed = eventSchema.parse({ ...base, title: "Open Mic", suits: "everyone" });
    expect(parsed.suits).toBeUndefined();
    expect(eventWhoChip(parsed)).toBe("");
  });
});

describe("multi-day dates", () => {
  const friday = new Date("2026-12-11T16:00:00-06:00");

  it("shows Friday on the card during the run, and the range before opening night", () => {
    const lion = readSiteEvents().find((item) => item.public_slug === "disney-s-lion-king-2026-12-02");
    expect(lion).toBeTruthy();
    const during = eventCardModel(lion!, { now: friday });
    expect(during.month).toBe("Dec");
    expect(during.day).toBe("11");
    expect(during.schedule).toBe("Fri");
    expect(during.runLabel).toBe("Runs Dec 2–12");
    const before = eventCardModel(lion!, { now: new Date("2026-11-20T16:00:00-06:00") });
    expect(before.day).toBe("2–12");
    expect(before.runLabel).toBe("Runs Dec 2–12");
    const onFriday = eventCardModel(lion!, { onDate: "2026-12-11", now: new Date("2026-11-20T16:00:00-06:00") });
    expect(onFriday.day).toBe("11");
    expect(onFriday.schedule).toBe("Fri");
  });

  it("treats a show that ends after midnight as one night", () => {
    const party = event({
      title: "NYE with Damsel",
      start: "2027-01-01T02:00:00+00:00",
      end: "2027-01-01T06:00:00+00:00",
    });
    expect(multiDayBounds(party)).toBeNull();
    expect(eventPageTitle(party)).toContain("· Dec 31");
  });
});

describe("21+ stays off family lists", () => {
  it("leaves a 21+ event off Today", () => {
    const now = new Date("2026-12-11T16:00:00-06:00");
    const bar = event({
      id: "bar",
      title: "Chiefs Watch Party",
      start: "2026-12-11T19:00:00-06:00",
      suits: "21_plus",
      city_slug: "springfield",
    });
    const fair = event({
      id: "fair",
      title: "Holiday Market",
      start: "2026-12-11T17:00:00-06:00",
      suits: "whole_family",
      city_slug: "springfield",
    });
    expect(familyEventsOnDate([bar, fair], "springfield", "2026-12-11", now).map((item) => item.id)).toEqual(["fair"]);
  });
});

describe("tameShoutyTitle", () => {
  it("title-cases shouty titles and keeps short acronyms", () => {
    expect(tameShoutyTitle("WYNONNA JUDD – The Hard Truth Tour")).toBe("Wynonna Judd – The Hard Truth Tour");
    expect(tameShoutyTitle("Disney's THE LION KING – Great Southern Bank Broadway Season")).toBe(
      "Disney's The Lion King – Great Southern Bank Broadway Season",
    );
    expect(tameShoutyTitle("MSU Bands in Concert")).toBe("MSU Bands in Concert");
    expect(tameShoutyTitle("ICON Concerts Presents Gary Owen")).toBe("ICON Concerts Presents Gary Owen");
  });
});

describe("scraped-title fallback (until display_title ships)", () => {
  it("strips city tails, Tickets and glued-in dates", async () => {
    const { cleanScrapedTitle } = await import("../src/lib/eventPage");
    expect(cleanScrapedTitle("Anime & Game Pop Up Con with a Holiday Twist: Free Springfield Event")).toBe("Anime & Game Pop Up Con with a Holiday Twist");
    expect(cleanScrapedTitle("Candlelight: The Lord of the Rings - Springfield - Tickets")).toBe("Candlelight: The Lord of the Rings");
    expect(cleanScrapedTitle("Mid-States Wrestling Sat. December 12th- Springfield Missouri")).toBe("Mid-States Wrestling");
    expect(cleanScrapedTitle("Springfield Symphony")).toBe("Springfield Symphony");
    expect(cleanScrapedTitle("December Market")).toBe("December Market");
    expect(cleanScrapedTitle("Disney's THE LION KING – Great Southern Bank Broadway Season")).toBe("Disney's THE LION KING");
    expect(cleanScrapedTitle("It's A Wonderful Life 2026")).toBe("It's A Wonderful Life");
    expect(cleanScrapedTitle("Country Road Marketplace - Christmas Show")).toBe("Country Road Marketplace - Christmas Show");
    expect(cleanScrapedTitle("Next to Normal: A Reunion Benefit - Added Performance")).toBe("Next to Normal: A Reunion Benefit - Added Performance");
    expect(cleanScrapedTitle("Class of 2026")).toBe("Class of 2026");
  });

  it("never ends a shortened title on a dangling word", async () => {
    const { eventPageTitle } = await import("../src/lib/eventPage");
    const base = { id: "x", slug: "x", city: "Springfield", start: "2026-12-11T17:00:00-06:00", end: "2026-12-13T20:00:00-06:00", categories: [] };
    expect(eventPageTitle({ ...base, title: "Anime & Game Pop Up Con with a Holiday Twist: Free Springfield Event" } as never)).toBe("Anime & Game Pop Up Con in Springfield · Dec 11–13");
    expect(eventPageTitle({ ...base, title: "Disney's The Lion King – Great Family Fun Show at Hammons Hall" } as never)).toBe("Disney's The Lion King in Springfield · Dec 11–13");
  });
});
