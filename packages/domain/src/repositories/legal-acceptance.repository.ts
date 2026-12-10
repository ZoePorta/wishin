/**
 * Proof that a member accepted the legal terms (legal notice and privacy policy) and confirmed
 * the minimum age (ADR 037).
 */
export interface LegalAcceptanceRecord {
  /** Version of the legal texts accepted (ISO date, `YYYY-MM-DD`). */
  version: string;
  /** When the member accepted them. */
  acceptedAt: Date;
}

/**
 * Stores the legal acceptance of the member signed in in the current session.
 */
export interface LegalAcceptanceRepository {
  /**
   * Reads the current member's acceptance.
   *
   * @returns A Promise resolving to the record, or `null` if the member never accepted or no
   * member is signed in.
   * @throws {Error} If the record cannot be read (e.g. network error).
   */
  findForCurrentUser(): Promise<LegalAcceptanceRecord | null>;

  /**
   * Reads when a member's account was created, to tell a sign-up from a sign-in into an
   * existing account.
   *
   * @param memberId - The member to look up.
   * @returns A Promise resolving to the creation date, or `null` if that member is not the one
   * signed in.
   * @throws {Error} If the account cannot be read (e.g. network error).
   */
  findRegisteredAt(memberId: string): Promise<Date | null>;

  /**
   * Saves a member's acceptance, replacing any previous one. Writes only if that member is the
   * one signed in: a session switched meanwhile (e.g. from another tab) must never receive an
   * acceptance its member didn't give.
   *
   * @param memberId - The member who accepted.
   * @param record - The acceptance to save.
   * @returns A Promise that resolves once it is saved.
   * @throws {InvalidOperationError} If no member, or another member, is signed in.
   * @throws {Error} If the record cannot be saved.
   */
  saveForMember(memberId: string, record: LegalAcceptanceRecord): Promise<void>;
}
