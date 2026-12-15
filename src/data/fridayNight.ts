/**
 * Friday night with the family: hand-picked list for one Friday.
 * Every fact below was checked against the official or ticket page on the date in `checked`.
 * Never guess a price or time: write "Price on their site" when the page does not say.
 * Next step: build this list automatically for the coming Friday.
 */
import { comingFridayYmd } from "../lib/fridayText";

export interface FridayPick {
  title: string;
  /** One plain line: what it is and why you'd go. */
  why: string;
  who: string;
  cost: string;
  time: string;
  place: string;
  /** "In Springfield" or "About 55 min from Springfield". */
  drive: string;
  /** One-line scan at the top of the card, e.g. "Free · 5 PM · 55 min". */
  quick: string;
  /** Official or ticket page. */
  officialUrl: string;
  officialLabel: string;
}

export interface FridayNightList {
  /** YYYY-MM-DD in America/Chicago. */
  date: string;
  dateLabel: string;
  /** When a person or Claude last checked every fact against the source pages (ISO with offset, from `date -Iseconds`). */
  checkedAt: string;
  picks: FridayPick[];
}

export const FRIDAY_NIGHT_PATH = "/friday-night/";

export const FRIDAY_NIGHT: FridayNightList = {
  date: "2026-12-18",
  dateLabel: "Friday, December 18",
  checkedAt: "2026-12-14T18:57:02-06:00",
  picks: [
    {
      title: "Springfield Ballet's The Nutcracker",
      quick: "$29 to $40 · 7 PM · 10 to 20 min",
      why: "The local Christmas ballet at the historic Landers downtown. About two hours with an intermission. The dress-up pick of the night.",
      who: "Whole family",
      cost: "$40 adults, $35 students and seniors, $29 kids 12 and under, plus a ticket processing fee",
      time: "7 PM (about 2 hours)",
      place: "Landers Theatre, downtown Springfield",
      drive: "10 to 20 min across town",
      officialUrl: "https://www.springfieldlittletheatre.org/shows/springfield-ballet/",
      officialLabel: "Tickets at the Landers",
    },
    {
      title: "Gardens Aglow at the Botanical Gardens",
      quick: "$8, kids $5 to $6 · 5 to 8:30 PM · 10 to 20 min",
      why: "A lit-up walk through the Japanese Stroll Garden. Short, cheap and easy to pair with skating after.",
      who: "Whole family",
      cost: "At the gate: $8 adults, $5 to $6 ages 3 to 12 (their page lists both). Buy ahead: $6 and $4",
      time: "5 to 8:30 PM, last entry 8:15",
      place: "Springfield Botanical Gardens, 2400 S Scenic Ave",
      drive: "10 to 20 min across town",
      officialUrl: "https://www.friendsofthegarden.org/aglow",
      officialLabel: "Gardens Aglow page",
    },
    {
      title: "Free ice skating downtown",
      quick: "Free · 6:30 to 9:15 PM · 10 to 20 min",
      why: "Free holiday skating at the outdoor ice park. Bring your own skates or rent a pair for $5.",
      who: "Whole family",
      cost: "Free. Skate rental $5",
      time: "6:30 to 9:15 PM",
      place: "Brightspeed Ice Park, 635 E Trafficway",
      drive: "10 to 20 min across town",
      officialUrl: "https://www.parkboard.org/Calendar.aspx?EID=9937",
      officialLabel: "Park Board page",
    },
    {
      title: "The Baldknobbers Christmas Show in Branson",
      quick: "$46, kids $23 · 8 PM · about 1 hr",
      why: "Branson's longest-running show doing its Christmas version: country hits, gospel and a lot of comedy.",
      who: "Whole family",
      cost: "$45.88 adults 13 and up, $22.94 kids 12 and under",
      time: "8 PM",
      place: "Hughes Brothers Theatre, 3425 W 76 Country Blvd, Branson",
      drive: "About 1 hr from Springfield",
      officialUrl: "https://tickets.baldknobbers.com/baldknobbers/2026-12-18",
      officialLabel: "Tickets",
    },
    {
      title: "Christmas classics by candlelight",
      quick: "From $49 · 8:30 PM · 10 to 20 min",
      why: "A string quartet playing Christmas music in Drury's Stone Chapel, lit by candles. One hour. A good late pick for teens or a date.",
      who: "Ages 8 and up, teens and couples",
      cost: "From $49 plus a booking fee (Friday seats)",
      time: "8:30 PM (1 hour)",
      place: "Stone Chapel at Drury University, 900 N Benton Ave",
      drive: "10 to 20 min across town",
      officialUrl: "https://feverup.com/m/614823/en",
      officialLabel: "Tickets",
    },
  ],
};

/** True when the hand-checked list is for the coming Friday (Friday counts as "coming" all day). */
export function fridayListIsCurrent(now: Date, list: FridayNightList = FRIDAY_NIGHT): boolean {
  return list.date === comingFridayYmd(now);
}

/** "Thu, Dec 10, 11:15 PM" in Central time. */
export function formatCheckedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(date);
}

/** Title and meta description, shared by the page and the route registry. */
export function fridayNightMeta(now: Date = new Date(), list: FridayNightList = FRIDAY_NIGHT) {
  const current = fridayListIsCurrent(now, list);
  return {
    path: FRIDAY_NIGHT_PATH,
    title: current
      ? `Friday Night in Springfield MO: ${list.picks.length} Family Picks for ${list.dateLabel.replace("Friday, ", "")}`
      : "Friday Night in Springfield MO: Family Picks",
    description:
      "What to do this Friday night in and near Springfield MO. Each pick says who it suits, what it costs, when it starts and how far the drive is, so the family can choose fast.",
    label: "Friday night",
  };
}
