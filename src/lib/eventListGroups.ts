import type { EventData } from "./eventSchema";
import { eventChicagoDate, eventHasClockTime, isLongSpanListing, sortByStart } from "./events";

export interface ListBand {
  id: string;
  /** Null when the rows need no subheading. */
  heading: string | null;
  events: EventData[];
}

/** Chicago hour 0–23, or null when the row has no real clock time. */
export function eventChicagoHour(event: EventData): number | null {
  if (!eventHasClockTime(event) || event.time_tbd === true) return null;
  const time = Date.parse(event.start);
  if (Number.isNaN(time)) return null;
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone: event.timezone || "America/Chicago",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(time)).find((part) => part.type === "hour")?.value;
  const value = Number(hour);
  return Number.isFinite(value) ? value : null;
}

/**
 * A row with a clock time the visitor can use for this day.
 * A long span shown on a later day has no show time. On a day page, every long span sits in the bottom group.
 */
function rowHasClock(event: EventData, mode: "day" | "timed", onDate?: string): boolean {
  const start = eventChicagoDate(event);
  // A later day of a run has no show time, so it sits with the other untimed rows.
  if (onDate && start && onDate !== start) return false;
  // On a day page, a run longer than 3 days stays in the bottom group even on its opening day.
  if (mode === "day" && isLongSpanListing(event)) return false;
  return eventChicagoHour(event) !== null;
}

function byTime(events: EventData[]): EventData[] {
  return sortByStart(events);
}

/**
 * Day pages: Morning (before noon), Afternoon (noon until 5 PM), Evening (5 PM on), then "Time not listed".
 * Weekend day groups: timed rows first, then "Time not listed". Empty bands are left out.
 */
export function bandedEvents(events: EventData[], mode: "day" | "timed", onDate?: string): ListBand[] {
  const timed: EventData[] = [];
  const morning: EventData[] = [];
  const afternoon: EventData[] = [];
  const evening: EventData[] = [];
  const unlisted: EventData[] = [];
  for (const event of events) {
    if (!rowHasClock(event, mode, onDate)) {
      unlisted.push(event);
      continue;
    }
    if (mode === "timed") {
      timed.push(event);
      continue;
    }
    const hour = eventChicagoHour(event) ?? 0;
    if (hour < 12) morning.push(event);
    else if (hour < 17) afternoon.push(event);
    else evening.push(event);
  }
  const bands: ListBand[] = mode === "timed"
    ? [{ id: "timed", heading: null, events: byTime(timed) }]
    : [
        { id: "morning", heading: "Morning", events: byTime(morning) },
        { id: "afternoon", heading: "Afternoon", events: byTime(afternoon) },
        { id: "evening", heading: "Evening", events: byTime(evening) },
      ];
  bands.push({ id: "unlisted", heading: "Time not listed", events: byTime(unlisted) });
  return bands.filter((band) => band.events.length > 0);
}

export function hasEveningBand(events: EventData[], onDate?: string): boolean {
  return bandedEvents(events, "day", onDate).some((band) => band.id === "evening");
}
