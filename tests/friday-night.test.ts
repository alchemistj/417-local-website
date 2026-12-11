import { describe, expect, it } from "vitest";
import { FRIDAY_NIGHT, formatCheckedAt, fridayListIsCurrent, fridayNightMeta } from "../src/data/fridayNight";

const list = { ...FRIDAY_NIGHT, date: "2026-12-11", dateLabel: "Friday, December 11" };

describe("friday night list", () => {
  it("is current from the Saturday before through that Friday, then not", () => {
    expect(fridayListIsCurrent(new Date("2026-12-08T15:20:00Z"), list)).toBe(true); // Tue 9:20 AM CT
    expect(fridayListIsCurrent(new Date("2026-12-11T10:30:00Z"), list)).toBe(true); // Fri 4:30 AM CT
    expect(fridayListIsCurrent(new Date("2026-12-12T10:30:00Z"), list)).toBe(false); // Sat 4:30 AM CT
  });

  it("drops the date from the title once the list is stale", () => {
    expect(fridayNightMeta(new Date("2026-12-10T12:00:00Z"), list).title).toContain("December 11");
    expect(fridayNightMeta(new Date("2026-12-13T12:00:00Z"), list).title).toBe("Friday Night in Springfield MO: Family Picks");
  });

  it("shows the checked time in Central", () => {
    expect(formatCheckedAt("2026-12-10T23:15:00-06:00")).toBe("Thu, Dec 10, 11:15 PM");
  });

  it("every pick has a scan line, a cost, a drive time and an https link", () => {
    for (const pick of FRIDAY_NIGHT.picks) {
      expect(pick.quick && pick.cost && pick.drive, pick.title).toBeTruthy();
      expect(pick.officialUrl, pick.title).toMatch(/^https:\/\//);
    }
  });
});
