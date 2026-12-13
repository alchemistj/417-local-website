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
      ev("hollywood", "A Hollywood Christmas - December Symhony", "The Hammons Hall for the Performing Arts", night),
      { ...ev("holiday", "Springfield Symphony: A Holiday Christmas", "Juanita K. Hammons Hall", night), hook: "Hear the orchestra." },
    ];
    expect(dedupeListings(symphony).map((row) => row.id)).toEqual(["holiday"]);

    const twoShows = [
      ev("early", "The Haygoods", "Clay Cooper Theatre", "2026-12-15T14:00:00-06:00"),
      ev("late", "A Magical Christmas", "Clay Cooper Theatre", "2026-12-15T19:30:00-06:00"),
    ];
    expect(dedupeListings(twoShows).map((row) => row.id)).toEqual(["early", "late"]);
  });

  it("on a day list, merges a run that opened earlier with that day's own listing of the show", () => {
    // Ron Funches, Dec 19: one row runs Dec 17-19, the other is the Dec 19 show at 6 PM.
    const funches = [
      { ...ev("run", "Ron Funches", "Springfield Comedy Club", "2026-12-18T00:00:00+00:00"), end: "2026-12-20T04:45:00+00:00" },
      { ...ev("dec19", "Ron Funches", "Springfield Comedy Club", "2026-12-20T00:00:00+00:00"), end: "2026-12-20T04:45:00+00:00" },
    ] as EventData[];
    expect(dedupeListings(funches, "2026-12-19").map((row) => row.id)).toEqual(["dec19"]);
    // Without a day, they are two different opening days and stay two rows.
    expect(dedupeListings(funches)).toHaveLength(2);
    // The Nutcracker, Dec 20: a Dec 19-21 run and the Dec 20 2 PM show, venue named two ways.
    const nutcracker = [
      { ...ev("run", "The Nutcracker 2026", "Landers Theatre", "2026-12-19T18:00:00+00:00"), end: "2026-12-21T18:00:00+00:00" },
      ev("dec20", "The Nutcracker 2026 - December 20, 2pm", "The Landers Theatre", "2026-12-20T20:00:00+00:00"),
    ] as EventData[];
    expect(dedupeListings(nutcracker, "2026-12-20").map((row) => row.id)).toEqual(["dec20"]);
    // Two different shows on the same day stay two rows.
    const twoComics = [
      { ...ev("a", "Ron Funches", "Springfield Comedy Club", "2026-12-18T00:00:00+00:00"), end: "2026-12-20T04:45:00+00:00" },
      ev("b", "Drew Lynch Live", "Springfield Comedy Club", "2026-12-20T02:45:00+00:00"),
    ] as EventData[];
    expect(dedupeListings(twoComics, "2026-12-19")).toHaveLength(2);
  });

  it("merges two listings at the same street number and minute when one title is inside the other", () => {
    const familyNight = [
      { ...ev("cafe", "Family Night Out", "Carmen's Market Cafe", "2026-12-17T23:00:00+00:00"), city: "Lebanon", address: "229 W. Commercial Street, Lebanon, MO, 65536" },
      { ...ev("addr", "Family Night Out - Christmas Cookies & Cocoa", "229 Commercial Street, Lebanon, MO 65536", "2026-12-17T23:00:00+00:00"), city: "Lebanon" },
    ] as EventData[];
    expect(dedupeListings(familyNight)).toHaveLength(1);
    const paint = [
      { ...ev("judes", "Paint and Sip", "Café Judes", "2026-12-15T20:00:00+00:00"), city: "Lebanon", address: "116 W. Commercial Street, Lebanon, MO, 65536" },
      { ...ev("addr", "Sip and Paint- Christmas Cards", "116 W. Commercial Street, 65536", "2026-12-15T20:00:00+00:00"), city: "Lebanon" },
    ] as EventData[];
    expect(dedupeListings(paint)).toHaveLength(1);
    // Different programs in two rooms of one building at the same minute stay two rows.
    const twoRooms = [
      { ...ev("a", "Storytime", "Kids Corner", "2026-12-17T16:00:00+00:00"), address: "4653 S Campbell Ave" },
      { ...ev("b", "Lego Club", "Teen Space", "2026-12-17T16:00:00+00:00"), address: "4653 S Campbell Ave" },
    ] as EventData[];
    expect(dedupeListings(twoRooms)).toHaveLength(2);
  });
});
