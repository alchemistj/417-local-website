import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FORM_KEYS, MESSAGES, buildLeadBody, type LeadEnv } from "../src/lib/formsLead";
import {
  PICKS_COPY,
  PICK_INTERESTS,
  PICK_ROLES,
  missingDetail,
  outcomeFor,
  preferencesLead,
  step1Lead,
  wantsDetail,
  type PicksPreferences,
} from "../src/lib/weekendPicksOptin";

const env: LeadEnv = {
  hostname: "417local.com",
  href: "https://417local.com/events/",
  search: "",
  referrer: "",
};

const started = Date.parse("2026-12-14T15:00:00Z");
const sent = Date.parse("2026-12-14T15:04:00Z");

describe("weekend picks copy", () => {
  it("keeps Josh's words, including the interest and role labels", () => {
    expect(PICKS_COPY).toEqual({
      step1Headline: "What's going on in the 417 this weekend?",
      step1Subhead: "Picks arrive every Tuesday morning.",
      emailLabel: "Email address",
      step1Button: "Send me the picks",
      trust: "Free. Unsubscribe anytime. We never sell your email.",
      step2Title: "You're in! Want picks that fit you?",
      interestLegend: "What sounds good? Pick any that fit.",
      roleLegend: "Only if it fits you:",
      firstNameLabel: "First name (optional)",
      finish: "Finish",
      skip: "Skip",
      ownerTitle: "Tell us about your business",
      businessNameLabel: "Business name (required)",
      businessWebsiteLabel: "Business website (optional)",
      ownerLine:
        "Good to meet a neighbor who keeps the 417 running. We may look you up online, and we might reach out to say hi.",
      makerTitle: "Tell us what you make",
      makerWhatLabel: "What do you make or sell? (required)",
      makerLinkLabel: "Etsy, shop or social link (optional)",
      makerLine: "Love seeing what people make, near or far. We may take a peek at your link.",
      thanks: "You're on the list. Your first picks land Tuesday morning. If you don't see them, check your spam folder.",
      previewNote: "Preview: not sent.",
    });
    expect([...PICK_INTERESTS]).toEqual([
      "Family and kids",
      "Date night",
      "Music",
      "Theater and shows",
      "Sports",
      "Food and drink",
      "Outdoors",
      "Festivals and holidays",
    ]);
    expect([...PICK_ROLES]).toEqual(["Business owner", "Maker or side hustle"]);
  });
});

describe("step 1 lead", () => {
  it("posts the email under the subscriber name and the step 1 message", () => {
    const lead = step1Lead("  ada@example.com ", "");
    expect(lead).toEqual({
      formKey: FORM_KEYS.eventsSignup,
      name: "Weekend picks subscriber",
      email: "  ada@example.com ",
      message: "Weekend picks signup (step 1).",
      honeypot: "",
    });
    const body = buildLeadBody(lead, "step-1-id", env, started, sent);
    expect(body).toMatchObject({
      formKey: "events-signup",
      clientSubmissionId: "step-1-id",
      name: "Weekend picks subscriber",
      email: "ada@example.com",
      message: "Weekend picks signup (step 1).",
      honeypot: "",
      customFields: {},
    });
  });
});

describe("preferences lead", () => {
  const full: PicksPreferences = {
    email: "ada@example.com",
    firstName: " Ada ",
    interests: ["Family and kids", "Festivals and holidays", "Business owner", "Maker or side hustle"],
    businessName: "Ada Co",
    businessWebsite: "ada.example",
    makerWhat: "Jars of jam",
    makerLink: "etsy.com/shop/ada",
  };

  it("posts a second lead with every filled preference and a bare domain as typed", () => {
    const lead = preferencesLead(full, "");
    expect(lead.formKey).toBe("events-signup");
    expect(lead.name).toBe("Ada");
    expect(lead.email).toBe("ada@example.com");
    expect(lead.message).toBe("Weekend picks preferences.");
    expect(lead.customFields).toEqual({
      interests: { label: "What sounds good?", value: "Family and kids, Festivals and holidays, Business owner, Maker or side hustle", type: "text" },
      first_name: { label: "First name", value: "Ada", type: "text" },
      business_name: { label: "Business name", value: "Ada Co", type: "text" },
      business_website: { label: "Business website", value: "ada.example", type: "text" },
      maker_what: { label: "What do you make or sell?", value: "Jars of jam", type: "text" },
      maker_link: { label: "Etsy, shop or social link", value: "etsy.com/shop/ada", type: "text" },
    });
    const step1 = buildLeadBody(step1Lead(full.email, ""), "step-1-id", env, started, sent);
    const prefs = buildLeadBody(lead, "prefs-id", env, started, sent);
    expect(prefs.clientSubmissionId).not.toBe(step1.clientSubmissionId);
    expect(prefs.message).toBe("Weekend picks preferences.");
  });

  it("drops blank fields and falls back to the subscriber name", () => {
    const lead = preferencesLead(
      {
        email: "ada@example.com",
        firstName: "   ",
        interests: ["Music"],
        businessName: "",
        businessWebsite: "  ",
        makerWhat: "",
        makerLink: "",
      },
      "filled-by-bot",
    );
    expect(lead.name).toBe("Weekend picks subscriber");
    expect(lead.honeypot).toBe("filled-by-bot");
    expect(lead.customFields).toEqual({
      interests: { label: "What sounds good?", value: "Music", type: "text" },
    });
  });

  it("can post with no preferences checked", () => {
    const lead = preferencesLead({ email: "ada@example.com", firstName: "", interests: [] }, "");
    expect(lead.customFields).toEqual({});
    expect(lead.message).toBe("Weekend picks preferences.");
  });
});

describe("which step finishes the signup", () => {
  it("saves on step 2 unless a business owner or maker is checked", () => {
    expect(wantsDetail(["Family and kids", "Music"])).toBe(false);
    expect(wantsDetail(["Business owner"])).toBe(true);
    expect(wantsDetail(["Maker or side hustle"])).toBe(true);
    expect(wantsDetail(["Date night", "Business owner", "Maker or side hustle"])).toBe(true);
  });

  it("requires the business name and what they make only for the boxes that are checked", () => {
    expect(missingDetail({ interests: ["Business owner"], businessName: "", makerWhat: "" })).toBe("business_name");
    expect(missingDetail({ interests: ["Business owner"], businessName: "  ", makerWhat: "" })).toBe("business_name");
    expect(missingDetail({ interests: ["Business owner"], businessName: "Ada Co", makerWhat: "" })).toBeNull();
    expect(missingDetail({ interests: ["Maker or side hustle"], businessName: "", makerWhat: "" })).toBe("maker_what");
    expect(missingDetail({ interests: ["Maker or side hustle"], businessName: "", makerWhat: "Jam" })).toBeNull();
    expect(missingDetail({ interests: ["Business owner", "Maker or side hustle"], businessName: "", makerWhat: "" })).toBe("business_name");
    expect(missingDetail({ interests: ["Business owner", "Maker or side hustle"], businessName: "Ada Co", makerWhat: "" })).toBe("maker_what");
    expect(missingDetail({ interests: ["Music"], businessName: "", makerWhat: "" })).toBeNull();
  });
});

describe("preview and errors", () => {
  it("treats a preview host as a successful step and keeps real errors on the step", () => {
    expect(outcomeFor("success")).toEqual({ action: "advance", preview: false });
    expect(outcomeFor("not_production")).toEqual({ action: "advance", preview: true });
    expect(outcomeFor("invalid")).toEqual({ action: "stay", message: MESSAGES.invalid });
    expect(outcomeFor("unconfirmed")).toEqual({ action: "stay", message: MESSAGES.unconfirmed });
  });
});

describe("opt-in markup", () => {
  const component = readFileSync(new URL("../src/components/WeekendPicksOptin.astro", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../src/layouts/BaseLayout.astro", import.meta.url), "utf8");
  const events = readFileSync(new URL("../src/pages/events/index.astro", import.meta.url), "utf8");

  it("renders the approved step 1 words, a url field with no pattern, and the noscript note", () => {
    expect(component).toContain("PICKS_COPY.step1Headline");
    expect(component).toContain('type="url"');
    expect(component).not.toMatch(/type="url"[^>]*pattern=/);
    expect(component).toContain("This form needs JavaScript to send. Please turn it on and reload the page.");
    expect(component).toContain('data-weekend-picks');
    expect(component).not.toContain("events-inbox");
    expect(component).toContain('data-form-key={key}');
  });

  it("is in both BaseLayout footer branches, and the events hub keeps a single hero copy", () => {
    expect(layout.match(/<WeekendPicksOptin/g)?.length).toBe(2);
    expect(events).toContain('variant="hero"');
    expect(events).toContain("showWeekendPicks={false}");
    expect(events).not.toContain("events-inbox");
  });
});
