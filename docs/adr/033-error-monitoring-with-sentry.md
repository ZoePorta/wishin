# ADR 033: Error Monitoring with Sentry

## Status

Accepted. Amended by [ADR 037](./037-legal-pages-and-self-hosted-landing-assets.md): Session Replay no longer runs on web.

## Context

Errors that happen on users' devices were invisible. The client already called an `ObservabilityService` (breadcrumbs and events) and a `Logger` from the domain and infrastructure layers, and the docs stated that "Sentry and PostHog are wired in production". They were not: the adapters in `CoreProvider` only checked for `Sentry` / `posthog` globals that nothing ever defined, so in production every breadcrumb and event ended up in `console.warn("[Sentry Missing] …")`, and `ErrorReporting.report` only logged to the console.

This surfaced with a real report: a user could not upload a gallery image to an item from Chrome on Android and only saw the generic "Could not upload the image" alert. The actual error was written to the console of her phone, so there was no way to find the cause without asking her to reproduce it with remote debugging.

## Decision

1. **Sentry for errors, tracing and logs**, through `@sentry/react-native`. One SDK covers web (the main release channel) and native. The version is the one Expo SDK 54 pins (`~7.2.0`, installed with `npx expo install`), so the native module stays compatible with the Expo build.
2. **EU data region.** The `zoecodes` organization is hosted in the EU (`de.sentry.io`, Frankfurt), next to Appwrite (`fra.cloud.appwrite.io`). Users are in Spain, so keeping personal data in the EU avoids international transfers under the GDPR. The region cannot be changed later.
3. **One project, `wishin`** (platform `react-native`). Web and Android events are told apart by platform and environment tags. A separate project can be added if server-side functions are instrumented later.
4. **Configuration through environment variables.** `EXPO_PUBLIC_SENTRY_DSN` (public by design; empty disables Sentry) and the optional `EXPO_PUBLIC_SENTRY_ENVIRONMENT`. Without the override, the environment is `development` for non-production builds, `preview` for production web builds served from a host other than `EXPO_PUBLIC_BASE_URL` (Appwrite Sites branch deployments share the production env vars, so the host is the only signal), and `production` otherwise.
5. **Privacy by default.**
   - `sendDefaultPii: false`: no IP address, cookies or concrete route parameters.
   - The user is identified by **Appwrite user ID only** (`identifyUser`, set from `UserContext`), never by email or name, so a user's report can still be traced.
   - Session Replay **masks all text and media**, and records **only sessions with an error** (`replaysSessionSampleRate: 0`, `replaysOnErrorSampleRate: 1`).
   - Masking does not hide URLs, which the replay records when it starts. The Google sign-in callback (`?userId=…&secret=…`) is therefore removed from the address bar **before** Sentry starts (`stripOAuthCallbackCredentials`), and `CoreProvider` reads it from memory.
   - Users are told that we have been notified, and given a reference code, only when Sentry is enabled (`isReportingEnabled`).
6. **Sampling.** All errors are sent. Traces are sampled at 100 % outside production and 10 % in production, to stay within the free plan.
7. **A single adapter module**, `apps/expo-client/src/utils/observability.ts`, is the only place that imports the SDK. It provides:
   - `logger` (domain `Logger`): console plus Sentry Logs for info, warn and error; debug stays local.
   - `observability` (domain `ObservabilityService`): breadcrumbs, and tracked events as breadcrumb plus log.
   - `reportError`, which returns the Sentry event ID so the UI can show it as a reference code.
   - `identifyUser` and `initObservability`.
     The domain and infrastructure layers keep depending only on the interfaces.
8. **Initialization before the first render** in `app/_layout.tsx`, with the root component wrapped in `Sentry.wrap` and Expo Router's navigation container registered with `reactNavigationIntegration` for navigation tracing. (`expoRouterIntegration` is not available in SDK 7.2.)
9. **PostHog is not adopted.** Product analytics is out of scope; `trackEvent` goes to Sentry until there is a need for an analytics tool.

## Consequences

- **Positive**:
  - Errors from real users reach Sentry with the browser, OS, route, breadcrumbs, user ID and, for sessions with an error, a masked replay.
  - Every existing `logger` and `observability` call in the domain and infrastructure layers now produces data, without changing those layers.
  - The UI can show users a reference code (the event ID) that maps to exactly one event.
- **Negative**:
  - The web bundle grows by the Sentry SDK, including the browser replay code.
  - A third party processes error data. The privacy settings above limit what is sent, but the Sentry project should also have **"Prevent Storing of IP Addresses"** enabled (Project Settings → Security & Privacy): Sentry derives an approximate location from the request IP even when the SDK sends none.
  - The production DSN must be set in the hosting environment (Appwrite Sites) for the web build. The Android APK is frozen (web-only releases), so it gets Sentry only when it is rebuilt.
- **Pending**:
  - **Readable production stack traces.** `metro.config.js` uses `getSentryExpoConfig`, which adds Debug IDs to bundles, but source maps are not uploaded yet. That needs a `SENTRY_AUTH_TOKEN` in the build environment (never committed) and an upload step after `expo export`, plus a `release` value. For native builds, the `@sentry/react-native/expo` config plugin will be added at the same time.
