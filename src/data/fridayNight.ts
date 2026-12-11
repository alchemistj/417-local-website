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
  date: "2026-12-11",
  dateLabel: "Friday, December 11",
  checkedAt: "2026-12-10T23:15:00-06:00",
  picks: [
    {
      title: "Disney's The Lion King on stage",
      quick: "Call for price · 7:30 PM · 10 to 20 min",
      why: "The touring Broadway show, in town only through this weekend. Ages 6 and up. The big-night-out pick: puppets, costumes and music everyone knows.",
      who: "Whole family",
      cost: "Not listed online. Box office: 417-836-7678 (weekdays 10 to 5)",
      time: "7:30 PM",
      place: "Hammons Hall, Missouri State campus",
      drive: "10 to 20 min across town",
      officialUrl: "https://www.hammonshall.com/viewshow.aspx?ID=4081",
      officialLabel: "Tickets at Hammons Hall",
    },
    {
      title: "Indoor motocross races in Lebanon",
      quick: "$35, kids $15 · 7 PM · 55 min",
      why: "Pro and amateur riders racing over big jumps indoors, with lights and pyro. Loud, fast and easy to get into.",
      who: "Teens and up, whole family",
      cost: "$35 adults, $15 kids 3 to 12, under 3 free",
      time: "Gates 6 PM, racing 7 to 9 PM",
      place: "Cowan Civic Center, Lebanon",
      drive: "About 55 min from Springfield",
      officialUrl: "https://event.attendstar.com/event/show/gt-arenacross-ama-championship-series-lebanon-mo",
      officialLabel: "Tickets",
    },
    {
      title: "Christmas on Commercial and a lighted UTV parade",
      quick: "Free · 5 to 8 PM · 55 min",
      why: "Lebanon's downtown Christmas night: food trucks, Santa at Cackle Hatchery, open shops and a parade of lit-up side-by-sides. Pairs with the motocross.",
      who: "Whole family",
      cost: "Free",
      time: "5 to 8 PM, parade 6:50 PM",
      place: "Downtown Lebanon, Commercial St",
      drive: "About 55 min from Springfield",
      officialUrl: "https://www.visitlebanonmo.org/events/2020/christmas-on-commercial-and-the-light-up-lebanon-lighted-utv-parade2222",
      officialLabel: "Visit Lebanon page",
    },
    {
      title: "The Mystery Hour Holiday Spectacular",
      quick: "$25 · 7:30 PM · 10 to 20 min",
      why: "Springfield's own late-night-style comedy show, live at the Gillioz, with music and Zack Ward (Scut Farkus from A Christmas Story).",
      who: "Teens and adults",
      cost: "$25",
      time: "7:30 PM (doors 6:30)",
      place: "Gillioz Theatre, downtown",
      drive: "Downtown, 10 to 20 min across town",
      officialUrl: "https://gillioztheatre.com/event/the-mystery-hour-holiday-spectacular/gillioz-theatre/e-springfield-missouri",
      officialLabel: "Tickets at the Gillioz",
    },
    {
      title: "Free pop-up fan con with Santa and the Grinch",
      quick: "Free · from 5 PM · 10 to 20 min",
      why: "A free fan-art pop-up (Star Wars, superheroes, anime, Disney) with free photo ops with Santa and the Grinch and a free print. A quick stop before dinner.",
      who: "Whole family",
      cost: "Free (hotel parking $10, free parking downtown)",
      time: "Opens 5 PM",
      place: "University Plaza Hotel",
      drive: "Downtown, 10 to 20 min across town",
      officialUrl: "https://www.eventbrite.com/e/star-wars-superhero-pop-up-holiday-con-free-springfield-event-tickets-2005311006201",
      officialLabel: "Free tickets on Eventbrite",
    },
    {
      title: "Rudolph the Red-Nosed Reindeer musical",
      quick: "$23 to $60 · 7:30 PM · 10 to 20 min",
      why: "Springfield Little Theatre's G-rated Christmas show at the Landers. 90 minutes, best with younger kids along.",
      who: "Families with younger kids",
      cost: "$23 to $60",
      time: "7:30 PM",
      place: "Landers Theatre, downtown",
      drive: "Downtown, 10 to 20 min across town",
      officialUrl: "https://www.springfieldlittletheatre.org/show/rudolph/",
      officialLabel: "Tickets at Springfield Little Theatre",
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
