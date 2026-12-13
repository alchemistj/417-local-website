import type { EventData } from "./eventSchema";
import { eventChicagoDate, eventHasClockTime, placeName } from "./events";

/**
 * Stopgap (Dec 11 2026, Council call) until the engine's `suits` field ships: weekend lists are for
 * families, so 21+ nights, bar and pub nights, watch parties and comedy-club shows stay off them.
 * The engine fix replaces this; keep it small.
 */
const ADULT_TITLE = /\b21\s?\+|\b21 and (over|up)\b|\bwatch party\b|\bbar crawl\b|\bpub crawl\b/i;
const ADULT_VENUE = /\b(bar|pub|tavern|saloon)\b(?!-b)|\bcomedy club\b/i;

export function isAdultNight(event: EventData): boolean {
  if (ADULT_TITLE.test(event.title)) return true;
  if (/@\s*the\s+[^@]*\b(bar|pub|tavern)\b/i.test(event.title)) return true;
  return ADULT_VENUE.test(placeName(event.venue));
}

/** "Candlelight: The Lord of the Rings - Springfield - Tickets" and "... | Springfield" read the same. */
export function normalizedTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(touring\)|\btickets?\b|\bspringfield(,?\s*(mo|missouri))?\b|\b20\d\d\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * "Juanita K. Hammons Hall" and "Juanita K. Hammons Hall for the Performing Arts" are one hall:
 * drop a leading "the" and "for the performing arts", then compare the first three words.
 */
function venueKey(event: EventData): string {
  return placeName(event.venue)
    .toLowerCase()
    .replace(/\bfor the performing arts\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the\s+/, "")
    .split(" ")
    .slice(0, 3)
    .join(" ");
}

/**
 * One row per real event: the same cleaned title on the same day (sources name the venue
 * differently: "Drury University" vs "Stone Chapel at Drury University"), or several listings that
 * start at the same minute at the same named venue (one pop-up sold four ways). Lists are per city.
 * Keeps the first row it sees, so pass the list in display order.
 */
export function dedupeListings(events: EventData[]): EventData[] {
  const seen = new Set<string>();
  const out: EventData[] = [];
  for (const event of events) {
    const date = eventChicagoDate(event);
    const venue = venueKey(event);
    const keys = [`t|${normalizedTitle(event.title)}|${date}`];
    if (venue && eventHasClockTime(event)) keys.push(`s|${venue}|${event.start}`);
    if (keys.some((key) => seen.has(key))) continue;
    for (const key of keys) seen.add(key);
    out.push(event);
  }
  return out;
}

/**
 * Not something to go to: city meetings and weekly worship services (Branson's Board of Aldermen
 * and Garden Chapel Service were on the Dec 12 lists). Their event pages stay; lists skip them.
 */
const NOT_AN_OUTING = /\b(board of aldermen|city council|council meeting|board meeting|planning (?:and|&) zoning|commission meeting|work session|public hearing|chapel service|worship service|sunday service)\b/i;

export function isNotAnOuting(event: EventData): boolean {
  return NOT_AN_OUTING.test(event.title);
}

/**
 * A day's rows in the order a person scans for tonight: timed events by start time, then
 * all-day rows and multi-week runs with no clock time (a date-only start parses as the night
 * before, so it used to lead the day). One row per real event; no meetings or services.
 */
export function dayListOrder(events: EventData[]): EventData[] {
  const timed = events.filter((event) => eventHasClockTime(event) && event.time_tbd !== true);
  const untimed = events.filter((event) => !(eventHasClockTime(event) && event.time_tbd !== true));
  const byStart = (a: EventData, b: EventData) =>
    Date.parse(a.start) - Date.parse(b.start) || a.title.localeCompare(b.title);
  const ordered = [...timed.sort(byStart), ...untimed.sort((a, b) => a.title.localeCompare(b.title))];
  return dedupeListings(ordered.filter((event) => !isNotAnOuting(event)));
}
