# ADR 037: Legal Pages and Self-Hosted Landing Assets

**Status:** Accepted  
**Date:** 2026-12-10  
**Related:** [ADR 030](./030-internationalization.md), [ADR 033](./033-error-monitoring-with-sentry.md) (amended), [ADR 035](./035-web-sessions-without-third-party-cookies.md)

## Context

After the project was shared publicly, someone who teaches information security and Spanish data protection law (LOPDGDD) pointed out that neither the web nor the app had a legal notice, a privacy policy or a cookie policy. She recommends that her students don't sign up to services that have no visible person behind them and no data protection information. She was right: Wishin processes real people's personal data (emails, profiles, images, reservations) and said nothing about who is responsible for it or how it is handled.

Facts that shape the decision:

- Wishin is run by a natural person as a **personal, non-commercial project**: free, no advertising, no income. The LSSI (Spanish law on information society services) only applies to services provided for remuneration or that are an economic activity for the provider, so its obligation to publish a domicile and tax ID does not apply. The GDPR does apply: it requires the controller's identity and contact details (article 13), which a name and an email address satisfy.
- Data lives in **Appwrite Cloud, Frankfurt region**, under the Appwrite Data Processing Agreement (signed on 2026-12-10), which is the processor contract GDPR article 28 requires. Sentry stores its data in the EU (ADR 033); its DPA is part of its terms of service.
- Only shipped features are described. Reservations, private wishlists and in-app account deletion are not available yet, so the texts call them "coming soon" or describe the current process; their roadmap entries include updating the texts.
- The app stores only technical data in the browser: the Appwrite session (cookie plus the `cookieFallback` copy in `localStorage`, ADR 035), the pending purchase in `sessionStorage` (ADR 036) and, until this ADR, Sentry's replay state in `sessionStorage`. There is no analytics or advertising.
- The landing iframe, however, loaded the **Tailwind Play CDN** and **Google Fonts** (Aclonica, Varela Round, Material Symbols). Each visit sent the visitor's IP address to those third parties without consent; German courts have fined this exact Google Fonts setup (LG München, 2022).
- The Appwrite client SDK cannot delete users, so in-app account deletion needs a server-side function.

## Decision

### 1. Three legal documents, inside the app

`/legal/legal-notice`, `/legal/privacy` and `/legal/cookies` are public routes (`app/legal/[doc].tsx`) rendered by `LegalDocumentScreen`. They describe what Wishin actually does, not a generic template.

- **Texts in the translations** (`legal.documents.<doc>.sections.<section>.{title,body}`), so they follow ADR 030 and `resources.spec.ts` checks their parity. Bodies use a minimal plain-text format parsed by `parseLegalBody()`: blank lines separate paragraphs and `- ` starts a list item, so translators can edit them without markup.
- **Structure in code** (`src/features/legal/legal-documents.ts`): the list of documents, the order of their sections, the owner's name and contact email (`LEGAL_OWNER`, not translated) and the last-updated date (`LEGAL_LAST_UPDATED`). `legal-documents.spec.ts` fails if a locale lacks a section.
- **Owner:** name and contact email only, with a statement that the project is personal and non-commercial. If Wishin ever earns income (even affiliate links), the LSSI applies and the legal notice must add a domicile and tax ID.

### 2. Where they are linked

- **Landing footer:** links to the three documents (`target="_top"`, since the landing is an iframe) and the line "a personal, non-commercial project in development".
- **Sign-up form:** two checkboxes, unticked by default, just above the "Sign Up" button (the usual place; they still gate Google sign-up too): "I accept the legal notice and I've read the privacy policy" and "I'm at least 14 years old". Signing up (email or Google) is blocked until both are ticked, and each blocked attempt turns the missing boxes red and shakes them: acceptance must be an action of the user, never inferred from omission. Strictly, account data is processed to provide the service (GDPR 6.1.b), not on consent, so the law would accept an informative notice; we chose explicit acceptance anyway. The links open in a new tab (in-app browser on native) through `openLegalDocument()`, so the form inside the auth modal keeps what the user has typed.
- **Recorded acceptance:** the account preferences (Appwrite user prefs) store `legalAcceptance: { version, acceptedAt }` (`LegalAcceptanceRepository`, `HasAcceptedLegalTermsUseCase`, `AcceptLegalTermsUseCase`). `LegalAcceptanceGate` checks every signed-in member and, if the record is missing or older than `LEGAL_ACCEPTANCE_VERSION`, shows a dialog with the same two boxes that can only be closed by accepting or logging out. This covers accounts created with "Sign in with Google" from the login form (which has no boxes), members who signed up before this ADR, and failed saves. The sign-up form can't record the acceptance itself because the account doesn't exist yet (and Google sign-up on web leaves the app), so it keeps a pending acceptance for 15 minutes (`pending-legal-acceptance.ts`, `sessionStorage` on web) that the gate records without asking again. Since the session is shared between tabs, it is bound to the account of that sign-up: once it succeeds, the flow that started it stores the account ID it returned (the registration result, or the Google callback in the same tab, before the session is refreshed; `completeGoogleOAuth` fails if the account read afterwards is not the callback's), and a failed or cancelled sign-up discards it (registration error, Google cancellation or callback error, or a failed profile creation; on web, an abandoned redirect leaves an unbound record that is never used and is gone when the tab closes). The gate only records a record bound to the signed-in member, so a sign-up abandoned in one tab never applies to an account signed into from another. The login form discards it too. Saving an acceptance (`saveForMember`) rereads the signed-in account and refuses to write if it is not the member who accepted, e.g. after a switch in another tab; Appwrite has no conditional write on prefs, so a switch in the milliseconds between that read and the write remains possible and only a server-side function could close it. If the check fails (e.g. offline), the member is let through and asked on a later visit. Raise `LEGAL_ACCEPTANCE_VERSION` only when a change to the texts needs everyone's new acceptance.
- **Account menu:** the header's logout icon became an account menu with "Privacy & legal" and "Log out". It keeps the header minimal and is where "Delete account" will go.

### 3. No cookie banner

Wishin only uses storage needed for the service to work, so it does not ask for consent; the cookie policy lists each item.

**Session Replay is disabled** (amends ADR 033). It kept its state on the user's device (`sessionStorage` on web), and the AEPD cookie guide only exempts storage that is strictly needed for the service the user asks for, which error recordings are not; the same rules cover apps. The options were to keep it (and a cookie policy whose claim would be debatable), ask for consent just for it (another banner, and most visitors decline), or drop it. Errors still reach Sentry with their stack trace, browser, route and breadcrumbs. The policies state that Wishin never records the screen.

### 3b. No Android APK download for now

The only published APK (v0.1.0, July 2026) predates Sentry and everything in this ADR: it has no legal pages and creates accounts without the acceptance checkboxes. Releases have been web-only since then, and Android-specific features are untested. The landing's "Try the App" button and its dialog are therefore removed, and the v0.1.0 GitHub release is marked as outdated (no longer "Latest", so the stable `releases/latest/download/wishin.apk` URL stops serving it). Installed copies keep working and can't be forced to update; their members see the acceptance dialog the next time they use the web. A new APK built from current code would include all of this; see the roadmap.

### 4. The landing loads nothing from third parties

- **Tailwind** is precompiled into `public/landing.css` by `pnpm landing:css` (`apps/expo-client/landing/`). Colours were runtime configuration; now the CSS reads them from the `--color-<name>-rgb` variables the page already injects from the theme tokens, which keeps opacity modifiers (`bg-primary/10`) working.
- **Fonts** are served from `public/fonts`: Aclonica and Varela Round (latin subset) and a 4 KB Material Symbols subset with only the icons the landing uses. Adding an icon means downloading a new subset (see `landing/input.css`).
- `landing-assets.spec.ts` fails if the landing's HTML (resource attributes of `script`, `link`, `img`, `iframe`, `source`, media and embed tags, quoted or not, each `srcset` candidate, and any `url()` in the markup, inline styles included), `input.css` or `landing.css` (`url()`, quoted or not, and `@import`, with or without a space) references another origin, if a local file declared in `input.css` (fonts included; paths resolved like the browser does against the served `/landing.css`) is missing, or if `landing.css` is out of date with the markup. It is a regex-based static check, not an HTML or CSS parser: it covers the patterns above (including `>` inside quoted attributes and parentheses inside quoted `url()`), but not URLs in other attributes (e.g. `<meta http-equiv="refresh">`, `poster`), HTML or CSS escapes or anything built at runtime by a script, so the landing keeps its scripts free of network requests. The generated CSS is committed, so the web build needs no extra step.

### 5. Account deletion: by email first, in-app next

Until the server-side function exists, the privacy policy tells users to request deletion by email from their account's address, answered within one month. Deletion must cover the Auth user, profile, wishlists, items, Storage images and reservations; purchases made in other people's wishlists are unlinked instead of deleted, so those lists stay correct (ADR 017). In-app deletion is the next step and will update this policy.

## Consequences

- Visitors can see who runs Wishin and how their data is handled, and the landing no longer leaks their IP address to Google or Tailwind.
- The texts must be kept true: any change to the data processed, providers, storage or monetisation must update the documents and `LEGAL_LAST_UPDATED`.
- Changing landing classes requires `pnpm landing:css`; the unit tests catch a forgotten regeneration.
- The texts were written by the developers, not by a lawyer. A professional review is advisable before treating them as final.
