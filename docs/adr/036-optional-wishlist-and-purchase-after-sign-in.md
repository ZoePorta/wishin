# ADR 036: Optional Wishlist and Purchase After Sign-In

**Status:** Accepted  
**Date:** 2026-12-08  
**Related:** [ADR 027](./027-defer-anonymous-session-creation.md)

## Context

Two parts of the app assumed that people register to create a wishlist:

1. **The dashboard required a wishlist.** A registered user without one saw only the "Create Your Wishlist" form, with no way around it. The assumption was that registering without creating a list made no sense.
2. **Signing in from a purchase lost the purchase.** When a visitor taps "got it!" without a session, the modal from ADR 027 offers to sign in or continue as a guest. After signing in:
   - With email/password (and Google on native), the user stayed on the wishlist, but nothing was marked: they had to tap "got it!" again, without being told.
   - With Google on web, the page leaves the app for Google and comes back to `/`, which sends registered users to the dashboard. The user lost the wishlist they were looking at and landed on the mandatory form from point 1.

But the app itself suggests registering when someone marks a gift as purchased, so some people register with no intention (at least not yet) of creating their own wishlist: they only came to **give** a gift. For them, the mandatory form was a barrier, and the web Google flow sent them somewhere unrelated to what they were doing.

This happened with a real user: while testing Google sign-in on an iPhone, they were shown the creation form right after registering and reported it as poor UX.

## Decision

### 1. A wishlist is optional

The dashboard always shows the profile (avatar and username, both editable). Where the wishlist would be, users without one see a card that says they don't have one yet, mentions that Wishin can also be used only to mark gifts on other people's lists, and offers a **"Create my wishlist"** button.

The button opens the creation form in a modal, like "Edit Wishlist", instead of showing the form inline: an inline form would again look like a required step. The item actions (add, share, edit) only appear once a wishlist exists.

### 2. Signing in from a purchase completes the purchase

When the user signs in from the purchase modal, the item is marked as purchased automatically, and the user always ends up on that wishlist. The confirmation says so explicitly ("You're signed in, and we've marked 1 x {item} as purchased") and keeps the usual undo action, so the automatic purchase is never a surprise and is easy to revert.

The purchase is checked again once the session exists, and the user is told why if nothing was marked:

- They signed in as the **owner** of the wishlist: owners can't purchase their own items.
- The item is **no longer available** (purchased or reserved by someone else meanwhile).

How the purchase survives sign-in depends on the flow:

- **Email/password, and Google on native**: the user never leaves the screen. `AuthModal` calls `onAuthenticated` after a successful sign-in, and the item card completes the purchase once the registered session is ready.
- **Google on web**: the app is reloaded, so no screen state survives. Right before leaving for Google, `AuthModal` calls `onBeforeRedirect`, and the card saves `{ wishlistId, itemId }` in `sessionStorage` (`src/utils/pending-purchase.ts`). On return, `/` sends the user to that wishlist instead of the dashboard, and the wishlist screen takes the saved purchase and hands it to the item's card.

The saved purchase is kept on a short leash, so it can never mark something the user no longer expects:

- It expires after **15 minutes**.
- It is **taken once**: reading it to complete the purchase removes it.
- It is **removed when Google sign-in fails**, is cancelled, or is abandoned (e.g. with the browser's Back button): it only counts if the first session resolved after it is a registered one (a session left indeterminate by a failed refresh keeps it until it resolves), and it is discarded when the browser restores the page from its back-forward cache (`pageshow` with `persisted`), where nothing reloads to notice. It is also removed when an email sign-in or registration starts, which never uses it. So a later, unrelated sign-in does not complete it.
- Its ids are validated before building the route, so a tampered value cannot redirect elsewhere.
- If storage is blocked, nothing is saved: the user is simply not taken back, as before.

We considered keeping the user on the wishlist but asking them to tap "got it!" again. It is simpler, but the user just said they bought the item, and having to repeat it after signing in is easy to miss; marking it with a clear message and an undo is more intuitive.

## Consequences

- **Positive**:
  - People can register only to give gifts, without being pushed to create a wishlist.
  - Signing in from a purchase always returns to the wishlist and finishes what the user started, in every sign-in flow.
- **Negative**:
  - A purchase is made without a second tap. The explicit message and the undo action mitigate this, and the owner and availability checks keep it from failing silently.
  - On web, the purchase depends on `sessionStorage` across the Google redirect. Blocked storage or a sign-in longer than 15 minutes falls back to the dashboard without marking anything.
  - On the return from Google, the wishlist screen renders every item at once (instead of the first page of the list), so the target item's card is mounted. Wishlists are small, so this is negligible.
