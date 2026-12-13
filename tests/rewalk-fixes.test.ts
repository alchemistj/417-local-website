import { describe, expect, it } from "vitest";
import type { EventData } from "../src/lib/eventSchema";
import { isPrivateParty } from "../src/lib/eventQuality";
import { eventOccursOn, isWeekdayListing } from "../src/lib/events";
import { dedupeListings } from "../src/lib/familyFilter";

function ev(fields: Partial<EventData> & { id: string; title: string; start: string }): EventData {
  return { slug: fields.id, city: "Springfield", categories: [], ...fields } as unknown as EventData;
}

describe("Dec 12 re-walk fixes", () => {
  it("keeps a family's own milestone party off the lists, not a business anniversary", () => {
    expect(isPrivateParty(ev({ id: "a", title: "Gary & Betty's 55th Anniversary Celebration", start: "2026-12-19T23:30:00+00:00" }))).toBe(true);
    expect(isPrivateParty(ev({ id: "b", title: "Linda's 80th Birthday Party", start: "2026-12-19T23:30:00+00:00" }))).toBe(true);
    expect(isPrivateParty(ev({ id: "c", title: "Bass Pro Shops 50th Anniversary Celebration", start: "2026-12-19T23:30:00+00:00" }))).toBe(false);
    expect(isPrivateParty(ev({ id: "d", title: "Anniversary Sale at Barnes & Noble", start: "2026-12-19T23:30:00+00:00" }))).toBe(false);
    // The export's own title has no apostrophe; the robot's display title does.
    expect(isPrivateParty(ev({ id: "e", title: "Gary & Betty 55th Anniversary Celebration", start: "2026-12-19T23:30:00+00:00" }))).toBe(true);
    expect(isPrivateParty(ev({ id: "f", title: "Rock and Roll 50th Anniversary Tour", start: "2026-12-19T23:30:00+00:00" }))).toBe(false);
    expect(isPrivateParty(ev({ id: "g", title: "Hope & Faith Christmas Wedding Expo", start: "2026-12-19T23:30:00+00:00" }))).toBe(false);
  });

  it("puts a weekday-named long listing on that weekday only", () => {
    const karaoke = ev({ id: "k", title: "Finally Friday Karaoke party at Turtleheads", start: "2026-12-05T01:00:00+00:00", end: "2026-12-19T05:00:00+00:00", city: "Joplin" });
    expect(eventOccursOn(karaoke, "2026-12-11")).toBe(true); // Friday
    expect(eventOccursOn(karaoke, "2026-12-12")).toBe(false); // Saturday
    expect(eventOccursOn(karaoke, "2026-12-13")).toBe(false); // Sunday
    expect(eventOccursOn(karaoke, "2026-12-18")).toBe(true); // Friday
    // A long listing with no weekday in its title still covers every day.
    const watch = ev({ id: "w", title: "Chiefs Watch Party", start: "2026-12-13T21:00:00+00:00", end: "2026-12-28T05:00:00+00:00" });
    expect(eventOccursOn(watch, "2026-12-16")).toBe(true);
    expect(isWeekdayListing(karaoke)).toBe(true);
    expect(isWeekdayListing(watch)).toBe(false);
  });

  it("merges a run with that day's listing of the show at a bare street address", () => {
    const rows = [
      ev({ id: "run", title: "The Nutcracker 2026", start: "2026-12-19T18:00:00+00:00", end: "2026-12-21T18:00:00+00:00", venue: "Landers Theatre" }),
      ev({ id: "dec21", title: "The Nutcracker Single Tickets!", start: "2026-12-21T21:00:00+00:00", venue: "411 N Sherman Pkwy, Springfield, MO, United States, Missouri 65802" }),
    ];
    expect(dedupeListings(rows, "2026-12-21").map((row) => row.id)).toEqual(["dec21"]);
    // A different show at an address stays.
    const other = [
      rows[0],
      ev({ id: "market", title: "Holiday Market", start: "2026-12-21T21:00:00+00:00", venue: "411 N Sherman Pkwy" }),
    ] as EventData[];
    expect(dedupeListings(other, "2026-12-21")).toHaveLength(2);
  });
});
