/**
 * Weekend picks opt-in (docs/specs/weekend-picks-optin.md).
 * Visible words live in PICKS_COPY and are Josh's, word for word.
 * Step 1 posts one lead. Preferences post once, from the last step the person finishes.
 */
import { FORM_KEYS, MESSAGES, customField, type CustomField, type LeadInput, type LeadResult } from "./formsLead";

export const SUBSCRIBER_NAME = "Weekend picks subscriber";
export const STEP1_MESSAGE = "Weekend picks signup (step 1).";
export const PREFS_MESSAGE = "Weekend picks preferences.";

export const BUSINESS_OWNER = "Business owner";
export const MAKER = "Maker or side hustle";

export const PICK_INTERESTS = [
  "Family and kids",
  "Date night",
  "Music",
  "Theater and shows",
  "Sports",
  "Food and drink",
  "Outdoors",
  "Festivals and holidays",
] as const;

export const PICK_ROLES = [BUSINESS_OWNER, MAKER] as const;

/** Josh-approved words. Do not edit these without a new approval. */
export const PICKS_COPY = {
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
} as const;

const FIELD_LABELS = {
  interests: "What sounds good?",
  first_name: "First name",
  business_name: "Business name",
  business_website: "Business website",
  maker_what: "What do you make or sell?",
  maker_link: "Etsy, shop or social link",
} as const;

export interface PicksPreferences {
  email: string;
  firstName: string;
  /** Checked labels, in the order they appear on the form. */
  interests: readonly string[];
  businessName?: string;
  businessWebsite?: string;
  makerWhat?: string;
  makerLink?: string;
}

export function step1Lead(email: string, honeypot: string): LeadInput {
  return {
    formKey: FORM_KEYS.eventsSignup,
    name: SUBSCRIBER_NAME,
    email,
    message: STEP1_MESSAGE,
    honeypot,
  };
}

export function showsOwner(interests: readonly string[]): boolean {
  return interests.includes(BUSINESS_OWNER);
}

export function showsMaker(interests: readonly string[]): boolean {
  return interests.includes(MAKER);
}

/** Step 3 is only for a checked business owner or maker. Finish on step 2 posts when this is false. */
export function wantsDetail(interests: readonly string[]): boolean {
  return showsOwner(interests) || showsMaker(interests);
}

/** First missing required detail, or null when step 3 can post. Links are never required. */
export function missingDetail(input: {
  interests: readonly string[];
  businessName: string;
  makerWhat: string;
}): "business_name" | "maker_what" | null {
  if (showsOwner(input.interests) && input.businessName.trim() === "") return "business_name";
  if (showsMaker(input.interests) && input.makerWhat.trim() === "") return "maker_what";
  return null;
}

function put(fields: Record<string, CustomField>, key: keyof typeof FIELD_LABELS, value: string | undefined) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return;
  fields[key] = customField(FIELD_LABELS[key], trimmed);
}

export function preferencesLead(prefs: PicksPreferences, honeypot: string): LeadInput {
  const customFields: Record<string, CustomField> = {};
  const interests = prefs.interests.map((label) => label.trim()).filter(Boolean);
  put(customFields, "interests", interests.join(", "));
  put(customFields, "first_name", prefs.firstName);
  put(customFields, "business_name", prefs.businessName);
  put(customFields, "business_website", prefs.businessWebsite);
  put(customFields, "maker_what", prefs.makerWhat);
  put(customFields, "maker_link", prefs.makerLink);
  const firstName = prefs.firstName.trim();
  return {
    formKey: FORM_KEYS.eventsSignup,
    name: firstName || SUBSCRIBER_NAME,
    email: prefs.email,
    message: PREFS_MESSAGE,
    honeypot,
    customFields,
  };
}

export type StepOutcome = { action: "advance"; preview: boolean } | { action: "stay"; message: string };

/** not_production advances like success so a preview can walk every step. invalid and unconfirmed stay. */
export function outcomeFor(kind: LeadResult["kind"]): StepOutcome {
  if (kind === "success") return { action: "advance", preview: false };
  if (kind === "not_production") return { action: "advance", preview: true };
  if (kind === "invalid") return { action: "stay", message: MESSAGES.invalid };
  return { action: "stay", message: MESSAGES.unconfirmed };
}
