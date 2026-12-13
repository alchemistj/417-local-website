import type { EventData } from "./eventSchema";
import { eventCitySlug } from "./eventPaths";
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

/** Drop a leading "the" and "for the performing arts" before venue words are compared. */
function cleanedVenueName(raw: string): string {
  return raw
    .replace(/\bfor the performing arts\b/gi, " ")
    .replace(/[^a-z0-9]+/gi, " ")
    .trim()
    .replace(/^the\s+/i, "");
}

function venueKey(event: EventData): string {
  return cleanedVenueName(placeName(event.venue)).toLowerCase();
}

/** Title words that are not distinctive enough to call two listings the same show. "Candlelight" is a series name: each program is its own show. */
const TITLE_STOP = new Set(
  "christmas holiday holidays show concert live event night springfield branson joplin lebanon bolivar candlelight".split(" "),
);

/** Venue words that show up in many different rooms. "hammons" and "cooper" are not in this set. */
const VENUE_STOP = new Set([
  ...TITLE_STOP,
  ..."theatre theater center centre arena plaza hotel house church museum school university college downtown gardens garden performing entertainment casino resort complex pavilion auditorium ballroom lounge market stadium gallery building street avenue boulevard county country missouri ozark ozarks national southern little great family music united states sunshine campbell glenstone battlefield jefferson chestnut kansas commercial republic walnut broadway highway drive farms farm trail ridge creek river court circle suite floor parkway restaurant restaurants".split(" "),
]);

function distinctiveWords(text: string, stop: Set<string>): Set<string> {
  const words = new Set<string>();
  for (const word of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (word.length >= 5 && !stop.has(word)) words.add(word);
  }
  return words;
}

function sharesWord(a: Set<string>, b: Set<string>): boolean {
  for (const word of a) if (b.has(word)) return true;
  return false;
}

/** "Hammons Hall" is contained in "Juanita K. Hammons Hall". A single shared word like "restaurant" is not. */
function oneContainsTheOther(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const word of small) if (!big.has(word)) return false;
  return true;
}

/**
 * Distinctive words of the venue's name. A street address (starts with a number) has none.
 * A postal tail after the comma is left off, so "840 Finley Farms Ln" does not match every Finley room.
 */
function venueNameWords(event: EventData): Set<string> {
  const raw = placeName(event.venue).trim();
  if (!raw || /^\d/.test(raw)) return new Set();
  const name = cleanedVenueName((raw.split(",")[0] ?? raw));
  return distinctiveWords(name, VENUE_STOP);
}

/** "229" from "229 W. Commercial Street": the street number on the venue or the address, or blank. */
function streetNumber(event: EventData): string {
  for (const value of [placeName(event.venue), placeName(event.address)]) {
    const match = /^\s*(\d{1,6})\s+[A-Za-z]/.exec(value);
    if (match?.[1]) return match[1];
  }
  return "";
}

function hasClock(event: EventData): boolean {
  return eventHasClockTime(event) && event.time_tbd !== true;
}

/** "19:30" in the event's zone, or blank when there is no clock time. */
function clockMinute(event: EventData): string {
  if (!hasClock(event)) return "";
  const time = Date.parse(event.start);
  if (Number.isNaN(time)) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: event.timezone || "America/Chicago",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(time));
  const hour = parts.find((part) => part.type === "hour")?.value ?? "";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "";
  return hour && minute ? `${hour}:${minute}` : "";
}

function sameMinute(a: EventData, b: EventData): boolean {
  const minute = clockMinute(a);
  return minute !== "" && minute === clockMinute(b) && eventChicagoDate(a) === eventChicagoDate(b);
}

/**
 * A clock time the visitor can use on this list's day. A run that opened on an earlier day
 * ("Ron Funches", Dec 17-19, shown on Dec 19) has no show time for this day.
 */
function timedOn(event: EventData, onDate?: string): boolean {
  if (!hasClock(event)) return false;
  return !onDate || eventChicagoDate(event) === onDate;
}

/** Same venue string, or one venue name inside the other ("The Landers Theatre", "Landers Theatre"). */
function sameVenue(a: EventData, b: EventData): boolean {
  const venueA = venueKey(a);
  if (venueA && venueA === venueKey(b)) return true;
  return oneContainsTheOther(venueNameWords(a), venueNameWords(b));
}

/** Clock time, then a hook, then the longer description. A tie keeps the row already chosen. */
function preferListing(candidate: EventData, current: EventData, onDate?: string): boolean {
  const clock = (event: EventData) => (timedOn(event, onDate) ? 1 : 0);
  const hook = (event: EventData) => (event.hook?.trim() ? 1 : 0);
  const description = (event: EventData) => event.description?.trim().length ?? 0;
  if (clock(candidate) !== clock(current)) return clock(candidate) > clock(current);
  if (hook(candidate) !== hook(current)) return hook(candidate) > hook(current);
  if (description(candidate) !== description(current)) return description(candidate) > description(current);
  return false;
}

/**
 * With `onDate`, every row is already on that day (a day page, or one day of the weekend list),
 * so a run that opened earlier still matches that day's own listing of the same show.
 */
function sameListing(a: EventData, b: EventData, onDate?: string): boolean {
  if (eventCitySlug(a) !== eventCitySlug(b)) return false;
  if (!onDate) {
    const dayA = eventChicagoDate(a);
    if (!dayA || dayA !== eventChicagoDate(b)) return false;
  }
  if (normalizedTitle(a.title) === normalizedTitle(b.title)) return true;
  const venueA = venueKey(a);
  const venueB = venueKey(b);
  if (sameMinute(a, b) && venueA && venueA === venueB) return true;
  if (sameMinute(a, b) && oneContainsTheOther(venueNameWords(a), venueNameWords(b))) return true;
  // Same minute at the same street number, one title inside the other: "Family Night Out" at Carmen's
  // Market Cafe and "Family Night Out - Christmas Cookies & Cocoa" at "229 Commercial Street".
  const street = streetNumber(a);
  if (
    sameMinute(a, b) &&
    street &&
    street === streetNumber(b) &&
    oneContainsTheOther(distinctiveWords(a.title, TITLE_STOP), distinctiveWords(b.title, TITLE_STOP))
  ) {
    return true;
  }
  const oneUntimed = !timedOn(a, onDate) || !timedOn(b, onDate);
  // "The Nutcracker 2026" (run, Landers Theatre) and "The Nutcracker Single Tickets!" at "411 N Sherman Pkwy":
  // a bare street address can't be compared by name, so the show words decide.
  const atAddress = (event: EventData) => /^\d/.test(placeName(event.venue).trim());
  if (
    oneUntimed &&
    (atAddress(a) || atAddress(b)) &&
    oneContainsTheOther(distinctiveWords(a.title, TITLE_STOP), distinctiveWords(b.title, TITLE_STOP))
  ) {
    return true;
  }
  if (oneUntimed && sameVenue(a, b) && sharesWord(distinctiveWords(a.title, TITLE_STOP), distinctiveWords(b.title, TITLE_STOP))) {
    return true;
  }
  return false;
}

/**
 * One row per real event. The same cleaned title on the same day, the same start minute at the same
 * venue (or two venue names that share a distinctive word, such as "hammons"), or the same venue on
 * the same day when one row has no clock time and the titles share a distinctive word. Keeps the row
 * with a clock time, then the one with a hook, then the one with the longer description.
 */
export function dedupeListings(events: EventData[], onDate?: string): EventData[] {
  const out: EventData[] = [];
  for (const event of events) {
    const index = out.findIndex((kept) => sameListing(kept, event, onDate));
    if (index === -1) {
      out.push(event);
      continue;
    }
    const current = out[index];
    if (current && preferListing(event, current, onDate)) out[index] = event;
  }
  return out;
}
