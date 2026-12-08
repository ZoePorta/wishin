# ADR 035: Web Sessions Without Third-Party Cookies

## Status

Accepted

## Context

Several iPhone users could not register or sign in on the web app. Their account was created in Appwrite Auth, but their profile never reached the database, and they ended up on the startup error screen.

Sentry (ADR 033) showed the sequence:

1. `POST /account/sessions/token` returns 201: the session is created.
2. Every following `GET /account` returns 401.
3. The flow fails with "Failed to resolve session after OAuth completion".

The cause is that Appwrite keeps the session in a cookie on its own API domain (`fra.cloud.appwrite.io`), while the app is served from `wishin.es` (and from `*.appwrite.network` for branch deployments). For the browser that is a **third-party cookie**. Safari blocks those by default (Intelligent Tracking Prevention), so the session is lost right after it is created. Chrome on Android accepts them, which is why only iPhone users were affected. Every flow that needs a session (email/password, Google, anonymous guests) breaks in the same way.

Appwrite has a fallback for this case. The server returns the session in an `X-Fallback-Cookies` response header, and the official web SDK stores it in `localStorage` and sends it back on every request. `react-native-appwrite@0.25.0`, which this app also uses on web, **stores it but never sends it**, so the fallback never works.

## Decision

1. **Patch the SDK** (`patches/react-native-appwrite@0.25.0.patch`): on every request, when `localStorage` holds `cookieFallback`, send it as `X-Fallback-Cookies`, like the official web SDK.
   - The patch covers the `cjs` and `esm` builds and `src`.
   - If the browser blocks storage (reading `localStorage` throws), requests go out without the fallback instead of failing.
   - `sdk-session-fallback.spec.ts` runs the installed SDK build against a stubbed `fetch`, so it fails if the patch is lost on an upgrade.
2. **Forget the stored session on logout.** `AppwriteAuthRepository.logout` removes `cookieFallback` even if the server call fails, so a dead session is never sent again. The UI then always reloads the user (`logOutAndReconcile`), so it does not keep showing a session that no longer works.
3. **Serve the Appwrite API from the app's own domain in production** (`api.wishin.es`, an Appwrite custom domain). There the session cookie is first-party for `wishin.es`, and Safari keeps it. This is the setup Appwrite recommends; the fallback then only serves other hosts, such as branch deployments.
4. **Keep recognizing existing image URLs.** Images stored before the endpoint change point to `fra.cloud.appwrite.io`. `AppwriteStorageRepository.extractFileId` also accepts Appwrite Cloud hosts (`*.cloud.appwrite.io`), still checking project, bucket and path, so deleting an item still removes its image.
5. **The startup error screen no longer blames environment variables.** It is shown for any startup failure, so its message now says that the problem is on our side and that it has been reported.

## Consequences

- **Positive**:
  - Registration and sign-in work in Safari and in any browser that blocks third-party cookies, on production and on branch deployments.
  - Users whose registration was left incomplete recover on their next sign-in: `LoginUserUseCase` already creates a missing profile.
- **Negative**:
  - With the fallback, the session token lives in `localStorage`, where any script injected into the page (XSS) could read it. The SDK already stored it there; the patch only uses it. On `wishin.es`, the custom API domain makes the cookie work, so the fallback is rarely needed there.
  - The patch is tied to `react-native-appwrite@0.25.0` and must be regenerated or dropped when upgrading (the spec fails if it is lost).
  - The custom domain needs DNS and Appwrite configuration, and the Google OAuth redirect URI must be updated to the new host (see the PR description for the steps).
