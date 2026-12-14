# Spec: weekend picks opt-in on every page (Dec 13 2026)

Owner: 417 Local Architect (Claude). Builder: Cursor. Words: Josh-approved, use them WORD FOR WORD (below). Do not write new copy. If a spot needs words that aren't here, leave a `TODO(words)` and say so in the PR.

## Why
Josh (Dec 13): 417 Local is a family things-to-do site. The old small-business guide and its free-book opt-in are gone. The one sign-up is now "weekend picks". Business owners and makers sort themselves out only inside this opt-in (step 3).

## Where it shows
- Every page, once, as a compact band just above the footer. Put it in `src/layouts/BaseLayout.astro` (both branches that render `<Footer />`).
- Replace the existing `events-inbox` signup on `/events/` (`src/pages/events/index.astro`, `slot="band"`) with this same component, so a page never shows two sign-ups. On `/events/`, keep it in that band spot and leave the footer band off.
- Mobile first at 390px wide. Step 1 must stay small: headline, one email field, one button and one trust line. Use existing tokens and classes in `src/styles/global.css`. Keep the CSS small, because there is a CSS budget test.

## Words (from /mnt/project-files/417/2026-12-14/optin-copy-APPROVED.md)
STEP 1
- Headline: What's going on in the 417 this weekend?
- Subhead: Picks arrive every Tuesday morning.
- Field: Email address
- Button: Send me the picks
- Trust line: Free. Unsubscribe anytime. We never sell your email.

STEP 2 (shown after step 1 succeeds; the email is already saved)
- Top line: You're in! Want picks that fit you?
- Label: What sounds good? Pick any that fit.
- Boxes: Family and kids / Date night / Music / Theater and shows / Sports / Food and drink / Outdoors / Festivals and holidays
- Group label: Only if it fits you:
- Boxes: Business owner / Maker or side hustle
- Field: First name (optional)
- Buttons: Finish · Skip

STEP 3 (only if Business owner or Maker is checked; when both are checked, show both blocks)
- Owner heading: Tell us about your business
  - Business name (required) / Business website (optional)
  - Line: Good to meet a neighbor who keeps the 417 running. We may look you up online, and we might reach out to say hi.
- Maker heading: Tell us what you make
  - What do you make or sell? (required) / Etsy, shop or social link (optional)
  - Line: Love seeing what people make, near or far. We may take a peek at your link.
- Buttons: Finish · Skip

THANK YOU
- You're on the list. Your first picks land Tuesday morning. If you don't see them, check your spam folder.

## How it sends (Central Forms, `src/lib/formsLead.ts`)
- Form key: `FORM_KEYS.eventsSignup` (`events-signup`). The site key is already `local-417-website`.
- Step 1 posts one lead:
  - `email`, `name: "Weekend picks subscriber"`, `message: "Weekend picks signup (step 1)."`
  - honeypot, as in LeadForm.
- Step 2 Finish, or step 3 Finish (one post, sent after the last step the person finishes), posts a SECOND lead with a NEW `clientSubmissionId` (a fresh AttemptState):
  - the same email
  - `name`: the first name, or "Weekend picks subscriber"
  - `message: "Weekend picks preferences."`
  - `customFields` (each via `customField(label, value)`):
    - `interests` (comma list of checked labels)
    - `first_name`
    - `business_name`, `business_website`
    - `maker_what`, `maker_link`
  - Send only fields that have values.
- Skip on step 2 or 3 sends nothing more and shows the thank-you.
- Step 3 validation: Business name is required when Business owner is checked, and What do you make is required when Maker is checked. The links are optional. Use type="url" with no strict validation; accept a bare domain and send it as typed.
- Off production hosts, `submitLead` returns `not_production`. Treat that like success so the steps can be walked on a Vercel preview, and show a small muted note: "Preview: not sent."
- Errors: reuse the existing MESSAGES in formsLead. On `invalid` or `unconfirmed`, stay on the step and show the message.
- No JavaScript: step 1 stays visible with the existing noscript note. The later steps need JS.
- Accessibility: one `<form>` per step, or one form with fieldsets. Move focus to the new step's top line when it appears. Use aria-live for status.

## Tests
- Unit-test the payload builders for both posts (step 1, and preferences with all the optional fields).
- Update `tests/build-output.test.ts` (or add a test): every HTML page has exactly one opt-in, the step-1 headline text appears, and there is no "events-inbox" form anymore.
- Keep the CSS budget test green.

## Not in scope
The back-end deep dive (look up owners and makers, website check, local/chain tag). That comes later.
