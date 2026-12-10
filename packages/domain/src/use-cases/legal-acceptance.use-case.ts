import type { LegalAcceptanceRepository } from "../repositories/legal-acceptance.repository";
import { InvalidAttributeError } from "../errors/domain-errors";

/** Versions are the ISO date of the texts, so they sort chronologically as strings. */
const VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a legal texts version.
 *
 * @param version - The version to check.
 * @throws {InvalidAttributeError} If it is not an ISO date (`YYYY-MM-DD`).
 */
function assertValidVersion(version: string): void {
  if (!VERSION_PATTERN.test(version)) {
    throw new InvalidAttributeError(
      `Invalid legal terms version "${version}": expected YYYY-MM-DD`,
    );
  }
}

/**
 * Tells whether the signed-in member has accepted the legal terms (ADR 037).
 *
 * Business invariant: a member must accept the legal notice and privacy policy, and confirm
 * the minimum age, before using Wishin. Accepting a version also covers every older one, so
 * texts only need to be accepted again when `requiredVersion` is raised.
 */
export class HasAcceptedLegalTermsUseCase {
  /**
   * @param repository - Where acceptances are stored.
   */
  constructor(private readonly repository: LegalAcceptanceRepository) {}

  /**
   * Executes the use case.
   *
   * @param input - `requiredVersion`: the oldest version that is still valid (`YYYY-MM-DD`).
   * @returns A Promise resolving to whether the member accepted that version or a later one.
   * @throws {InvalidAttributeError} If `requiredVersion` is malformed.
   * @throws {Error} If the acceptance cannot be read.
   */
  async execute(input: { requiredVersion: string }): Promise<boolean> {
    assertValidVersion(input.requiredVersion);
    const record = await this.repository.findForCurrentUser();
    return (
      record !== null &&
      VERSION_PATTERN.test(record.version) &&
      record.version >= input.requiredVersion
    );
  }
}

/**
 * Records that the signed-in member accepted the legal terms and confirmed the minimum age
 * (ADR 037). Only call it after an explicit action of the member, such as ticking the boxes:
 * acceptance is never inferred.
 */
export class AcceptLegalTermsUseCase {
  /**
   * @param repository - Where acceptances are stored.
   * @param now - Clock, injectable for tests.
   */
  constructor(
    private readonly repository: LegalAcceptanceRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * Executes the use case.
   *
   * @param input - `version`: the version of the texts the member accepted (`YYYY-MM-DD`).
   * @returns A Promise that resolves once the acceptance is saved.
   * @throws {InvalidAttributeError} If `version` is malformed.
   * @throws {Error} If no member is signed in or the acceptance cannot be saved.
   */
  async execute(input: { version: string }): Promise<void> {
    assertValidVersion(input.version);
    await this.repository.saveForCurrentUser({
      version: input.version,
      acceptedAt: this.now(),
    });
  }
}
