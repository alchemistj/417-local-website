import { driveBetween } from "../data/weekendCities";
import { eventAction } from "./eventAction";
import { eventCitySlug } from "./eventPaths";
import type { EventData } from "./eventSchema";
import { placeName } from "./events";

/** A venue longer than this becomes the short "Tickets" label. */
const VENUE_LABEL_MAX = 22;

const MONEY = /(?:\$\s*|usd\s*)(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)/gi;

function formatMoney(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  if (Number.isInteger(rounded)) return `$${rounded}`;
  return `$${rounded.toFixed(2)}`;
}

function moneyAmounts(text: string): number[] {
  return [...text.matchAll(MONEY)]
    .map((match) => Number((match[1] ?? "").replace(/,/g, "")))
    .filter((amount) => Number.isFinite(amount) && amount > 0);
}

/** Free in so many words, never "free parking" or "a free pool pass". */
const WRITTEN_FREE = /\b(?:free (?:admission|entry|to attend|to the public|and open to (?:the|all)|event|concert|show|for (?:all|everyone|kids)|of charge)|admission is free|(?:it's|it is|entry is|event is|show is) free|no cost|no charge)\b|^free\b/i;

/**
 * The robot's own words often hold the price the source field lacks ("Entry is $30",
 * "a $5 cover", "free admission"). Read the hook, then the description.
 */
function writtenPrice(event: EventData): string {
  for (const text of [event.hook, event.description]) {
    const words = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
    if (!words) continue;
    const amounts = moneyAmounts(words);
    if (amounts.length > 0) {
      const low = Math.min(...amounts);
      const high = Math.max(...amounts);
      return low === high ? formatMoney(low) : `${formatMoney(low)}-${formatMoney(high)}`;
    }
    if (WRITTEN_FREE.test(words)) return "Free";
  }
  return "";
}

/**
 * Scan-line price. "Free" when the event is free or the price says so.
 * A listed price is shortened to "$25" or "$15-$45". With no price field, the hook or
 * description's own price is used. Otherwise blank: "Price not listed" on 142 of 158 cards
 * (Human QA, Dec 12) read as noise, and the card already sends you to the event.
 */
export function listScanPrice(event: EventData): string {
  const raw = event.price;
  // A listed dollar price beats a free flag: the robot has marked paid events free
  // ("$20/Family Center Member | $30/Non-member" with is_free true, Dec 11 sample).
  const flaggedFree = event.is_free === true || event.free === true;
  if (flaggedFree && !(typeof raw === "string" && moneyAmounts(raw).length > 0 && !/^\s*free\b/i.test(raw))) return "Free";
  if (typeof raw === "number") return raw > 0 ? formatMoney(raw) : "Free";
  if (typeof raw !== "string") return writtenPrice(event);
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return writtenPrice(event);
  const amounts = moneyAmounts(text);
  const saysFree = /\bfree\b/i.test(text) || /\bcomplimentary\b/i.test(text) || /\bno (?:additional )?charge\b/i.test(text);
  if (/^\s*free\b/i.test(text) || (saysFree && amounts.length === 0)) return "Free";
  if (amounts.length === 0) return writtenPrice(event);
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return low === high ? formatMoney(low) : `${formatMoney(low)}-${formatMoney(high)}`;
}

/** List time, or "Time not listed" when the row has no clock time. "All day" stays. */
export function listScanTime(listedTime: string): string {
  const time = listedTime.trim();
  if (!time || time === "Time TBA") return "Time not listed";
  return time;
}

/** "about 55 min" only when the event is outside the page's city. Same city, or no page city, is blank. */
export function listScanDrive(pageCity: string | undefined, event: EventData): string {
  if (!pageCity) return "";
  return driveBetween(pageCity, eventCitySlug(event));
}

/** One bold scan line: price, time, and a drive when there is one. */
export function listScanLine(price: string, time: string, drive = ""): string {
  return [price, time, drive].filter(Boolean).join(" · ");
}

export interface ListCardAction {
  label: string;
  href: string;
}

/**
 * The off-site button. Tickets with a short venue read "Tickets at {venue}".
 * A venue over 22 characters is just "Tickets". Every other action with a URL is "Official page".
 * No URL means no button.
 */
export function listCardAction(event: EventData): ListCardAction | null {
  const action = eventAction(event);
  const href = action.href.trim();
  if (!href) return null;
  const venue = placeName(event.venue).replace(/\s+/g, " ").trim();
  if (action.label === "Get tickets" && venue) {
    return { label: venue.length > VENUE_LABEL_MAX ? "Tickets" : `Tickets at ${venue}`, href };
  }
  return { label: offsiteLabel(href), href };
}

/** Listing sites and map searches are not the organizer's page (Human QA, Dec 12). */
const LISTING_HOSTS = /(?:^|\.)(?:allevents\.in|happeningnext\.com|eventbrite\.com|facebook\.com|meetup\.com|patch\.com|evvnt\.com|stayhappening\.com)$/i;

function offsiteLabel(href: string): string {
  let host = "";
  let path = "";
  try {
    const url = new URL(href);
    host = url.hostname.replace(/^www\./, "");
    path = url.pathname;
  } catch {
    return "Event details";
  }
  if (/(?:^|\.)google\.[a-z.]+$/.test(host) && /\/maps/.test(path)) return "Map";
  if (/^maps\.(?:google|apple)\./.test(host) || host === "goo.gl") return "Map";
  if (host.endsWith("facebook.com")) return "Facebook event";
  if (LISTING_HOSTS.test(host)) return "Event listing";
  return "Official page";
}
