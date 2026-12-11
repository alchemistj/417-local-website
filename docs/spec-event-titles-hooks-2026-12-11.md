# Spec: real titles and descriptions on every 417 Local event (Dec 11, 2026)

Owner: 417 Local Architect. Build: Cursor (over 200 lines, across two repos). Claude reviews.
Status: Council said GO on Dec 10, 11:20 PM CT, with 3 changes (built in below).

## Why
Josh, Dec 10: "whenever I say title and meta description... there's nothing compelling to these at all to click through." Every 417 result is judged by one test: could Josh text this to the family?

## What's wrong today (843 exported events, checked Dec 10)
- Card titles, the H1 and `<title>` all use the scraped `title`. That gives "Anime & Game Pop Up Con with a Holiday Twist: Free Springfield Event", "Candlelight: The Lord of the Rings - Springfield - Tickets" and "CHIEFS WATCH PARTY @ THE WHERE HOUSE BAR".
- The engine already writes `seo_title`, which is better, but the site never uses it. It still carries location and date noise ("... in Springfield, MO on Dec 12, 2026").
- The meta description is the first 155 characters of the write-up. 222 write-ups start "This is a/an/the..." and many more start "X is a ...". They describe the event but give no reason to go.
- Nothing says who an event suits. Category tags like "Arts & Culture / Concert or Show" don't answer that.

## Change

### 1. Engine (alchemistj/event-radar, branch claude/engine-v1-springfield-b, engine/ai.ts)
On each event's existing AI write-up call, also return three fields:
- `display_title`, 55 characters or fewer: the plain name of the thing, said the way a friend would.
  - Leave out city, date, "Tickets", "Free Springfield Event" and the source site's keyword stuffing. The page adds city and date.
  - Keep the real name when it is the draw ("The Lion King", "Drew Lynch").
- `hook`, 150 characters or fewer: why you'd go, then one concrete detail (free or price, how long, who it's good for).
  - Never start with "This is", "X is a" or the event name.
  - Facts must come from the source only. No made-up claims.
- `suits`: one of `whole_family`, `young_kids`, `teens_up`, `adults`, `21_plus`.
  - Use `21_plus` when the source says 21+ or the event is bar-centered.

Backfill every upcoming published event once, inside the AI cap (spread it over runs if needed). Past events don't need it.

### 2. Site (alchemistj/417-local-website)
- Event cards and lists (EventCard, EventList, WeekendPage, day/today pages):
  - The title becomes `display_title`, falling back to the tamed `title`.
  - The `hook` line goes under it.
  - A "Who" chip comes from `suits`.
- Event page: the H1 is `display_title`.
- `<title>` = `{display_title} in {City} · {Mon D}`, adding ` | 417 Local` only if it still fits in 60 characters. The city stays for search, and the card and H1 stay city-free. When the title is too long, shorten display_title at a word boundary. Never drop the city or the date.
- Multi-day runs: an event page for a run (e.g. Lion King, Dec 2 to 12) shows the date range or the next upcoming date, never only the opening date. A parent tapping in from a Friday list must see Friday. The card date follows the same rule.
- Meta description = `hook`, falling back to the current write-up clamp.
- `suits = 21_plus` stays off family pages: /friday-night/ fallbacks, weekend picks, Today.

## Examples (before -> after, written by hand, facts from the listing)
| Before (title) | After display_title | After hook |
|---|---|---|
| Anime & Game Pop Up Con with a Holiday Twist: Free Springfield Event | Free Anime & Game Pop-Up Con | Free fan-art pop-up with Santa and Grinch photo ops and a free print. A quick stop for teens. |
| Candlelight: The Lord of the Rings - Springfield - Tickets | Lord of the Rings Music by Candlelight | A string quartet plays the film scores in a candlelit room. One hour, good for a date night or older teens. |
| CHIEFS WATCH PARTY @ THE WHERE HOUSE BAR | Chiefs Watch Party at Where House Bar | (suits 21_plus: off family pages) |
| Candy Cane Course- Springfield | Candy Cane Course at Rutledge-Wilson Farm | (needs the source facts; never invent) |

(Josh doesn't read this file. The FF Council Architect thread reads it, so a table is fine here.)

## Done when
- Josh's Dec 10 screens no longer reproduce: every card on /events/springfield/this-weekend/ has a plain title and a hook line at 390px.
- No `<title>` contains "Tickets", a site name like "allevents", or a repeated city.
- No meta description starts with "This is".
- Tests cover the fallbacks and the 21+ filter.
- Before merge: a Sonnet design QA reads 20 random cards and 5 event pages at 390px as a parent picking Friday night. Then the FF Council Architect thread gives the final check.
- A walk-it at 390px is signed out, with screenshots to Council.

## Not in this change
URL changes, B2B, and the Monday DNS cutover (separate plan Doc).
