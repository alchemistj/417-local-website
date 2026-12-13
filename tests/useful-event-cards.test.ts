import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listCardAction, listScanCityLead, listScanDrive, listScanLine, listScanPrice, listScanTime } from "../src/lib/eventListCard";
import { eventSchema, type EventData } from "../src/lib/eventSchema";
import { eventHookText } from "../src/lib/eventPage";

function ev(partial: Partial<EventData> & Pick<EventData, "id" | "title">): EventData {
  return eventSchema.parse({
    slug: partial.slug ?? partial.id,
    start: "2026-12-11T19:30:00-06:00",
    categories: [],
    city: "Springfield",
    city_slug: "springfield",
    state: "MO",
    ...partial,
  });
}

function scan(event: EventData, listedTime: string, pageCity?: string): string {
  return listScanLine(listScanPrice(event), listScanTime(listedTime), listScanDrive(pageCity, event));
}

describe("useful event list cards", () => {
  it("shows a listed dollar price even when the robot flagged the event free", () => {
    const santaDive = ev({ id: "santa-dive", title: "Santa Dive", is_free: true, price: "$20/Family Center Member | $30/Non-member | $15/Additional child" });
    expect(listScanPrice(santaDive)).toBe("$15-$30");
    const freeWithExtras = ev({ id: "free-extras", title: "Lights", is_free: true, price: "Free; $5 parking" });
    expect(listScanPrice(freeWithExtras)).toBe("Free");
  });

  it("renders a scan line with Free or a price, and leaves an unknown price out", () => {
    const freeFlag = ev({ id: "free-flag", title: "Park lights", is_free: true });
    const freeWord = ev({ id: "free-word", title: "Cinema Sunday", price: "FREE" });
    const freeLead = ev({ id: "free-lead", title: "Pop-up con", price: "Free admission; optional VIP tickets $15" });
    const dollars = ev({ id: "dollars", title: "Mystery Hour", price: "$25" });
    const range = ev({ id: "range", title: "Rudolph", price: "$20 adults, $15 students" });
    const dashed = ev({ id: "dashed", title: "Show", price: "$15–$45" });
    const cents = ev({ id: "cents", title: "Jo Koy", price: "$42.50–$128" });
    const usd = ev({ id: "usd", title: "Candlelight", price: "Starting at USD 41" });
    const numbered = ev({ id: "num", title: "Numbered", price: 25 });
    const missing = ev({ id: "missing", title: "Open house", price: null });
    const prose = ev({ id: "prose", title: "Museum", price: "Holiday activities included with museum admission" });
    const kidsFree = ev({ id: "kids", title: "Aglow", price: "Adults (16+): $20; Children (4–15): $15; Ages 3 & under: free" });

    expect(scan(freeFlag, "5:00 PM", "springfield")).toBe("Free · 5:00 PM");
    expect(listScanPrice(freeWord)).toBe("Free");
    expect(listScanPrice(freeLead)).toBe("Free");
    expect(listScanPrice(dollars)).toBe("$25");
    expect(listScanPrice(range)).toBe("$15-$20");
    expect(listScanPrice(dashed)).toBe("$15-$45");
    expect(listScanPrice(cents)).toBe("$42.50-$128");
    expect(listScanPrice(usd)).toBe("$41");
    expect(listScanPrice(numbered)).toBe("$25");
    expect(listScanPrice(missing)).toBe("");
    expect(listScanPrice(prose)).toBe("");
    expect(scan(kidsFree, "6:00 PM", "springfield")).toBe("$15-$20 · 6:00 PM");
    expect(listScanPrice(ev({ id: "comp", title: "Chapel", price: "Complimentary" }))).toBe("Free");
    expect(listScanPrice(ev({ id: "flag-wins", title: "Flag", is_free: true, price: "$25" }))).toBe("$25");
  });

  it("reads a price from the hook, then the description, and does not treat a free extra as free", () => {
    expect(listScanPrice(ev({ id: "pianos", title: "Dueling Pianos", price: null, hook: "Request songs and sing along. $5 cover, doors open at 7." }))).toBe("$5");
    expect(listScanPrice(ev({ id: "mtg", title: "Mandalors MTG", price: null, hook: "Play casual Commander. Entry is $30, RSVP needed." }))).toBe("$30");
    expect(listScanPrice(ev({ id: "soul", title: "Soul Sister Christmas", price: null, description: "A Christmas evening. Tickets are $15 per person." }))).toBe("$15");
    expect(listScanPrice(ev({
      id: "skate",
      title: "Festival of Lights Free Ice Skating",
      price: null,
      hook: "Skate outdoors at the ice park during the holiday festival of lights. Free, and open to all ages.",
    }))).toBe("Free");
    expect(listScanPrice(ev({ id: "park", title: "Lights", price: "Free; $5 parking" }))).toBe("Free");
    expect(listScanPrice(ev({ id: "photos", title: "Race", price: null, description: "Every finisher gets free race photos." }))).toBe("");
    expect(listScanPrice(ev({ id: "photos-price", title: "Race", price: "free race photos" }))).toBe("");
  });

  it("leads a cross-city scan line with the city and the drive", () => {
    const show = ev({ id: "away", title: "Symphony", price: "$35", city_slug: "springfield", city: "Springfield" });
    expect(listScanCityLead("branson", show)).toBe("In Springfield · about 50 min");
    expect(listScanLine("$35", "7:00 PM", "", listScanCityLead("branson", show))).toBe("In Springfield · about 50 min · $35 · 7:00 PM");
    expect(listScanCityLead("springfield", show)).toBe("");
  });

  it("says Time not listed when the time is unknown and keeps a listed time", () => {
    const show = ev({ id: "show", title: "Lion King" });
    expect(scan(show, "Time TBA")).toBe("Time not listed");
    expect(scan(show, "")).toBe("Time not listed");
    expect(listScanTime("7:30 PM")).toBe("7:30 PM");
    expect(listScanTime("All day")).toBe("All day");
  });

  it("adds a drive only for an event outside the page city", () => {
    const home = ev({ id: "home", title: "Gillioz show", price: "$25", city_slug: "springfield" });
    const away = ev({ id: "away", title: "Motocross", price: "$35", city_slug: "lebanon", city: "Lebanon" });
    expect(scan(home, "7:30 PM", "springfield")).toBe("$25 · 7:30 PM");
    expect(scan(away, "7:00 PM", "springfield")).toBe("$35 · 7:00 PM · about 55 min");
    expect(scan(away, "7:00 PM")).toBe("$35 · 7:00 PM");
    expect(listScanDrive("springfield", home)).toBe("");
    expect(listScanDrive("lebanon", away)).toBe("");
  });

  it("renders two buttons when an action URL exists and one when it does not", () => {
    const tickets = ev({
      id: "tickets",
      title: "Mystery Hour",
      venue: "Gillioz Theatre",
      action_type: "tickets",
      registration_url: "https://gillioztheatre.com/event/mystery",
    });
    const longVenue = ev({
      id: "long",
      title: "Lion King",
      venue: "Juanita K. Hammons Hall",
      action_type: "tickets",
      registration_url: "https://www.hammonshall.com/viewshow.aspx?ID=4081",
    });
    const details = ev({
      id: "details",
      title: "Parade",
      venue: "Commercial St",
      action_type: "details",
      source_urls: ["https://www.visitlebanonmo.org/parade"],
    });
    const nowhere = ev({
      id: "nowhere",
      title: "Quiet night",
      action_type: "details",
      source_urls: [],
      registration_url: null,
    });
    const exact = ev({
      id: "exact",
      title: "Expo",
      venue: "Springfield Expo Center",
      action_type: "tickets",
      registration_url: "https://www.ticketmaster.com/expo",
    });

    expect(listCardAction(tickets)).toEqual({
      label: "Tickets at Gillioz Theatre",
      href: "https://gillioztheatre.com/event/mystery",
    });
    expect("Gillioz Theatre".length).toBeLessThanOrEqual(22);
    expect(listCardAction(longVenue)?.label).toBe("Tickets");
    expect("Juanita K. Hammons Hall".length).toBeGreaterThan(22);
    expect(listCardAction(exact)?.label).toBe("Tickets");
    expect("Springfield Expo Center".length).toBeGreaterThan(22);
    expect(listCardAction(details)).toEqual({
      label: "Official page",
      href: "https://www.visitlebanonmo.org/parade",
    });
    expect(listCardAction(nowhere)).toBeNull();
    expect(listCardAction(ev({
      id: "maps",
      title: "Parade",
      action_type: "details",
      source_urls: ["https://www.google.com/maps/search/?api=1&query=park"],
    }))).toBeNull();
    expect(listCardAction(ev({
      id: "goo",
      title: "Parade",
      action_type: "details",
      source_urls: ["https://maps.app.goo.gl/abc"],
    }))).toBeNull();
    expect(listCardAction(ev({
      id: "listing",
      title: "Pianos",
      venue: "Biggs",
      action_type: "details",
      source_urls: ["https://allevents.in/springfield/dueling-pianos/1"],
    }))).toEqual({ label: "Event listing", href: "https://allevents.in/springfield/dueling-pianos/1" });
    expect(listCardAction(ev({
      id: "fb",
      title: "Market",
      action_type: "details",
      source_urls: ["https://www.facebook.com/events/123"],
    }))?.label).toBe("Event listing");
    expect(listCardAction(ev({ id: "novenue", title: "No venue", action_type: "tickets", venue: "", registration_url: "https://tickets.example.com/x" }))?.label).toBe("Official page");

    const list = readFileSync(new URL("../src/components/EventList.astro", import.meta.url), "utf8");
    expect(list).toContain("View event");
    expect(list).toContain("listCardAction");
    expect(list).toContain('target="_blank"');
  });

  it("drops category tag chips from list rows", () => {
    const list = readFileSync(new URL("../src/components/EventList.astro", import.meta.url), "utf8");
    expect(list).not.toMatch(/event-tag(?!s)/);
    expect(list).not.toContain("eventDisplayTags");
    expect(list).toContain("event-who");
    expect(list).toContain("event-free");
    expect(list).toContain("eventHookText");
    expect(list).toContain("event-place");
    expect(list).toContain("listScanLine");
  });
});

describe("eventHookText cut-off hooks", () => {
  const base = { title: "Santa Dive" } as never as Parameters<typeof eventHookText>[0];
  it("ends a hook cut mid-phrase on its last whole sentence", () => {
    const hook =
      "Swim with Santa and get underwater photos, plus a craft kit and free pool pass. $20 for members, $30 non-members; ages 6 mos.–12 yrs; register by";
    expect(eventHookText({ ...base, hook })).toBe(
      "Swim with Santa and get underwater photos, plus a craft kit and free pool pass.",
    );
  });
  it("hides a cut-off hook with no whole sentence", () => {
    expect(eventHookText({ ...base, hook: "Swim with Santa and get photos; register by" })).toBe("");
  });
  it("keeps a finished hook", () => {
    expect(eventHookText({ ...base, hook: "Dance to hip hop until 1:30 AM." })).toBe("Dance to hip hop until 1:30 AM.");
  });
});

describe("primary category (LHS Choir tagged networking)", () => {
  it("skips a business category the title doesn't support", async () => {
    const { primaryCategory } = await import("../src/lib/events");
    expect(primaryCategory(ev({ id: "lhs", title: "LHS Winter Choir Concert", categories: ["networking", "live-music"] }))).toBe("live-music");
    expect(primaryCategory(ev({ id: "bni", title: "Business Networking Breakfast", categories: ["networking", "food"] }))).toBe("networking");
  });
});
