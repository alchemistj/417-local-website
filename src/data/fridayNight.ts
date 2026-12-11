/**
 * Friday night with the family: hand-picked list for one Friday.
 * Every fact below was checked against the official or ticket page on the date in `checked`.
 * Never guess a price or time: write "Price on their site" when the page does not say.
 * Next step: build this list automatically for the coming Friday.
 */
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
  /** Our event page on this site, when one exists. */
  detailsPath?: string;
  /** Official or ticket page. */
  officialUrl: string;
  officialLabel: string;
}

export interface FridayNightList {
  /** YYYY-MM-DD in America/Chicago. */
  date: string;
  dateLabel: string;
  checked: string;
  picks: FridayPick[];
}

export const FRIDAY_NIGHT_PATH = "/friday-night/";

export const FRIDAY_NIGHT: FridayNightList = {
  date: "2026-12-11",
  dateLabel: "Friday, December 11",
  checked: "Thursday night, Dec 10",
  picks: [
    {
      title: "Disney's The Lion King on stage",
      why: "The touring Broadway show, in town only through this weekend. The big-night-out pick: puppets, costumes and music everyone knows.",
      who: "Whole family",
      cost: "Price on their site",
      time: "7:30 PM",
      place: "Hammons Hall, Missouri State campus",
      drive: "In Springfield",
      detailsPath: "/events/springfield/disney-s-lion-king-2026-12-02/",
      officialUrl: "https://www.hammonshall.com/viewshow.aspx?ID=4081",
      officialLabel: "Tickets at Hammons Hall",
    },
    {
      title: "Indoor motocross races in Lebanon",
      why: "Pro and amateur riders racing over big jumps indoors, with lights and pyro. Loud, fast and easy to get into.",
      who: "Teens and up, whole family",
      cost: "$35 adults, $15 kids 3 to 12, under 3 free",
      time: "Gates 6 PM, racing 7 to 9 PM",
      place: "Cowan Civic Center, Lebanon",
      drive: "About 55 min from Springfield",
      detailsPath: "/events/lebanon/gt-arenacross-ama-regional-championship-series-lebanon-mo-2026-12-11/",
      officialUrl: "https://event.attendstar.com/event/show/gt-arenacross-ama-championship-series-lebanon-mo",
      officialLabel: "Tickets",
    },
    {
      title: "Christmas on Commercial and a lighted UTV parade",
      why: "Lebanon's downtown Christmas night: food trucks, Santa at Cackle Hatchery, open shops and a parade of lit-up side-by-sides. Pairs with the motocross.",
      who: "Whole family",
      cost: "Free",
      time: "5 to 8 PM, parade 6:50 PM",
      place: "Downtown Lebanon, Commercial St",
      drive: "About 55 min from Springfield",
      detailsPath: "/events/lebanon/christmas-on-commercial-and-light-up-lebanon-lighted-utv-2026-12-11/",
      officialUrl: "https://www.visitlebanonmo.org/events/2020/christmas-on-commercial-and-the-light-up-lebanon-lighted-utv-parade2222",
      officialLabel: "Visit Lebanon page",
    },
    {
      title: "The Mystery Hour Holiday Spectacular",
      why: "Springfield's own late-night-style comedy show, live at the Gillioz, with music and Zack Ward (Scut Farkus from A Christmas Story).",
      who: "Teens and adults",
      cost: "$25",
      time: "7:30 PM (doors 6:30)",
      place: "Gillioz Theatre, downtown",
      drive: "In Springfield",
      detailsPath: "/events/springfield/mystery-hour-holiday-spectacular-2026-12-11/",
      officialUrl: "https://gillioztheatre.com/event/the-mystery-hour-holiday-spectacular/gillioz-theatre/e-springfield-missouri",
      officialLabel: "Tickets at the Gillioz",
    },
    {
      title: "Free pop-up fan con with Santa and the Grinch",
      why: "A free fan-art pop-up (Star Wars, superheroes, anime, Disney) with free photo ops with Santa and the Grinch and a free print. A quick stop before dinner.",
      who: "Whole family",
      cost: "Free (hotel parking $10, free parking downtown)",
      time: "Opens 5 PM",
      place: "University Plaza Hotel",
      drive: "In Springfield",
      detailsPath: "/events/springfield/free-pop-up-holiday-con-springfield-missouri-2026-12-11/",
      officialUrl: "https://www.eventbrite.com/e/star-wars-superhero-pop-up-holiday-con-free-springfield-event-tickets-2005311006201",
      officialLabel: "Free tickets on Eventbrite",
    },
    {
      title: "Rudolph the Red-Nosed Reindeer musical",
      why: "Springfield Little Theatre's G-rated Christmas show at the Landers. 90 minutes, best with younger kids along.",
      who: "Families with younger kids",
      cost: "$23 to $60",
      time: "7:30 PM",
      place: "Landers Theatre, downtown",
      drive: "In Springfield",
      officialUrl: "https://www.springfieldlittletheatre.org/show/rudolph/",
      officialLabel: "Tickets at Springfield Little Theatre",
    },
    {
      title: "A Classic Christmas: O. Henry stories on stage",
      why: "A small, cozy community show: O. Henry Christmas stories and carols, about 90 minutes. Bring a donation for the Youth Connect Center if you like.",
      who: "Adults, older teens",
      cost: "Price not listed",
      time: "7 to 8:30 PM (doors 6:30)",
      place: "Playhouse Theatre, 509 W Olive St",
      drive: "In Springfield",
      detailsPath: "/events/springfield/classic-christmas-2026-12-11/",
      officialUrl: "https://allevents.in/springfield/a-classic-christmas/200031111805705",
      officialLabel: "Event listing",
    },
  ],
};

/** Title and meta description, shared by the page and the route registry. */
export function fridayNightMeta(list: FridayNightList = FRIDAY_NIGHT) {
  return {
    path: FRIDAY_NIGHT_PATH,
    title: `Friday Night in Springfield MO: ${list.picks.length} Family Picks for ${list.dateLabel.replace("Friday, ", "")}`,
    description:
      "What to do this Friday night in and near Springfield MO. Each pick says who it suits, what it costs, when it starts and how far the drive is, so the family can choose fast.",
    label: "Friday night",
  };
}
