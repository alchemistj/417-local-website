import { z } from "astro/zod";

/**
 * Matches the event-radar export (`engine/export/schema.ts`). Core fields are required;
 * everything else is optional so a newer or older export still builds.
 * TODO: confirm field shapes against event-radar's schema.ts once the first export lands.
 */
/**
 * City category pages kept out of Google until they hold enough good events. They stay reachable
 * (noindex, follow) and out of the sitemap. Live music, comedy, festivals and the rest still index.
 */
export const NOINDEX_EVENT_CATEGORIES = [
  "film",
  "sports",
  "outdoors",
  "food-and-drink",
  "community",
  "classes-and-workshops",
] as const;

export function isNoindexEventCategory(slug: string): boolean {
  return (NOINDEX_EVENT_CATEGORIES as readonly string[]).includes(slug);
}

export const BUSINESS_EVENT_CATEGORIES = ["networking", "entrepreneurship", "professional-development"] as const;

/**
 * General Springfield events. Labels are the copy-file H1 with " in Springfield, MO" removed.
 * The schema still accepts any category string, so an unknown slug does not fail the build.
 */
export const GENERAL_EVENT_CATEGORIES = [
  "live-music",
  "arts-and-theater",
  "festivals",
  "family",
  "food-and-drink",
  "sports",
  "outdoors",
  "community",
  "holiday",
  "comedy",
  "film",
  "kids",
  "classes-and-workshops",
] as const;

export type GeneralEventCategory = (typeof GENERAL_EVENT_CATEGORIES)[number];

export const GENERAL_EVENT_CATEGORY_LABELS: Record<GeneralEventCategory, string> = {
  "live-music": "Live Music",
  "arts-and-theater": "Arts and Theater",
  festivals: "Festivals",
  family: "Family Events",
  "food-and-drink": "Food and Drink",
  sports: "Sports",
  outdoors: "Outdoor Events",
  community: "Community Events",
  holiday: "Holiday Events",
  comedy: "Comedy",
  film: "Movies and Film",
  kids: "Kids' Events",
  "classes-and-workshops": "Classes and Workshops",
};

export function isGeneralEventCategory(slug: string): slug is GeneralEventCategory {
  return (GENERAL_EVENT_CATEGORIES as readonly string[]).includes(slug);
}

/** Who an event suits. Optional until the engine export writes it. */
export const EVENT_SUITS = ["whole_family", "young_kids", "teens_up", "adults", "21_plus"] as const;

export type EventSuits = (typeof EVENT_SUITS)[number];

export function isEventSuits(value: string): value is EventSuits {
  return (EVENT_SUITS as readonly string[]).includes(value);
}

/** Bar nights and other 21+ listings. Family pages leave these off. */
export function is21PlusEvent(event: { suits?: string | null }): boolean {
  return event.suits === "21_plus";
}

const textOrObject = z.union([z.string(), z.object({ name: z.string().optional() }).passthrough()]);

export const eventSchema = z
  .object({
    id: z.string().min(1),
    slug: z.string().min(1),
    public_slug: z.string().min(1).optional(),
    city_slug: z.string().min(1).optional(),
    path: z.string().min(1).optional(),
    action_type: z.string().optional(),
    title: z.string().min(1),
    seo_title: z.string().optional(),
    /** Plain name, 55 characters or fewer. Missing until the engine export lands. */
    display_title: z.string().nullish(),
    /** Why you'd go, 150 characters or fewer. */
    hook: z.string().nullish(),
    /** One of `EVENT_SUITS`. Unknown values are dropped so a newer export still builds. */
    suits: z
      .string()
      .nullish()
      .transform((value) => (value && isEventSuits(value) ? value : undefined)),
    description: z.string().optional(),
    start: z.string().min(1),
    end: z.string().nullish(),
    timezone: z.string().optional(),
    time_tbd: z.boolean().nullish(),
    venue: textOrObject.nullish(),
    address: textOrObject.nullish(),
    city: z.string().nullish(),
    state: z.string().nullish(),
    organizer: z.object({ name: z.string().nullish(), website: z.string().nullish() }).passthrough().nullish(),
    categories: z.array(z.string()).default([]),
    price: z.union([z.string(), z.number(), z.object({}).passthrough()]).nullish(),
    free: z.boolean().nullish(),
    is_free: z.boolean().nullish(),
    registration_url: z.string().nullish(),
    image_url: z.string().nullish(),
    source_urls: z.array(z.string()).default([]),
    updated_at: z.string().nullish(),
  })
  .passthrough();

export type EventData = z.infer<typeof eventSchema>;
