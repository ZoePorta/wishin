# Project Roadmap (Vertical Slices - Linear Flow)

## Phase 1: Foundation & Shared Kernel

- [x] ADR 014: Identity & Repository Mapping Strategy (UUIDs vs Appwrite IDs).
- [x] Consolidate Value Objects: Move Priority, Visibility, Participation, etc., to `value-objects/`.
- [x] Infrastructure Setup: Initialize Appwrite SDK base client.

---

## Phase 2: Visualization

### 2.1 Domain Refinement

- [x] Define `WishlistRepository` interface with `findById(id: string): Promise<Wishlist | null>`.

### 2.2 Application Layer (TDD)

- [x] **DTOs Definition:** Create `GetWishlistInput` and `WishlistOutput` (DTOs).
- [x] **TDD - GetWishlistByUUID:**
  - [x] Phase RED: Unit test using a Mock Repository (should return wishlist DTO).
  - [x] Phase GREEN: Logic to call `repo.findById` and map to DTO.

### 2.3 Infrastructure Layer (Appwrite)

- [x] **Appwrite Mapping:** Implement `WishlistMapper` (to/from Appwrite documents).
- [x] **Integration Tests:** Test `AppwriteWishlistRepository.findById()` against real Appwrite collection.

### 2.4 UI & Presentation

- [x] Basic Expo Router setup & Wishlist view (Read-only view).

---

## Phase 3: Owner Experience (Creation & Control)

### 3.1 Domain Refinement

- [x] Extend `WishlistRepository` interface with `save(wishlist: Wishlist): Promise<void>` and `delete(id: string): Promise<void>`.

### 3.2 Application Layer (TDD)

- [x] **DTOs Definition:** Create `CreateWishlistInput`, `AddWishlistItemInput`, `UpdateWishlistItemInput`, `RemoveWishlistItemInput`.
- [x] **TDD - CreateWishlist:**
  - [x] Phase RED: Test explicit visibility/participation requirements (ADR 011).
  - [x] Phase GREEN: Logic to instantiate `Wishlist` and call `repo.save()`.
- [x] **TDD - AddWishlistItem:**
  - [x] Phase RED: Test retrieval -> add -> save cycle.
  - [x] Phase GREEN: Implementation of coordination logic.
- [x] **TDD - Update/Remove Item:**
  - [x] Phase RED: Test editing item metadata and removing items.
  - [x] Phase GREEN: Logic to update aggregate state and persist.

### 3.3 Infrastructure Layer (Appwrite)

- [x] **Schema Definition:** Create collections/attributes in Appwrite matching `ProfileProps` and `WishlistProps`.
- [x] **Integration Tests:**
  - [x] Test `AppwriteWishlistRepository.save()` (Insert and Update scenarios).
  - [x] Test `AppwriteWishlistRepository.findById()` ensures full reconstitution (including items).

### 3.4 UI & Presentation

- [x] Owner Dashboard: Form for wishlist creation and item management.
- [x] **Image Upload — Infrastructure & Use Cases:** Core storage repository and domain logic.
- [x] **Image Upload — UI & Integration Testing:** User interface integration and end-to-end verification.

---

## Phase 4: Gifting & Direct Purchase (MVP Focus)

### 4.1 Domain & Application (TDD)

- [x] Define `TransactionRepository` interface.
- [x] Refine `WishlistItem` invariants for atomic stock updates.
- [x] **DTOs Definition:** `PurchaseItemInput` (Main focus), `UndoPurchaseInput`.
- [x] **TDD - Gifting Cycles (Direct Purchase):**
  - [x] **DirectPurchase:** RED (Anonymous/Registered) -> GREEN (Immediate stock update).
  - [x] **Undo (Immediate):** RED (Hard delete within window) -> GREEN (Implementation).

### 4.2 Infrastructure Layer (Appwrite)

- [x] **Schema Definition:** Create `Transactions` collection.
- [x] **Appwrite Repository:** Implement `AppwriteTransactionRepository`.
- [x] **Infrastructure (Serverless):** `sync-item-stats` Function (Atomic counters for `purchasedQuantity`).
- [x] **Integration Tests:** Test transaction persistence and stock consistency.

### 4.3 UI & Presentation

- [x] Guest interaction: "Buy" button integration.
- [x] Clean UI: No "Reserved" status shown during MVP (ADR 025).

---

## Phase 5: Identity & Security

### 5.1 Application & Logic

- [x] **TDD - Auth:** `RegisterUser` and `LoginUser` use cases.
- [x] **Identity Mapping & Evolution:** Seamless conversion from anonymous to registered users (ADR 018).

### 5.2 Infrastructure Layer

- [x] **Appwrite Auth:** Implement `AuthService` adapter implementation (Using Anonymous Sessions - ADR 018).
- [x] **Security & Permissions:** Configure Appwrite collection/attribute permissions in `provision.ts`.

---

## Phase 6: UI Polish & Presentation

- [ ] **Auth Use-Case Context:** `EnsureProfileUseCase`/`RegisterUserUseCase`/`LoginUserUseCase` are currently instantiated ad-hoc via `useMemo(() => new XxxUseCase(...))` in three places (`app/index.tsx`, `AuthModal.tsx`, `CoreProvider.tsx`), which violates the "UI calls use cases via React contexts" rule in `CLAUDE.md`. Centralize them behind a context hook (e.g. `useAuthUseCases()`) alongside the existing repository hooks — this is also the natural place to wire the `Observability` breadcrumbs below.
- [x] **UI:** Immediate "Undo" snackbar after purchase.
- [ ] **Final Polish:** Theme system refinement.
- [ ] **Web Responsiveness:** Ensure a premium and fully responsive experience for the web client across all viewports.
- [ ] **E2E Testing (Web — Playwright):** Set up `@playwright/test` against the Expo web build (`playwright.config.ts`, `webServer` running the exported/dev web client, `test` DB prefix). Cover the critical flows: register/login, create wishlist, add/edit/remove item, guest purchase + undo. Run in CI (`ci.yml`). Mobile E2E with Maestro remains a later step.
- [ ] **Observability:** Wire up Sentry (error tracking) and PostHog (analytics) — `CoreProvider.tsx`'s `addBreadcrumb`/`trackEvent` already emit to Sentry/PostHog when those SDKs are available, and fall back to console warnings when they aren't installed/initialized.

---

## Post-MVP / Future Enhancements

- [ ] **Mobile Apps:** (using Expo).
  - [ ] Native iOS version
  - [ ] Native Android version
    - [ ] **New public APK (ADR 037):** the only published APK (v0.1.0) predates Sentry and the legal pages/acceptance, so its download was removed from the landing and the release marked as outdated. Before publishing a new one: test the native flows on a device, check the legal pages and `LegalAcceptanceGate` on Android, keep Session Replay off unless there is consent, then restore a download button (stable URL `releases/latest/download/wishin.apk`) and mention in the cookie policy anything new the app stores.
- [x] **Google OAuth2:** Login/Register integration (UI implementation).
- [ ] **Native Google Sign-In:** Replace the web/browser OAuth2 flow with the native Android Credential Manager / One Tap SDK. Requires registering the `es.wishin.app` `applicationId` together with the release signing SHA-1 fingerprint in Google Cloud Console.
- [ ] **Quick Item Capture (Link Autofill & Share Intent):** Reduce the friction of creating a wish from scratch by prefilling item data (at least image, name and link; price/currency when available) from a product URL, Pinterest-style. Requires a new ADR (server-side metadata extraction).
  - [ ] **Metadata Extraction (Appwrite Function):** `extract-product-metadata` function parsing Open Graph (`og:title`, `og:image`, `og:url`, `product:price:*`) and JSON-LD `schema.org/Product`. Must run server-side (CORS blocks client fetches on web). Follow redirects (short links like `amzn.eu`), guard against SSRF (block private/loopback IPs, enforce timeout and response size limits). Known hard case: Amazon (bot protection/captcha).
  - [ ] **Domain & Application (TDD):** `ProductMetadataExtractor` port in domain + use case returning a draft `AddWishlistItemInput`; infrastructure adapter calling the function. Unit tests with fixture HTML.
  - [ ] **Image Persistence:** Download the product image and re-upload it to the Storage bucket instead of hotlinking (external URLs may expire or block hotlinking).
  - [ ] **UI — "Paste Link" field:** In the create-item form, paste a URL to autofill fields; the user always reviews/edits before saving. Optionally detect a URL in the clipboard (`expo-clipboard`) and offer to use it. Works on web, Android and iOS without native code.
  - [ ] **Android Share Intent:** Receive `ACTION_SEND` (`text/plain`) from other apps (e.g. via `expo-share-intent` config plugin) and open the create-item flow with the URL prefilled. Check whether the committed `android/` folder needs `expo prebuild` or manual `AndroidManifest.xml` changes.
  - [ ] **iOS Share Extension:** Native share extension target (App Groups, signing via EAS). Highest effort — only once there are iOS users.
  - [ ] **Web Share Target (optional):** `share_target` in the PWA manifest (Chrome Android, installed PWA only).
- [ ] **Square Image Cropping (all uploads):** Let the user crop every uploaded photo (item images **and** the avatar) to a forced 1:1 square while choosing the crop's size and position (classic avatar mechanic: drag + pinch/zoom). Must live in the shared upload pipeline (`useImagePickerAndUpload` → `prepareImageForUpload()`: pick → **crop** → resize → upload), not in individual forms.
  - [ ] **Cross-platform cropper:** `allowsEditing` + `aspect: [1, 1]` only gives this on Android native; iOS uses a fixed square and web ignores it entirely. Build a custom cropper (`react-native-gesture-handler` + `reanimated`, already installed) or evaluate a library; apply the crop with `expo-image-manipulator` (already used for resizing). Requires an ADR (UX + library choice) extending ADR 031.
  - [ ] **Replace native editors:** Drop `allowsEditing` from the picker calls once the shared cropper exists, so every platform behaves the same.
- [ ] **History:** `GetGiftingHistory` Use Case (Purchases only for MVP).
- [ ] **UI:** User Profile & "My Gifting" Dashboard.
- [ ] **UI:** Micro-animations for enhanced user experience.
- [ ] **Pruning Alerts**: Implement Appwrite Function (DB Trigger) to notify users when a transaction status changes to `CANCELLED_BY_OWNER`.
- [ ] **Advanced Transactional Atomicity**: Implement Appwrite Functions to handle complex multi-entity updates (e.g., Stock + Transaction + Wishlist Version) atomically on the server.
- [ ] **Appwrite Realtime:** Setup listener for stock level changes (Sync UI). Replaces the post-purchase polling of [ADR 032](adr/032-optimistic-item-sync-after-purchase.md) and also shows other guests' purchases live.

- [ ] **Reservations System**: Full implementation of the "soft lock" flow.
  - [ ] `ReserveItem` use case integration.
  - [ ] `Confirm/Cancel` reservation UI and logic.
  - [ ] Smart Consumption (FIFO) for multiple reservations (ADR 024).
  - [ ] **Update the legal texts (ADR 037):** the legal notice says reserving is "coming soon", and the privacy policy only mentions purchases. Describe reservations (data, who sees them, retention) in `legal.documents.*` (`en` and `es`) and bump `LEGAL_LAST_UPDATED`.
- [ ] **Private Wishlists**: Let owners choose `Visibility.PRIVATE` (only the owner can see the wishlist). The domain already supports it; the UI always creates `LINK` wishlists.
  - [ ] **Update the legal texts (ADR 037):** the privacy policy says private wishlists are "coming soon". Update the "Who can see your content" section (`en` and `es`) and bump `LEGAL_LAST_UPDATED`.
- [ ] **In-App Account Deletion**: `delete-account` Appwrite Function (caller identified by `x-appwrite-user-id`) deleting the Auth user, profile, wishlists, items and Storage images; cancel open reservations and unlink purchases made in other people's wishlists (ADR 017). "Delete account" in the account menu, with confirmation.
  - [ ] **Update the legal texts (ADR 037):** the privacy policy says deletion is requested by email. Explain the in-app option and bump `LEGAL_LAST_UPDATED`.
- [ ] **Selective Pruning**: Implement logic to preserve reservations when reducing total quantity (replaces ADR 019).
- [ ] **Advanced Notifications**: Implement real-time alerts for reservation cancellations (pruning, expiration).
- [ ] **Transaction Data Sync**: Implement an Appwrite Function (DB Trigger) to synchronize denormalized fields and resolve data staleness (ADR 021).
  - **Triggers**: `WishlistItem` metadata updates or `Profile` username changes.
  - **Sync Rules**:
    - `ownerUsername`: Always synchronized across all transactions (informative).
    - `itemName`, `itemPrice`, `itemCurrency`, `itemDescription`, `itemImageUrl`:
      - **Sync-able**: Only for transactions in `RESERVED` status.
      - **Immutable**: Frozen for `PURCHASED` status to preserve audit/financial integrity of the purchase.
  - **Operational Strategy**: Use paginated background processing with exponential backoff and idempotent retries to handle items with large transaction volumes (popular items).
- [ ] **TDD - History:** `GetGiftingHistory` (Purchases only for MVP).
- [ ] User Profile & "My Gifting" Dashboard.
