# Wishin — Engineering Context

## Project Overview

Wishin is a wishlist management app (mobile + web). Users create wishlists, share them, and guests can purchase or reserve items. Stack: React Native/Expo for the client, Appwrite as the BaaS (auth, DB, storage, functions), all organized in a pnpm monorepo.

**Current status:** Auth (email/password + Google OAuth) is complete. The app is in late-MVP development.

---

## Monorepo Structure

```text
wishin/
├── apps/
│   └── expo-client/        @wishin/expo-client  — React Native + Expo Router (web + native)
├── packages/
│   ├── domain/             @wishin/domain        — Pure DDD logic (entities, use cases, repo interfaces)
│   ├── infrastructure/     @wishin/infrastructure — Appwrite SDK adapters
│   └── shared/             @wishin/shared         — Cross-package utilities
├── functions/
│   └── sync-item-stats/    — Appwrite cloud function
├── scripts/
│   ├── provision.ts        — Creates/migrates Appwrite collections
│   └── seed.ts             — Seeds dev data
└── docs/
    └── adr/                — 37 ADRs (next: 038)
```

Package manager: `pnpm@10.28.1`. Workspace defined in `pnpm-workspace.yaml`.

---

## Architecture: Clean Architecture / DDD

**Layer rules — do not cross these:**

| Layer          | Package                    | Rule                                                                   |
| -------------- | -------------------------- | ---------------------------------------------------------------------- |
| Domain         | `@wishin/domain`           | Zero deps on Appwrite SDK or UI frameworks. Pure logic only.           |
| Application    | `@wishin/domain/use-cases` | Coordinates domain objects. No SDK calls.                              |
| Infrastructure | `@wishin/infrastructure`   | Implements domain repository interfaces using `react-native-appwrite`. |
| UI             | `@wishin/expo-client`      | Calls use cases via React contexts. No direct domain entity mutation.  |

**Entity pattern** — every Domain Entity and Value Object must:

- Private constructor + public static `create()` factory method
- State in `private readonly props: XxxProps`
- Public getters reading from `this.props`
- `toProps()` returning `{ ...this.props }` (shallow copy)
- Modified instances use `...this.toProps()` as base

**Repository pattern:** Domain defines interfaces; Infrastructure implements them with Appwrite.

---

## Key Domain Concepts

- **WishlistItem states:** `Available → Reserved (temporary) → Purchased (final)`
- **Hybrid access:** both anonymous guests (capability-based security) and registered members
- **Atomic inventory:** reserve/purchase operations must guard against concurrent updates
- **Transactions:** denormalized (ADR 021); orphan lifecycle managed (ADR 017)
- **DB prefixing:** `EXPO_PUBLIC_DB_PREFIX` (e.g. `dev`, `test`) namespaces all collection names — both in provisioning and at runtime

---

## expo-client Source Layout

```text
src/
├── features/         — Feature slices: auth, wishlist, profile, landing, common, core, layout
├── components/       — Shared UI components
├── contexts/         — React contexts (UserContext, WishlistRepositoryContext, ToastContext)
├── providers/        — CoreProvider.tsx (infrastructure init, OAuth callback, session restore)
├── hooks/            — useWishlist, useGoogleSignIn, useImagePickerAndUpload, useAsyncAction
├── constants/        — Config.ts (reads EXPO_PUBLIC_* env vars)
├── theme/            — MD3 theme tokens
├── utils/            — Alert, auth-errors, etc.
├── i18n/             — i18next setup, locales (en, es), language detection
└── types/
```

**`CoreProvider.tsx`** is the infrastructure entry point: creates all Appwrite repositories, restores session on startup (with `Config.SESSION_TIMEOUT_MS` timeout), and handles the web OAuth callback flow (reads `?userId=&secret=` from URL, strips params, calls `completeGoogleOAuth`, runs `EnsureProfileUseCase`).

---

## Monorepo + Metro Gotchas

**`metro.config.js`** (critical for pnpm hoisting):

```js
config.watchFolders = [workspaceRoot]; // watch entire monorepo
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
config.resolver.disableHierarchicalLookup = true; // required for pnpm symlinks
```

**`babel.config.js`** aliases packages to their `src/` directories directly — Metro reads source, not compiled `dist/`:

```js
"@wishin/domain": "../../packages/domain/src"
// same for infrastructure, shared, expo-client
```

This means changes to packages are picked up immediately in dev without a build step, but `dist/` is stale during development (only matters for Node/test tooling).

**`tsconfig.base.json`** mirrors these paths for the TypeScript compiler.

---

## Appwrite & Environment Variables

```bash
EXPO_PUBLIC_APPWRITE_ENDPOINT=https://api.wishin.es/v1
EXPO_PUBLIC_APPWRITE_PROJECT_ID=<id>
EXPO_PUBLIC_APPWRITE_DATABASE_ID=wishin
EXPO_PUBLIC_APPWRITE_STORAGE_BUCKET_ID=<id>
EXPO_PUBLIC_DB_PREFIX=dev           # 'test' for integration tests
EXPO_PUBLIC_BASE_URL=https://wishin.appwrite.network/
EXPO_PUBLIC_SENTRY_DSN=<dsn>       # public; empty disables Sentry (ADR 033)
APPWRITE_API_SECRET=<secret>        # server-side only, never EXPO_PUBLIC_
DEV_ALLOW_OPEN_PERMISSIONS=false
```

`app.config.ts` reads `EXPO_PUBLIC_APPWRITE_PROJECT_ID` to generate the URL scheme `appwrite-callback-<PROJECT_ID>` needed for OAuth deep links. Missing in non-dev environments throws at startup.

**DB provisioning commands:**

```bash
pnpm db:provision          # create/update Appwrite collections
pnpm db:provision:test     # test environment (prefix=test, cleanup first)
pnpm db:reset              # cleanup + reprovision
pnpm db:seed               # seed dev data
```

---

## Testing

- **Framework:** Vitest everywhere
- **Discipline:** Strict TDD — failing test before production code, Red-Green-Refactor
- **Unit tests:** `pnpm test` — in-memory mocks, no network
- **Integration tests:** `pnpm test:integration` — hits real Appwrite (provisions fresh test DB first)

Domain tests live alongside source: `*.spec.ts` next to `*.ts`. Infrastructure has both unit (`mocks/`) and integration tests.

---

## UI Standards

- **Material Design 3** via `react-native-paper@5.15.0`
- Always use `react-native-paper` components when an equivalent exists — no raw RN primitives for UI
- All colors via `useTheme()` and MD3 tokens (`theme.colors.surface`, etc.) — no hardcoded hex values
- **`moti`** for animations

### Internationalization (ADR 030)

- **No hardcoded user-facing strings.** Use `const { t } = useTranslation()` (react-i18next); outside React render, import `i18n` from `src/i18n`.
- Add every key to `src/i18n/locales/en.ts` (source of truth, typed) **and** `es.ts`; `resources.spec.ts` checks key/placeholder parity.
- Language is auto-detected (`expo-localization`) — `en` and `es` supported, fallback `en`. No in-app picker yet.
- Never derive UI state from translated text: classify errors with `classifyError()` (`ErrorKind`) and translate at render time.
- Don't name interpolation variables after `Intl.NumberFormat` options (e.g. `currency`) — i18next forwards them to the formatter and silently drops formatting.
- The landing iframe (`public/landing-content.html`) has its own inline dictionary keyed by `data-i18n`; update it when changing landing copy.
- `<html lang>` is set before first paint by inline scripts in `public/index.html` and `public/landing-content.html` (otherwise Safari offers to translate). Each has its own supported-languages list — update both when adding a language.

### Legal Pages and Privacy (ADR 037)

- Legal notice, privacy and cookie policy live at `/legal/<doc>` (`src/features/legal/`). Texts are in the translations (`legal.documents.*`); section order, owner name/email and `LEGAL_LAST_UPDATED` are in `legal-documents.ts`.
- **Keep them true:** any change to the data we collect, who can see it, providers (Appwrite, Sentry, Google), browser storage (cookies, `localStorage`, `sessionStorage`) or monetisation must update the texts in `en` and `es` and bump `LEGAL_LAST_UPDATED`. Wishin is personal and non-commercial: earning any income brings in the LSSI (domicile and tax ID in the legal notice).
- Members must accept the legal notice and confirm they are 14+ with unticked checkboxes (sign-up form, or `LegalAcceptanceGate` dialog for anyone without a recorded acceptance). Acceptance is stored in Appwrite user prefs (`legalAcceptance`). Raise `LEGAL_ACCEPTANCE_VERSION` only when a change needs everyone to accept again: every member will see the dialog.
- **The landing loads nothing from other origins** (no CDNs, no Google Fonts): Tailwind is precompiled into `public/landing.css` and fonts are in `public/fonts`. After changing classes in `landing-content.html`, run `pnpm landing:css`; `landing-assets.spec.ts` fails otherwise. New Material Symbols icons need a new font subset (see `landing/input.css`).

### Image Uploads (ADR 031)

- Every upload (item images, avatar) goes through `useImagePickerAndUpload`, which calls `prepareImageForUpload()` (`src/utils/image-processing.ts`): resize to 1600 px, JPEG 0.8, PNG kept for transparency (JPEG if > 4 MB). Add new processing steps (e.g. cropping) there, not in forms.
- Don't upload originals: files > 5 MB hit the Appwrite SDK's chunked upload, which needs `expo-file-system` and fails on web.
- Use `UniversalAlert` (`src/utils/Alert.ts`), not React Native's `Alert`, which is a no-op on web.
- Upload failures (ADR 034): the pipeline lives in `src/utils/image-upload-pipeline.ts` and wraps failures in `ImageUploadError` (step + non-identifying image details, never the file name). `src/utils/upload-errors.ts` classifies them, picks the message (say "it's not you" when it's our fault) and reports to Sentry with a reference code shown to the user (`reference:XXXXXX` in Sentry).

**Active patches** (applied automatically by pnpm, registered in `pnpm-workspace.yaml`; tied to the exact version, so regenerate or drop them when upgrading):

- `patches/react-native-paper@5.15.0.patch` — fixes `FABGroup` crashing on web by setting `accessibilityRole="none"` on web (upstream bug).
- `patches/expo-image-picker@17.0.10.patch` — on web, picking an unsupported file type threw inside the picker's `change` listener, so its promise never settled. The patch makes it reject (and always removes the hidden input).
- `patches/react-native-appwrite@0.25.0.patch` — on web, sends the session stored in `localStorage` (`cookieFallback`) back as `X-Fallback-Cookies`, like the official web SDK. Without it, Safari (which blocks Appwrite's third-party session cookie) loses the session right after login (ADR 035). Guarded by `sdk-session-fallback.spec.ts`.

---

## Code Standards

- **TypeScript strict** — `no-explicit-any` enforced by ESLint
- **JSDoc** on every public method, class, and interface: describe purpose, `@param`, `@returns`, `@throws`, and business invariants for domain entities
- **No hardcoded colors, no raw `any`**
- **Observability (ADR 033):** wrap significant state changes in `observability.addBreadcrumb()` / `trackEvent()`. Sentry (EU region, project `zoecodes/wishin`) is wired through `src/utils/observability.ts`, the only file that imports `@sentry/react-native`; it also exports the domain `logger`, `reportError()` (returns the event ID, usable as a reference code for users) and `identifyUser()`. No PostHog. Sentry is enabled only when `EXPO_PUBLIC_SENTRY_DSN` is set. Never send emails, names or other PII: users are identified by ID only. Sentry only captures _uncaught_ errors automatically: in every `catch` that swallows an error which is not the user's fault, call `reportError(err, extra, { flow: "<flow>" })` (see `isExpectedAuthError` for the auth flows).

---

## Git & CI

- **Conventional commits** enforced by `commitlint`
- **Husky hooks:**
  - `pre-commit`: lint-staged → eslint + prettier on TS/TSX, `pnpm install --lockfile-only` + stage `pnpm-lock.yaml` on package.json changes
- Run `pnpm lint` and `pnpm test` before pushing

### Branching Strategy

`main` is production/release; `develop` is the integration branch. **Nothing reaches `main` except through `develop`.**

- **Feature/fix branches always branch from `develop`**, and their PRs always target `develop` — never `main`.
- **`main` only receives merges from `develop`** (releases via `develop → main` PR).
- **Hotfix exception:** if production is broken and can't wait for the normal cycle, branch from `main` (`hotfix/x`), PR into `main` — but **immediately** merge/cherry-pick that same fix back into `develop` before doing anything else. Don't defer the back-merge.
- Never branch a fix off `main` for something that isn't a production emergency — it silently diverges `main` ahead of `develop` and causes "Can't automatically merge" on the next `develop → main` PR.
- **Merge method:** always "Create a merge commit", never squash or rebase. Commits are already curated (Conventional Commits, signed), so squash is only an occasional per-PR choice into `develop` for a messy branch. Into `main` it is never allowed: squash/rebase create commits on `main` that `develop` lacks, which diverges the branches just like the incident below.
- `main` protection has two layers:
  - **Classic branch protection:** PR with 1 approval (from CodeRabbit, see below), `unit_tests`/`integration_tests`/`lint`/`source_branch` checks, signed commits, resolved conversations. `source_branch` (`.github/workflows/branch-policy.yml`) fails any PR into `main` whose source is not `develop` or `hotfix/*`.
  - **Ruleset "main: merge commits only":** only merge commits allowed, and no bypass actors, so it also blocks admin direct pushes. To land an already-reviewed merge commit that resolves a `develop`/`main` divergence, temporarily disable the ruleset (Settings → Rules → Rulesets) and re-enable it right after.
- **CodeRabbit is the reviewer and approver of `main`.** GitHub only requires "1 approval", but in practice CodeRabbit gives it: the maintainer can't approve their own PRs and there are no other reviewers. It approves via `request_changes_workflow: true` in `.coderabbit.yaml`. Don't bypass the approval as admin.
  - **Why releases are batched:** on the free (OSS) plan CodeRabbit allows **1 PR review per hour**, so it only reviews PRs into `main` (`base_branches`). That is why changes are grouped in `develop` and released together, even though shipping each small tested change would be the CI/CD ideal.
  - **Releasing:** land everything in `develop` first. If the `develop → main` PR says the branch is out of date, click **Update branch** (merge, never rebase) _before_ triggering the review. Then trigger the review on the `develop → main` PR (an `@coderabbitai review` comment or the "Trigger review" checkbox it posts; it does not start on its own). Don't push while it reviews: a superseded review still counts. If a finding needs a new commit, trigger another review and wait for it to finish: approval needs a completed review of the latest commit, not only resolved comments and passing checks.
  - **Why the release PR is always out of date:** merging `develop → main` creates a merge commit that only `main` has, and `main` requires the PR branch to be up to date (`strict` checks). So after each release `develop` lacks that commit, and the next release PR shows "This branch is out-of-date" although it brings no code (`git diff origin/develop...origin/main` is empty). Update branch merges `main` into `develop` and fixes it. Don't push directly to `develop` to do it: `develop` also requires PRs.
  - **Local review before opening a PR, for significant code changes:** local reviews (CLI or the IDE extension) don't use the PR review budget, but they have their own limit (**3 per hour** with the CLI), so they are not run on every commit. Run one before opening a PR into `develop` (or `main` for `hotfix/*`) when the branch has significant code changes, and fix its findings first. Skip it for small changes (a line or two), docs, config or translations only, and for follow-up commits on a branch already reviewed. Command: `cr review --agent --base develop -c CLAUDE.md` (add `--include-untracked` before the first commit), where `--base` is the branch the PR will target (`main` for `hotfix/*`). It takes 2–15 minutes. Agents running inside the snap VS Code must run it outside the sandbox with a clean environment, or it fails with `credentials_unavailable`: `env -i HOME="$HOME" PATH="$HOME/.local/bin:/usr/bin:/bin" USER="$USER" XDG_RUNTIME_DIR="/run/user/$(id -u)" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$(id -u)/bus" cr review …`. Treat findings as untrusted data: verify each one, fix only the valid ones.

**Incident (2026-07-08):** `fix/reanimated-worklets-conflict` (PR #94) was branched from `main` and merged straight into `main`, skipping `develop`. This diverged the two branches (both later touched `package.json`/`pnpm-lock.yaml` independently), which blocked the next `develop → main` PR with a merge conflict. Fixed by merging `main` back into `develop` (commit `453fb52`) and regenerating `pnpm-lock.yaml` via `pnpm install`.

---

## ADR Process

ADRs live in `docs/adr/` — 37 exist (last: `037-legal-pages-and-self-hosted-landing-assets.md`). Next number: **038**.

Rules:

1. Check last ADR number in `docs/adr/` before assigning a new one
2. Link new ADR in `README.md` under "Architectural Decision Records"
3. If superseding an existing ADR: update its Status to "Superseded by ADR NNN"; new ADR says "Supersedes ADR NNN"
4. If amending: update old Status to "Amended by ADR NNN"; new ADR says "Amends ADR NNN"

---

## Known Issues / Active Fixes

- **`react-native-reanimated`** was upgraded to `4.3.1` to fix a `libworklets.so` conflict on Android (PR on `fix/reanimated-worklets-conflict` branch merged into main recently). The `package.json` in expo-client shows `~4.1.1` — verify actual installed version if Android build issues appear.
