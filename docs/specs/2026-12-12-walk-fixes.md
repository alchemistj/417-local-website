# 417 event lists: fixes from the Dec 12 human QA walk

Goal: on Sunday morning, Josh opens any 417 Local event list on his phone and it's useful for picking a night out. That means the price is right when it's known, Friday evening is easy to find, there are no doubles, and the list has no junk.

Walk report (with screenshots): /mnt/project-files/human-qa/2026-12-12/417/REPORT.md
Preview walked: https://417-local-website-e41lmo3gl-josh-lenzs-projects.vercel.app

This builds on PR 54 (compact cards). Keep every existing test passing, including the CSS size rail. Add tests for each change below.

## A. Price: never contradict the card's own words
1. `listScanPrice` (src/lib/eventListCard.ts): when `price` gives no amount and no free, read the hook and then the description.
   - Dollar amounts there: show them the same way as today ("$5", "$15-$45").
   - Free only on clear wording: the text starts with "Free", or it says "free admission", "admission is free", "free entry", "free to attend", "free event", "free and open to the public" or "no cost". Never on "free parking", "free photos", "free pool pass" or any other free extra.
2. When the price is still unknown, leave it out of the scan line. No more "Price not listed". The scan line becomes time · drive.
3. Use the same derived value everywhere: the Free filter or chip, and a "Price:" line on the event page (left out when unknown).
4. Test cases from the walk:
   - Dueling Pianos: "$5 cover" in the hook → $5
   - Mandalors MTG: "Entry is $30" → $30
   - Soul Sister Christmas: "Tickets are $15" → $15
   - Festival of Lights Free Ice Skating: starts with "Free" → Free
   - "Free; $5 parking" in price stays Free
   - "free race photos" alone does not make it Free

## B. Friday evening is easy to find
1. On day pages, Today and each weekend day group, timed rows come first, in time order. Rows with no clock time go after them under a small "Time not listed" subheading. Today they lead the list.
2. Multi-day runs with no clock time (longer than 3 days, like "Chiefs Watch Party, runs Dec 13-27"):
   - on the weekend page, show them once, on their first visible day
   - on day pages, put them in the bottom group
   - never repeat them in every day group
3. On day pages, add Morning (before noon), Afternoon (noon to 5 PM) and Evening (5 PM on, Chicago time) subheadings for timed rows. When an Evening group exists, add a "Jump to evening" link at the top.

## C. One row per real event, on every list
1. Run `dedupeListings` (src/lib/familyFilter.ts) on every list that renders events: weekend, Today, day pages, the city hub and "worth the drive". Check that the Branson weekend and full lists use it. The walk found doubles there.
2. Add a third match: same Chicago day, same start minute, and venue names that share a distinctive word of 5 or more letters ("hammons", "cooper"). That catches "Hammons Hall" vs "Juanita K. Hammons Hall".
3. Add a fourth match: same day and same venue, one row with no clock time, and titles that share a distinctive word of 5 or more letters. Ignore these words: christmas, holiday, holidays, show, concert, live, event, night, springfield, branson, joplin, lebanon, bolivar.
4. When rows match, keep the one with a clock time, then the one with a hook, then the one with the longer description.
5. Test cases from the walk:
   - "Haygoods" and "The Haygoods Christmas Show" at Clay Cooper Theatre, 7:30 PM, same night → one row
   - "Drew Lynch" (no time) and "Drew Lynch Live" (8:45 PM) the same day → one row, the timed one
   - "A Hollywood Christmas - December Symhony" and "Springfield Symphony: A Holiday Christmas", same hall at 7:30 PM → one row
   - Two different shows at the same theater at different times stay two rows

## D. Civic meetings are not a night out
Keep these titles off every list (the event page can stay): board of aldermen, city council, council meeting, planning and zoning, planning & zoning, commission meeting, board meeting, public hearing, work session, school board, board of education. Test: "Board of Aldermen Meeting" (Branson, Dec 22).

## E. The button says where it goes
`listCardAction` labels the button by the link's host:
- Google Maps links (google.com/maps, maps.app.goo.gl, goo.gl/maps): no button, because the event page already has directions.
- Ticket sellers (ticketmaster, etix, eventbrite, axs, ticketleap, showclix, simpletix, universe, vbotickets, ludus, completeticketing, tix.com, the venue's own box office pages): "Tickets at {venue}", or "Tickets" when the venue name is long.
- Listing sites (allevents.in, happeningnext.com, facebook.com/events, eventbrite listings with no tickets): "Event listing".
- Everything else: "Official page".
Test each with one URL.

## F. Events show on the first phone screen
On weekend, Today and day pages at widths up to 600px, shrink the hero photo to about 120px tall, or hide it. The first event card has to start inside the first 844px at 390x844. Keep the H1, the date label and the pills. Add a build-output or Playwright check if one fits the existing tests.

## G. City pages look like their city
1. Branson, Joplin, Lebanon and Bolivar pages must not use the Springfield skyline. Use a photo of that city if the repo has one. Otherwise use no photo.
2. On a city page, a "worth the drive" or "Don't miss" card from another city starts its scan line with the city and drive, for example "In Springfield · about 50 min", before the time and price.

## H. Small
- The place line never repeats the city ("Springfield, Springfield").
- Joplin "Finally Friday Karaoke" shows on Saturday and Sunday without a time. That's covered by B2. Confirm it.

## Out of scope tonight
Engine changes (hooks for Branson theater shows, the Clay Cooper circular hook, missing venues on Caduceus and "Restaurant of the Week") wait on event-radar PRs 38 and 39.
