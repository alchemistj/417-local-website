import { driveBetween } from "../data/weekendCities";
import { eventAction } from "./eventAction";
import { eventCityName, eventCitySlug } from "./eventPaths";
import type { EventData } from "./eventSchema";
import { placeName } from "./events";

/** A venue longer than this becomes the short "Tickets" label. */
const VENUE_LABEL_MAX = 22;

const MONEY = /(?:\$\s*|usd\s*)(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)/gi;

/** Clear "this event is free" wording. A free extra (parking, photos, a pool pass) is not enough. */
const FREE_PHRASE =
  /\b(?:free admission|admission is free|free entry|free to attend|free event|free and open to the public|no cost)\b/i;

const TICKET_HOSTS = [
  "ticketmaster",
  "etix.com",
  "axs.com",
  "ticketleap.com",
  "showclix.com",
  "simpletix.com",
  "universe.com",
  "vbotickets.com",
  "ludus.com",
  "completeticketing",
  "tix.com",
  "gillioztheatre.com",
  "hammonshall.com",
  "landerstheatre",
  "springfieldlittletheatre",
  "springfieldsymphony",
  "greatsouthernbankarena",
  "gsbarena",
  "tickets.missouristate",
];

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

function formatRange(amounts: number[]): string {
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return low === high ? formatMoney(low) : `${formatMoney(low)}-${formatMoney(high)}`;
}

/** A sentence that starts with "Free" as the price, not "Free parking" or "free photos". */
function sentenceStartsClearlyFree(text: string): boolean {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.some((sentence) => /^free\s*(?:[,.!?;:]|$)/i.test(sentence.trim()));
}

function textSaysFree(text: string): boolean {
  if (sentenceStartsClearlyFree(text)) return true;
  if (FREE_PHRASE.test(text)) return true;
  if (/\bcomplimentary\b/i.test(text) || /\bno (?:additional )?charge\b/i.test(text)) return true;
  return false;
}

/** A sentence has to say the amount is what it costs to go ("Tickets are $15", "$5 cover", "$10 per session"). */
const PRICE_WORDS =
  /\b(?:tickets?|admission|costs?|cover|covers|entry|fees?|prices?|priced|per|each|registration|register|donation|door)\b|\$\s*\d[\d,.]*\s*(?:\/\s*[a-z]|a\s+(?:person|head|seat|car|family|child|adult|kid)\b)/i;

/** Money in a clause about something else is not the price: a voucher, a deposit, parking, a $9.97 million renovation. */
const NOT_THE_PRICE =
  /\b(?:voucher|deposit|extra|additional|add-?ons?|parking|rent|rental|million|billion|raised?|raising|prizes?|worth|off|discount|value|gift cards?|credit|upgrades?|renovation|grant|budget|goal)\b/i;

/** Whole sentences only. A hook cut mid-phrase ("after a $9.97") loses its unfinished tail. */
function wholeSentences(text: string): string {
  if (!text || /[.!?)"”’]$/.test(text)) return text;
  let end = -1;
  for (const match of text.matchAll(/[.!?](?=\s)/g)) end = match.index ?? end;
  return end >= 0 ? text.slice(0, end + 1) : "";
}

/** Dollar amounts the prose gives as the cost of going. */
function proseAmounts(text: string): number[] {
  const amounts: number[] = [];
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (!PRICE_WORDS.test(sentence)) continue;
    for (const clause of sentence.split(/[,;]\s+/)) {
      if (NOT_THE_PRICE.test(clause)) continue;
      amounts.push(...moneyAmounts(clause));
    }
  }
  return amounts;
}

/** Dollar range, "Free", or null when this blob does not state a price. */
function priceFromProse(text: string): string | null {
  const flat = wholeSentences(text.replace(/\s+/g, " ").trim());
  if (!flat) return null;
  if (sentenceStartsClearlyFree(flat)) return "Free";
  const amounts = proseAmounts(flat);
  if (amounts.length > 0) return formatRange(amounts);
  if (FREE_PHRASE.test(flat)) return "Free";
  return null;
}

/**
 * Scan-line price. A listed dollar price is "$25" or "$15-$45". "Free" when the event is free
 * or the price says so. When the price field has neither, the hook is read, then the description.
 * Still unknown is blank. The scan line leaves the price out.
 */
export function listScanPrice(event: EventData): string {
  const raw = event.price;
  const rawText = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  const fieldAmounts = rawText ? moneyAmounts(rawText) : [];
  const fieldStartsFree = rawText !== "" && /^\s*free\b/i.test(rawText);
  // A listed dollar price beats a free flag: the robot has marked paid events free
  // ("$20/Family Center Member | $30/Non-member" with is_free true, Dec 11 sample).
  const flaggedFree = event.is_free === true || event.free === true;
  if (flaggedFree && !(fieldAmounts.length > 0 && !fieldStartsFree)) return "Free";
  if (typeof raw === "number") return raw > 0 ? formatMoney(raw) : "Free";
  if (rawText) {
    if (fieldStartsFree && (sentenceStartsClearlyFree(rawText) || FREE_PHRASE.test(rawText))) return "Free";
    if (textSaysFree(rawText) && fieldAmounts.length === 0 && (sentenceStartsClearlyFree(rawText) || FREE_PHRASE.test(rawText) || /\bcomplimentary\b/i.test(rawText) || /\bno (?:additional )?charge\b/i.test(rawText))) {
      return "Free";
    }
    if (fieldAmounts.length > 0) return formatRange(fieldAmounts);
  }
  const fromHook = priceFromProse(event.hook ?? "");
  if (fromHook) return fromHook;
  return priceFromProse(event.description ?? "") ?? "";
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

/**
 * "In Springfield · about 50 min" when the row is from another city.
 * Blank for the page's own city, so a local row does not lead with its city.
 */
export function listScanCityLead(pageCity: string | undefined, event: EventData): string {
  if (!pageCity) return "";
  const slug = eventCitySlug(event);
  if (!slug || slug === pageCity) return "";
  const drive = driveBetween(pageCity, slug);
  const name = `In ${eventCityName(event)}`;
  return drive ? `${name} · ${drive}` : name;
}

/** One bold scan line. A cross-city lead comes first. An unknown price is left out. */
export function listScanLine(price: string, time: string, drive = "", lead = ""): string {
  if (lead) return [lead, price, time].filter(Boolean).join(" · ");
  return [price, time, drive].filter(Boolean).join(" · ");
}

export interface ListCardAction {
  label: string;
  href: string;
}

function parsedUrl(href: string): URL | null {
  try {
    return new URL(href);
  } catch {
    return null;
  }
}

function hostOf(url: URL): string {
  return url.hostname.replace(/^www\./, "").toLowerCase();
}

function isMapLink(url: URL): boolean {
  const host = hostOf(url);
  if (host === "maps.app.goo.gl") return true;
  if (host === "goo.gl" && url.pathname.toLowerCase().startsWith("/maps")) return true;
  if (host === "maps.google.com") return true;
  if (host === "google.com" || host.endsWith(".google.com")) return url.pathname.toLowerCase().startsWith("/maps");
  return false;
}

function isTicketLink(url: URL, actionIsTickets: boolean): boolean {
  const host = hostOf(url);
  const href = url.href.toLowerCase();
  if (host.includes("eventbrite.")) return actionIsTickets || href.includes("ticket");
  return TICKET_HOSTS.some((token) => host.includes(token) || href.includes(token));
}

function isListingLink(url: URL, actionIsTickets: boolean): boolean {
  const host = hostOf(url);
  const path = url.pathname.toLowerCase();
  if (host === "allevents.in" || host.endsWith(".allevents.in")) return true;
  if (host === "happeningnext.com" || host.endsWith(".happeningnext.com")) return true;
  if ((host === "facebook.com" || host === "m.facebook.com" || host.endsWith(".facebook.com")) && path.includes("/events")) {
    return true;
  }
  if (host.includes("eventbrite.")) return !isTicketLink(url, actionIsTickets);
  return false;
}

function ticketLabel(venue: string): string {
  if (!venue || venue.length > VENUE_LABEL_MAX) return "Tickets";
  return `Tickets at ${venue}`;
}

/**
 * The off-site button, named for where the link goes.
 * Maps links get no button. Ticket sellers say "Tickets at {venue}" (or "Tickets" when the venue name is long).
 * Listing sites say "Event listing". Every other link is "Official page". No URL means no button.
 */
export function listCardAction(event: EventData): ListCardAction | null {
  const action = eventAction(event);
  const href = action.href.trim();
  if (!href) return null;
  const url = parsedUrl(href);
  if (url && isMapLink(url)) return null;
  const venue = placeName(event.venue).replace(/\s+/g, " ").trim();
  const actionIsTickets = action.label === "Get tickets";
  if (url && isTicketLink(url, actionIsTickets)) return { label: ticketLabel(venue), href };
  if (url && isListingLink(url, actionIsTickets)) return { label: "Event listing", href };
  return { label: "Official page", href };
}
