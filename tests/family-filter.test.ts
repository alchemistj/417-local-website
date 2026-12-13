import { describe, expect, it } from "vitest";
import type { EventData } from "../src/lib/eventSchema";
import { dedupeListings, isAdultNight, normalizedTitle } from "../src/lib/familyFilter";

function ev(id: string, title: string, venue: string, start: string): EventData {
  return { id, slug: id, title, venue, start, city: "Springfield", categories: [] } as unknown as EventData;
}

describe("family stopgap filter", () => {
  it("hides 21+, bar, pub, watch party and comedy club rows", () => {
    expect(isAdultNight(ev("a", "Chiefs Watch Party @ the Where House Bar", "Where House", "2026-12-13T12:00:00-06:00"))).toBe(true);
    expect(isAdultNight(ev("b", "Drew Lynch Live", "Springfield Comedy Club", "2026-12-12T20:45:00-06:00"))).toBe(true);
    expect(isAdultNight(ev("c", "Trivia Night (21+)", "Library Center", "2026-12-12T19:00:00-06:00"))).toBe(true);
    expect(isAdultNight(ev("d", "Live music", "Schultz & Dooley's Pub", "2026-12-12T19:00:00-06:00"))).toBe(true);
    expect(isAdultNight(ev("e", "The Lion King", "Hammons Hall", "2026-12-11T19:30:00-06:00"))).toBe(false);
    expect(isAdultNight(ev("f", "Christmas lights", "Bar-B-Q Barn", "2026-12-11T19:30:00-06:00"))).toBe(false);
  });

  it("merges the same show listed twice and one pop-up sold four ways", () => {
    expect(normalizedTitle("Candlelight: The Lord of the Rings - Springfield - Tickets")).toBe(normalizedTitle("Candlelight: The Lord of the Rings | Springfield"));
    const start = "2026-12-11T17:00:00-06:00";
    const rows = [
      ev("1", "Anime & Game Pop Up Con with a Holiday Twist", "University Plaza Hotel", start),
      ev("2", "Free Pop-Up Holiday Con: Springfield, Missouri", "University Plaza Hotel", start),
      ev("3", "Santa Dive", "Wonders of Wildlife", "2026-12-12T10:00:00-06:00"),
      ev("4", "Santa Dive 2026", "Wonders of Wildlife", "2026-12-12T13:00:00-06:00"),
      ev("5", "Rudolph", "Landers Theatre", "2026-12-11T19:30:00-06:00"),
    ];
    expect(dedupeListings(rows).map((row) => row.id)).toEqual(["1", "3", "5"]);
  });
});

describe("family stopgap filter, venue spelled two ways", () => {
  it("merges the same show when sources name the venue differently", () => {
    const rows = [
      ev("1", "Santa Dive", "Chesterfield Family Center", "2026-12-12T10:00:00-06:00"),
      ev("2", "Santa Dive 2026", "Chesterfield Family Center and Park", "2026-12-12T10:00:00-06:00"),
      ev("3", "Candlelight: The Lord of the Rings - Springfield - Tickets", "Stone Chapel at Drury University", "2026-12-12T18:00:00-06:00"),
      ev("4", "Candlelight: The Lord of the Rings | Springfield", "Drury University", "2026-12-12T20:30:00-06:00"),
    ];
    expect(dedupeListings(rows).map((row) => row.id)).toEqual(["1", "3"]);
  });
});

describe("one row per real event", () => {
  it("merges the walk's duplicate shows and keeps two shows at different times", () => {
    const night = "2026-12-15T19:30:00-06:00";
    const haygoods = [
      ev("hay", "Haygoods", "Clay Cooper Theatre", night),
      ev("xmas", "The Haygoods Christmas Show", "Clay Cooper Theatre", night),
    ];
    expect(dedupeListings(haygoods)).toHaveLength(1);

    const drew = [
      { ...ev("untimed", "Drew Lynch", "Springfield Comedy Club", "2026-12-12"), hook: "Watch comedian Drew Lynch." },
      ev("timed", "Drew Lynch Live", "Springfield Comedy Club", "2026-12-12T20:45:00-06:00"),
    ];
    expect(dedupeListings(drew).map((row) => row.id)).toEqual(["timed"]);

    const symphony = [
      ev("hollywood", "A Hollywood Christmas - December Symhony", "Hammons Hall", night),
      { ...ev("holiday", "Springfield Symphony: A Holiday Christmas", "Juanita K. Hammons Hall", night), hook: "Hear the orchestra." },
    ];
    expect(dedupeListings(symphony).map((row) => row.id)).toEqual(["holiday"]);

    const twoShows = [
      ev("early", "The Haygoods", "Clay Cooper Theatre", "2026-12-15T14:00:00-06:00"),
      ev("late", "A Magical Christmas", "Clay Cooper Theatre", "2026-12-15T19:30:00-06:00"),
    ];
    expect(dedupeListings(twoShows).map((row) => row.id)).toEqual(["early", "late"]);
  });
});
