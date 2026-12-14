import { describe, expect, it } from "vitest";
import { redirectRoutes } from "../src/data/vercelRoutes";

const routes = redirectRoutes();
const match = (path: string) => routes.find((r) => new RegExp(r.src).test(path));

describe("Vercel redirect routes", () => {
  it("redirects old events-plugin URLs to /events/", () => {
    expect(match("/venue/village-pottery-cafe/")?.headers.Location).toBe("/events/");
    expect(match("/event/food-truck-night-at-turners-station/2026-04-07/")?.headers.Location).toBe("/events/");
    expect(match("/organizer/hold-fast-brewing/")?.headers.Location).toBe("/events/");
  });

  it("matches retired pages with and without the trailing slash", () => {
    expect(match("/001-hannah-vale")?.status).toBe(301);
    expect(match("/001-hannah-vale/")?.headers.Location).toBe("/");
    expect(match("/seo-checklist/")?.headers.Location).toBe("/best-seo-in-springfield-mo/");
  });

  it("keeps old short links as 307s to their original targets", () => {
    const a2 = match("/a2/");
    expect(a2?.status).toBe(307);
    expect(a2?.headers.Location).toMatch(/^https:\/\//);
  });

  it("redirects category archives, food first, with and without a slash", () => {
    for (const path of ["/category/food-and-drink", "/category/food-and-drink/", "/category/food-and-drink/page/2/"]) {
      const hit = match(path);
      expect(hit?.status, path).toBe(301);
      expect(hit?.headers.Location, path).toBe("/food-and-drink-springfield-mo/");
    }
    for (const path of ["/category/do-something/", "/category/xyz", "/category/springfield/page/4/"]) {
      expect(match(path)?.headers.Location, path).toBe("/blog/");
      expect(match(path)?.status, path).toBe(301);
    }
  });

  it("moves the flat event pages under Springfield and leaves the new pages alone", () => {
    expect(match("/events/this-weekend/")?.headers.Location).toBe("/events/springfield/this-weekend/");
    expect(match("/events/this-weekend")?.status).toBe(301);
    expect(match("/events/live-music/")?.headers.Location).toBe("/events/springfield/live-music/");
    expect(match("/events/live-music")?.status).toBe(301);
    // Dec 2026: the old flat weekend URLs 301 to the page under the city hub.
    for (const city of ["springfield", "joplin", "branson", "bolivar", "lebanon"]) {
      for (const path of [`/things-to-do-in-${city}-mo-this-weekend/`, `/things-to-do-in-${city}-mo-this-weekend`]) {
        expect(match(path)?.headers.Location, path).toBe(`/events/${city}/this-weekend/`);
        expect(match(path)?.status, path).toBe(301);
      }
    }
    for (const city of ["republic", "lake-ozark", "nixa", "ozark", "rogersville"]) {
      for (const path of [`/events/${city}/this-weekend/`, `/events/${city}/this-weekend`]) {
        expect(match(path)?.headers.Location, path).toBe(`/events/${city}/`);
        expect(match(path)?.status, path).toBe(301);
      }
    }
    for (const path of [
      "/",
      "/events/",
      "/events/springfield/",
      "/events/springfield/this-weekend/",
      "/events/joplin/this-weekend/",
      "/events/branson/this-weekend/",
      "/events/bolivar/this-weekend/",
      "/events/lebanon/this-weekend/",
      "/events/springfield/today/",
      "/events/springfield/live-music/",
      "/business-events/springfield-mo/",
      "/blog/",
      "/best-parks-in-springfield-mo/",
      "/food-and-drink-springfield-mo/",
    ]) {
      expect(match(path), path).toBeUndefined();
    }
  });
});
