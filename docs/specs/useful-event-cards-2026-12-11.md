# Spec: compact, useful event cards on every 417 Local list (Dec 11, 2026, 4:45 PM CT)

Josh, Dec 11 4:37 PM CT: the /friday-night/ page was the first thing that was genuinely useful ("send this to the
family"). Every event list should reach that level by Sunday morning Dec 13. Build: Cursor. Review: Claude, then a
Sonnet design walk at 390px, then the FF Council Architect thread. Merge target: Saturday night Dec 12.

## Where
`src/components/EventList.astro` rows. They feed the weekend pages (/events/<city>/this-weekend/), Today pages,
day pages, city hubs, category pages and the "Coming up" block on event pages. Use the /friday-night/ pick card
(`src/pages/friday-night.astro`) as the model for what a useful card says.

## Each row becomes a compact card
1. Date tile stays (left column at phone width, as now).
2. Title = `eventDisplayTitle(event)`, a link to our event page (not the whole row as one link, so the buttons can
   sit inside the card).
3. Scan line, one line, bold: `{price} · {time} · {drive}`
   - price: "Free" when is_free or price says free; the price text from `price` when present (trim to e.g. "$25" or
     "$15-$45"); otherwise "Price not listed".
   - time: the list time (`eventListTime`, or the run day's own time when listed); "Time not listed" when unknown.
     A later day of a run with no time keeps "Runs Dec 2-12" on its own line as now.
   - drive: only for an event outside the page's city: "about 55 min" from `driveBetween(pageCity, eventCity)`.
     Leave it off for same-city events.
4. Hook line (`eventHookText`), plain, max 2 lines at 390 (clamp). Omit when blank.
5. Who chip (`eventWhoChip`) plus the Free chip; drop the category tag chips from list rows (they answered nothing).
   Keep category tags on the event page.
6. Venue line as now (`event-place`).
7. Two buttons, each at least 44px tall, side by side at 390:
   - "View event" -> our event page (run canonical as now).
   - The action button from `src/lib/eventAction.ts`: "Tickets at {venue}" when action is tickets and the venue is
     known (shorten a venue over 22 chars to "Tickets"), otherwise "Official page". Off-site, new tab (site-wide rule).
     Leave this button off when there is no URL.

## Also
- Event page `<meta name="description">` = hook (already done in PR 48; keep).
- `suits = 21_plus` and the family filter stay off family lists (weekend, Today, Friday).
- Keep the CSS small. Inlined CSS must stay under the 34 KB rail (tests/build-output). Reuse `.btn` and the
  existing `.event-who`/`.event-free` chip styles. The Sonnet Design Architect owns global.css: put new rules in the
  EventList scoped style block.
- Don't change URLs, the date grouping, or the page order.

## Tests
- A row renders the scan line with "Free", a price, or "Price not listed"; "Time not listed" when unknown; a drive
  only for another city.
- Two buttons when an action URL exists, one when it doesn't.
- No category tag chips in list rows.
- tsc/astro check no new errors; existing tests pass (tests/build-output needs `npm run build` first).

## Done when
At 390px on /events/springfield/this-weekend/ a parent can pick a Friday night without opening any event page:
what it is, cost, time, how far, who it suits, and a ticket button, for every row.
