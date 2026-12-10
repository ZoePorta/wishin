/** What {@link resolveLegalAcceptance} needs. */
export interface LegalAcceptanceFlowDependencies {
  /** Oldest accepted version that is still valid (`YYYY-MM-DD`). */
  requiredVersion: string;
  /** Whether the signed-in member already accepted `requiredVersion` or a later one. */
  hasAccepted: () => Promise<boolean>;
  /**
   * Takes the version accepted in the sign-up form, if any and only if it was given by the
   * signed-in member (see pending-legal-acceptance.ts).
   */
  takePending: () => Promise<string | null>;
  /** Records the acceptance of a version on the member's account. */
  accept: (version: string) => Promise<void>;
}

/**
 * Decides whether the signed-in member must be asked to accept the legal terms (ADR 037).
 *
 * A member who ticked the boxes while signing up is not asked again: that acceptance is
 * recorded now that the account exists. If recording it fails, the member is asked, since
 * asking twice is better than not having the acceptance.
 *
 * @param deps - The checks and operations to use.
 * @returns `"accepted"` or `"needs-acceptance"`.
 * @throws {Error} If `hasAccepted` fails; the caller decides whether to block the member.
 */
export async function resolveLegalAcceptance(
  deps: LegalAcceptanceFlowDependencies,
): Promise<"accepted" | "needs-acceptance"> {
  if (await deps.hasAccepted()) return "accepted";

  // We already know the member must accept: if the sign-up acceptance can't be checked, ask.
  const pending = await deps.takePending().catch(() => null);
  if (pending === null || pending < deps.requiredVersion) {
    return "needs-acceptance";
  }

  try {
    await deps.accept(pending);
    return "accepted";
  } catch {
    return "needs-acceptance";
  }
}
