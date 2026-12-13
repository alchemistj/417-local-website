import {
  BUSINESS_EVENT_CATEGORIES,
  GENERAL_EVENT_CATEGORY_LABELS,
  isEventSuits,
  isGeneralEventCategory,
  type EventData,
} from "./eventSchema";
import { eventAction } from "./eventAction";
import { listScanPrice } from "./eventListCard";
import { formatChicagoOffset, isAllDayEvent } from "./eventCalendar";
import { eventCardImagePath, eventCityName, eventCitySlug, eventPath } from "./eventPaths";
import { absoluteUrl } from "./site";
import {
  DEFAULT_TIMEZONE,
  eventChicagoDate,
  isDateOnly,
  isUpcoming,
  multiDayRangeLabel,
  placeName,
  primaryCategory,
  sortByStart,
} from "./events";

const BRAND = " | 417 Local";

function chicagoParts(event: EventData): { date: Date; timeZone: string } {
  const timeZone = isDateOnly(event.start) ? "UTC" : event.timezone || DEFAULT_TIMEZONE;
  const value = isDateOnly(event.start) ? `${event.start}T00:00:00Z` : event.start;
  return { date: new Date(value), timeZone };
}

/** "Dec 19, 2026" in America/Chicago (date-only values stay on that calendar day). */
export function formatShortDate(event: EventData): string {
  const { date, timeZone } = chicagoParts(event);
  if (Number.isNaN(date.getTime())) return eventChicagoDate(event);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(date);
}

/** "Sat, Dec 19, 2026 · 7:30 PM", or the date plus "Time not listed" when `time_tbd`. */
export function formatEventWhen(event: EventData): string {
  const { date, timeZone } = chicagoParts(event);
  if (Number.isNaN(date.getTime())) return event.start;
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(date);
  if (isAllDayEvent(event)) return `${day} · Time not listed`;
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(date);
  return `${day} · ${time}`;
}

function normalizeSpace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A period, question mark, or exclamation that ends a sentence, not "St." or "Q.". */
function lastSentenceEnd(text: string, max: number): number {
  let end = -1;
  const limit = Math.min(text.length, max);
  for (let i = 0; i < limit; i++) {
    const ch = text[i];
    if (ch !== "." && ch !== "!" && ch !== "?") continue;
    if (ch === "." && (text[i - 1] === "." || text[i + 1] === ".")) continue;
    const before = text.slice(0, i);
    if (ch === "." && /(?:^|\s)[A-Za-z]$/.test(before)) continue;
    if (ch === "." && /\b[A-Za-z]\.[A-Za-z]$/.test(before)) continue;
    if (ch === "." && /\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|etc)$/i.test(before)) continue;
    const rest = text.slice(i + 1);
    if (rest.length > 0 && !/^\s+[A-Z"“]/.test(rest)) continue;
    end = i + 1;
  }
  return end;
}

/**
 * Keep a meta description on a whole sentence, or a whole word when the first sentence
 * itself is longer than `max`. Never end on a cut-off ellipsis.
 */
function clampMeta(text: string, max = 155): string {
  const clean = normalizeSpace(text);
  if (clean.length <= max) return clean;
  const sentence = lastSentenceEnd(clean, max);
  if (sentence > 0) return clean.slice(0, sentence).trim();
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  const words = (space > 0 ? cut.slice(0, space) : cut.slice(0, max)).replace(/[\s,;:–—-]+$/, "");
  return words;
}

/** "SPRINGFIELD SYMPHONY: A Holiday Christmas" -> "Springfield Symphony: A Holiday Christmas". Short all-caps words (MSU, SBC) stay. */
const KEEP_CAPS = new Set(["MSU", "SBC", "YMCA", "OTC", "USA", "NBA", "NFL", "BBQ", "DJ", "MO", "ICON", "JQH", "OC", "SGF"]);

export function tameShoutyTitle(title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  const shouty = clean.match(/\b[A-Z][A-Z'’]{2,}\b/g)?.filter((word) => !KEEP_CAPS.has(word)) ?? [];
  // One capitalized acronym is normal; two or more all-caps words means the source is shouting.
  if (shouty.length < 2 && !shouty.some((word) => word.length >= 5)) return clean;
  return clean.replace(/\b[A-Z][A-Z'’]{2,}\b/g, (word) =>
    KEEP_CAPS.has(word) ? word : word.charAt(0) + word.slice(1).toLowerCase(),
  );
}

const WHO_LABELS: Record<string, string> = {
  whole_family: "Whole family",
  young_kids: "Young kids",
  teens_up: "Teens and up",
  adults: "Adults",
  "21_plus": "21+",
};

/** Plain name: `display_title` when the export has one, otherwise the tamed scraped title. */
export function eventDisplayTitle(event: EventData): string {
  const given = event.display_title?.replace(/\s+/g, " ").trim();
  if (given) return given;
  return tameShoutyTitle(cleanScrapedTitle(event.title));
}

const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec";
const SCRAPE_TAILS = [
  // "- Springfield - Tickets", "| Springfield", ": Free Springfield Event", "- Springfield Missouri"
  /\s*[-–—|:]\s*(?:free\s+)?(?:springfield|sgf)(?:,?\s*(?:mo|missouri))?(?:\s+event)?\s*$/iu,
  /\s*[-–—|:]\s*tickets?\s*$/iu,
  /\s*[-–—|:]\s*free\s+(?:springfield\s+)?event\s*$/iu,
  // Sponsor or season tail after a dash: "– Great Southern Bank Broadway Season", "- Presented by Mercy".
  /\s+[-–—|]\s+(?:[^-–—|]*\b(?:season|series)|presented\s+by\b[^-–—|]*)\s*$/iu,
  // A trailing year: "It's A Wonderful Life 2026". The page already shows the date.
  // Keeps "Class of 2026" and "Best of 2026" whole.
  /(?<!\b(?:of|in|since|for))\s+20\d{2}\s*$/iu,
];
// "Sat. December 12th" or "December 12th" glued into a scraped name. The page shows the date.
const SCRAPE_DATE = new RegExp(
  `\\s*\\b(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\\.?,?\\s+)?(?:${MONTHS})[a-z]*\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
  "iu",
);

/**
 * Fallback until the engine's display_title arrives: strip the listing-site noise from a scraped
 * title (city tails, "Tickets", glued-in dates). Leaves the name alone when stripping would empty it.
 */
export function cleanScrapedTitle(title: string): string {
  let out = title.replace(/\s+/g, " ").trim();
  for (let i = 0; i < 4; i += 1) {
    const before = out;
    for (const tail of SCRAPE_TAILS) out = out.replace(tail, "");
    out = out.replace(SCRAPE_DATE, "").replace(/[\s:–—,|-]+$/u, "").trim();
    if (out === before) break;
  }
  return out.length >= 3 ? out : title.trim();
}

/** The hook line, or blank when the export has not written one yet. */
const HOOK_ABBREVIATION = /^(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|mr|mrs|ms|dr|st|ave|mt|no|vs|approx|mos?|yrs?|hrs?|min|[a-z])$/i;

/**
 * The robot's one-line hook. A hook the 150-character cap cut mid-phrase
 * ("...register by") ends on its last whole sentence, or is hidden.
 */
export function eventHookText(event: EventData): string {
  const hook = event.hook?.replace(/\s+/g, " ").trim() ?? "";
  if (!hook || /[.!?)"”’]$/.test(hook)) return hook;
  let end = -1;
  for (const match of hook.matchAll(/([A-Za-z0-9)'"’]+)([.!?])\s+(?=[A-Z$0-9"“])/g)) {
    const word = match[1] ?? "";
    if (match[2] === "." && HOOK_ABBREVIATION.test(word)) continue;
    end = (match.index ?? 0) + word.length;
  }
  return end >= 40 ? hook.slice(0, end + 1) : "";
}

/** "Who: Whole family", or blank when `suits` is missing. */
export function eventWhoChip(event: EventData): string {
  if (!event.suits || !isEventSuits(event.suits)) return "";
  const label = WHO_LABELS[event.suits];
  return label ? `Who: ${label}` : "";
}

/** "Dec 19" from a Chicago calendar day. */
function formatMonthDay(ymdDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymdDate);
  if (!match) return ymdDate;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(date);
  return `${month} ${date.getUTCDate()}`;
}

const TRAILING_FILLER = /(?:\s+(?:a|an|the|with|and|of|for|to|at|in|on|by|&)|\s*[:–—,|-])+$/iu;

/**
 * Shorten a name to `max`. A name with a dash subtitle ("Disney's The Lion King – Great …") keeps the
 * part before the dash when it fits. Otherwise cut at a word and drop a dangling "with a",
 * "the", "&" or dash, so the title never ends mid-phrase.
 */
function shortenAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max < 1) return "";
  const head = text.split(/\s+[–—|-]\s+/u)[0]?.trim() ?? "";
  const headIsCity = /^(?:springfield|sgf)(?:,?\s*(?:mo|missouri))?$/iu.test(head);
  if (head.length >= 8 && head.length <= max && !headIsCity) return head;
  const slice = text.slice(0, max);
  const space = slice.lastIndexOf(" ");
  const cut = (space > 0 ? slice.slice(0, space) : slice).replace(TRAILING_FILLER, "").trim();
  return cut || slice.trim();
}

/**
 * `{display_title} in {City} · {Mon D}`, at most 60 characters.
 * ` | 417 Local` is added only when the full line still fits.
 * A long name is shortened at a word boundary. The city and the date stay.
 * A multi-day run uses the range (`Dec 2–12`), never only the opening day.
 */
export function eventPageTitle(event: EventData): string {
  const name = eventDisplayTitle(event);
  const when = multiDayRangeLabel(event) ?? formatMonthDay(eventChicagoDate(event));
  const place = ` in ${eventCityName(event)} · ${when}`;
  if (name.length + place.length + BRAND.length <= 60) return `${name}${place}${BRAND}`;
  if (name.length + place.length <= 60) return `${name}${place}`;
  return `${shortenAtWord(name, 60 - place.length)}${place}`;
}

/** Meta description: the hook, or the write-up clamped to 155 characters. */
export function eventMetaDescription(event: EventData): string {
  const hook = eventHookText(event);
  if (hook) return clampMeta(hook);
  const writeup = eventDescriptionBody(event);
  if (writeup) return clampMeta(writeup);
  return clampMeta(
    `${event.title} in ${eventCityName(event)}, MO on ${formatShortDate(event)}. Confirm details with the organizer.`,
  );
}

function hasStateToken(text: string, state: string): boolean {
  if (/\bmissouri\b/i.test(text)) return true;
  if (!state) return false;
  return new RegExp(`\\b${escapeRegExp(state)}\\b`, "i").test(text);
}

/** A comma-separated piece that is the city itself, not a venue whose name starts with the city. */
function isCityPart(part: string, city: string): boolean {
  const value = part.trim().toLowerCase();
  const name = city.trim().toLowerCase();
  if (!name || !value.startsWith(name)) return false;
  const rest = value.slice(name.length).trim();
  if (!rest) return true;
  return /^(?:mo|missouri)?\s*\d{5}(?:-\d{4})?$/.test(rest) || /^(?:mo|missouri)$/.test(rest);
}

function isStatePart(part: string, state: string): boolean {
  const value = part.trim().toLowerCase();
  if (value === "us" || value === "usa" || value === "united states") return false;
  if (value === "missouri" || value.startsWith("missouri ")) return true;
  const token = state.trim().toLowerCase();
  return Boolean(token) && (value === token || value.startsWith(`${token} `));
}

/**
 * Drop a trailing ", City, ST" when that city was already named earlier in the line,
 * so the page does not read "Springfield, MO, Springfield, MO".
 */
function dropRepeatedTrailingLocality(line: string, city: string, state: string): string {
  const parts = line.split(",").map((part) => part.trim()).filter(Boolean);
  if (!city.trim() || parts.length < 2) return line;
  let end = parts.length;
  const cityCount = () => parts.slice(0, end).filter((part) => isCityPart(part, city)).length;
  while (cityCount() >= 2 && end > 1) {
    if (isStatePart(parts[end - 1] ?? "", state)) end -= 1;
    if (end > 0 && isCityPart(parts[end - 1] ?? "", city)) {
      end -= 1;
      continue;
    }
    break;
  }
  return parts.slice(0, end).join(", ");
}

/**
 * Venue plus street address, with the city and state added only when the address
 * does not already include them. The venue is left off when the address already starts with it.
 */
export function eventPlaceLine(venue: string, address: string, city: string, state: string): string {
  const place = normalizeSpace(venue);
  const street = normalizeSpace(address).replace(/\s+,/g, ",").replace(/,\s*/g, ", ");
  const cityName = city.trim();
  const stateName = state.trim();
  let line = street;
  const hasCity = Boolean(cityName) && line.toLowerCase().includes(cityName.toLowerCase());
  const hasState = hasStateToken(line, stateName);
  if (!hasCity && !hasState && (cityName || stateName)) {
    const locality = [cityName, stateName].filter(Boolean).join(", ");
    line = line ? `${line}, ${locality}` : locality;
  } else if (hasCity && !hasState && stateName) {
    line = line ? `${line}, ${stateName}` : stateName;
  } else if (!hasCity && hasState && cityName) {
    line = line ? `${line}, ${cityName}` : cityName;
  }
  if (place && !line.toLowerCase().includes(place.toLowerCase())) {
    line = line ? `${place}, ${line}` : place;
  }
  return collapseAdjacentCity(dropRepeatedTrailingLocality(line, cityName, stateName), cityName);
}

/** "Springfield, Springfield" is the city once. A venue that merely starts with the city stays. */
function collapseAdjacentCity(line: string, city: string): string {
  if (!city.trim()) return line;
  const parts = line.split(",").map((part) => part.trim()).filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    const previous = out[out.length - 1];
    if (previous && isCityPart(previous, city) && isCityPart(part, city)) continue;
    out.push(part);
  }
  return out.join(", ");
}

const COUNTRY_PART = /^(?:united states|usa|u\.s\.a\.|u\.s\.)$/i;
const STATE_ZIP_PART = /^(?:mo|missouri)(?:\s+\d{5}(?:-\d{4})?)?$|^\d{5}(?:-\d{4})?$/i;

/** Comma pieces with the country, state, and ZIP dropped. */
function placeParts(raw: string): string[] {
  return raw
    .replace(/\b(?:united states|u\.s\.a\.|u\.s\.)\b/gi, "")
    .replace(/\s+,/g, ",")
    .replace(/,\s*/g, ", ")
    .split(",")
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part.length > 0 && !COUNTRY_PART.test(part) && !STATE_ZIP_PART.test(part));
}

function isStreetPart(part: string): boolean {
  return /^\d/.test(part);
}

function tidyStreet(value: string): string {
  return value.replace(/\s+\./g, ".").replace(/\.+$/, "").trim();
}

/**
 * A venue name, or "street, city" when the export stored a postal address.
 * "United States" and a repeated "Missouri 64804" are left off.
 */
export function eventRowPlace(venue: string, address: string, city: string): string {
  const cityName = city.trim();
  const onlyCity = (value: string) => Boolean(cityName) && value.trim().toLowerCase() === cityName.toLowerCase();
  const venueParts = placeParts(venue);
  const lead = venueParts[0] ?? "";
  if (lead && !isStreetPart(lead) && !onlyCity(lead)) return lead;

  const parts = isStreetPart(lead) ? venueParts : placeParts(address);
  const street = tidyStreet(parts.find((part) => isStreetPart(part)) ?? "");
  const locality = parts.find((part) => cityName && !isStreetPart(part) && part.toLowerCase().includes(cityName.toLowerCase())) ?? "";
  const placeCity = locality ? cityName : "";
  if (!street) return "";
  if (placeCity && !street.toLowerCase().includes(placeCity.toLowerCase())) return `${street}, ${placeCity}`;
  return street;
}

/** Place text for a list row. A cross-city "in City" label stays; the page's own city is not repeated. */
export function listRowPlace(event: EventData): string {
  const cityName = eventCityName(event);
  let core = collapseAdjacentCity(eventRowPlace(placeName(event.venue), placeName(event.address), cityName), cityName);
  const label = typeof event.city === "string" ? event.city.trim() : "";
  const cross = /^in\s+/i.test(label);
  if (cross && cityName) core = core.replace(new RegExp(`,\\s*${escapeRegExp(cityName)}$`, "i"), "");
  const plainCity = Boolean(cityName) && label.toLowerCase() === cityName.toLowerCase();
  const extra = !label || plainCity ? "" : label;
  return [core, extra].filter(Boolean).join(" · ");
}

export function categoryLabel(slug: string): string {
  if (isGeneralEventCategory(slug)) return GENERAL_EVENT_CATEGORY_LABELS[slug];
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function isBusinessCategory(slug: string): boolean {
  return (BUSINESS_EVENT_CATEGORIES as readonly string[]).includes(slug);
}

function dayNumber(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000;
}

/** Other events in the same city whose Chicago date is within 3 days of this one. */
export function nearbyEvents(event: EventData, events: EventData[], now: Date, limit = 4): EventData[] {
  const origin = dayNumber(eventChicagoDate(event));
  const city = eventCitySlug(event);
  if (origin === null) return [];
  return sortByStart(
    events.filter((other) => {
      if (other.id === event.id || eventCitySlug(other) !== city || !isUpcoming(other, now)) return false;
      const day = dayNumber(eventChicagoDate(other));
      return day !== null && Math.abs(day - origin) <= 3;
    }),
  ).slice(0, limit);
}

/** Upcoming events in the same city and category, skipping any already chosen. */
export function moreInCategory(event: EventData, events: EventData[], now: Date, skip: EventData[] = [], limit = 4): EventData[] {
  const category = primaryCategory(event);
  if (!category) return [];
  const city = eventCitySlug(event);
  const skipped = new Set([event.id, ...skip.map((item) => item.id)]);
  return sortByStart(
    events.filter((other) => other.categories.includes(category) && eventCitySlug(other) === city && !skipped.has(other.id) && isUpcoming(other, now)),
  ).slice(0, limit);
}

/** Up to 4 upcoming events at the same venue, filled out with the same category. */
export function relatedUpcoming(event: EventData, events: EventData[], now: Date, limit = 4): EventData[] {
  const city = eventCitySlug(event);
  const venue = placeName(event.venue).trim().toLowerCase();
  const category = primaryCategory(event);
  const upcoming = events.filter((other) => other.id !== event.id && eventCitySlug(other) === city && isUpcoming(other, now));
  const sameVenue = venue ? upcoming.filter((other) => placeName(other.venue).trim().toLowerCase() === venue) : [];
  const sameCategory = category
    ? upcoming.filter((other) => other.categories.includes(category) && !sameVenue.includes(other))
    : [];
  return sortByStart([...sameVenue, ...sameCategory]).slice(0, limit);
}

export function sourceCredit(event: EventData): string {
  const organizer = event.organizer?.name?.trim();
  let from = organizer || "";
  if (!from) {
    const url = event.source_urls.find((item) => item.trim()) || event.registration_url || event.organizer?.website || "";
    if (url) {
      try {
        from = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        from = "";
      }
    }
  }
  if (!from) from = "the organizer";
  return `Details from ${from}. Confirm times and tickets with the organizer before you go.`;
}

/** A number when the export states one, including 0 for a free listing. Null when the price is unknown. */
export function knownPriceAmount(event: EventData): number | null {
  if (typeof event.price === "number" && Number.isFinite(event.price)) return event.price;
  if (typeof event.price === "string") {
    const text = event.price.trim();
    if (/^free$/i.test(text)) return 0;
    if (/^0+(?:\.0+)?$/.test(text)) return 0;
    const match = text.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
    if (match) return Number(match[1]);
  }
  if (event.is_free === true || event.free === true) return 0;
  return null;
}

function timedStart(event: EventData): Date | null {
  if (isAllDayEvent(event) || isDateOnly(event.start)) return null;
  const time = Date.parse(event.start);
  return Number.isNaN(time) ? null : new Date(time);
}

function jsonLdEnd(event: EventData, start: Date | null): string | undefined {
  if (isAllDayEvent(event)) {
    const day = eventChicagoDate(event);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!match) return undefined;
    const next = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
    return next.toISOString().slice(0, 10);
  }
  if (event.end && !isDateOnly(event.end)) {
    const time = Date.parse(event.end);
    if (!Number.isNaN(time)) return formatChicagoOffset(new Date(time));
  }
  if (!start) return undefined;
  return formatChicagoOffset(new Date(start.getTime() + 2 * 60 * 60 * 1000));
}

export function eventJsonLd(event: EventData): Record<string, unknown> {
  const path = eventPath(event);
  const pageUrl = absoluteUrl(path);
  const start = timedStart(event);
  const startDate = start ? formatChicagoOffset(start) : eventChicagoDate(event);
  const city = (typeof event.city === "string" && event.city.trim()) || eventCityName(event);
  const state = (typeof event.state === "string" && event.state.trim()) || "MO";
  const venue = placeName(event.venue);
  const address = placeName(event.address);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: eventDisplayTitle(event),
    startDate,
    endDate: jsonLdEnd(event, start),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: pageUrl,
    description: eventMetaDescription(event),
    location: {
      "@type": "Place",
      ...(venue ? { name: venue } : {}),
      address: {
        "@type": "PostalAddress",
        ...(address ? { streetAddress: address } : {}),
        addressLocality: city,
        addressRegion: state,
        addressCountry: "US",
      },
    },
  };
  data.image = absoluteUrl(eventCardImagePath(event));
  const organizer = event.organizer?.name?.trim();
  if (organizer) {
    data.organizer = {
      "@type": "Organization",
      name: organizer,
      ...(event.organizer?.website?.trim() ? { url: event.organizer.website.trim() } : {}),
    };
  }
  const price = knownPriceAmount(event);
  const offerUrl = eventAction(event).href;
  if (price !== null && offerUrl) {
    data.offers = {
      "@type": "Offer",
      price: String(price),
      priceCurrency: "USD",
      url: offerUrl,
      availability: "https://schema.org/InStock",
    };
  }
  if (!data.endDate) delete data.endDate;
  return data;
}

export function eventBreadcrumbLd(crumbs: { name: string; path: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** "Price: $15" or "Price: Free", using the same value as the list. Blank when the price is unknown. */
export function eventPriceText(event: EventData): string {
  const price = listScanPrice(event);
  return price ? `Price: ${price}` : "";
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TIME_UNKNOWN = /\b(?:tbd|tba|to be (?:determined|announced)|time (?:is )?(?:not|isn't) (?:listed|specified|given))\b/i;

/** Abbreviations that end in a period but do not end a sentence ("1499 N. Jefferson Ave.", "St. Louis"). */
const NOT_SENTENCE_END = /(?:\b[A-Z]|\b(?:St|Ave|Blvd|Dr|Rd|Ln|Hwy|Pkwy|Mt|Ft|Jr|Sr|Mr|Mrs|Ms|Dr|No|Inc|Co|vs|etc|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|a\.m|p\.m))\.$/;

function splitSentences(text: string): string[] {
  const parts = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/);
  const out: string[] = [];
  for (const part of parts) {
    if (out.length && NOT_SENTENCE_END.test(out[out.length - 1]!)) out[out.length - 1] += ` ${part}`;
    else out.push(part);
  }
  return out;
}

/** "2725 N Glenstone" from "2725 N Glenstone Ave, Springfield, MO": the house number and the first street words. */
function streetKey(address: string): string {
  const match = /^\s*(\d+)\s+((?:[NSEW]\.?\s+)?[A-Za-z0-9]+)/.exec(address);
  return match ? `${match[1]} ${match[2]!.replace(".", "")}`.toLowerCase() : "";
}

/**
 * The write-up without its logistics sentences. The robot ends most write-ups with "It takes place on
 * <date>, time TBD, at <address>", which the page already shows in the card and the place line, and which
 * goes stale once a time is found. A sentence is dropped when it names the event's date, says the time is
 * unknown, or repeats the street address. The first sentence always stays.
 */
export function eventDescriptionBody(event: EventData): string {
  const text = (event.description?.trim() ?? "")
    .replace(/\s*\((?:time\s+)?(?:tbd|tba|to be (?:determined|announced))\)/gi, "")
    .replace(/,?\s*(?:with|and)\s+(?:the\s+)?(?:start\s+)?time\s+(?:is\s+)?(?:still\s+)?(?:tbd|tba|to be (?:determined|announced))\s*,?/gi, ",")
    .replace(/,\s*([.!?])/g, "$1")
    .replace(/\s{2,}/g, " ");
  if (!text) return "";
  const [, m, d] = String(event.start ?? "").slice(0, 10).split("-").map(Number);
  const month = m ? MONTH_NAMES[m - 1] : "";
  const datePattern = month && d ? new RegExp(`\\b(?:${month}|${month.slice(0, 3)}\\.?)\\s+${d}\\b`, "i") : null;
  const street = streetKey(String(event.address ?? "")) || streetKey(String(event.venue ?? ""));
  const sentences = splitSentences(text);
  const kept = sentences.filter((sentence, index) => {
    if (index === 0) return true;
    if (TIME_UNKNOWN.test(sentence)) return false;
    // The writer's own caveat ("The facts provided don't include ticket prices") is not for readers.
    if (/\b(?:the\s+)?(?:facts|details|source)\s+(?:provided\s+)?(?:don't|do not|doesn't|does not)\b/i.test(sentence)) return false;
    if (datePattern?.test(sentence)) return false;
    const flat = sentence.toLowerCase().replace(/\./g, "");
    if (street && flat.includes(street)) return false;
    return true;
  });
  return kept.join(" ");
}

/** A venue that is only a street address (for example "2725 N Glenstone Springfield MO") adds nothing next to the address. */
export function venueIsJustAddress(venue: string, address: string): boolean {
  const key = streetKey(venue);
  return Boolean(key) && key === streetKey(address);
}
