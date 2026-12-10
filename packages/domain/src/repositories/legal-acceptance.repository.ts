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
   * Saves the current member's acceptance, replacing any previous one.
   *
   * @param record - The acceptance to save.
   * @returns A Promise that resolves once it is saved.
   * @throws {Error} If no member is signed in or the record cannot be saved.
   */
  saveForCurrentUser(record: LegalAcceptanceRecord): Promise<void>;
}
