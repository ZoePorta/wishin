/**
 * Catalogue of Wishin's legal documents (ADR 037).
 *
 * The texts live in the translations (`legal.documents.<doc>`); this module fixes which
 * documents exist, the order of their sections and the owner's details they interpolate.
 */

/** Route segments of the legal documents, served at `/legal/<doc>`. */
export const LEGAL_DOCUMENTS = ["legal-notice", "privacy", "cookies"] as const;

/** A legal document, identified by its route segment. */
export type LegalDocument = (typeof LEGAL_DOCUMENTS)[number];

/**
 * Sections of each document, in reading order. Each one needs a `title` and a `body` under
 * `legal.documents.<doc>.sections.<section>` in every locale.
 */
export const LEGAL_SECTIONS = {
  "legal-notice": ["owner", "purpose", "terms", "liability", "law"],
  privacy: [
    "controller",
    "data",
    "visibility",
    "purposes",
    "recipients",
    "retention",
    "rights",
    "minors",
    "security",
    "changes",
  ],
  cookies: ["what", "used", "thirdParties", "manage"],
} as const satisfies Record<LegalDocument, readonly string[]>;

/**
 * Data controller and owner of the site. Not translated: published as-is in every language.
 * Interpolated into the texts as `{{ownerName}}` and `{{contactEmail}}`.
 */
export const LEGAL_OWNER = {
  name: "Zoe Porta García",
  email: "wishin@zoecodes.me",
} as const;

/** Date the texts were last changed (ISO 8601). Update it with every change to their content. */
export const LEGAL_LAST_UPDATED = "2026-12-10";

/**
 * Oldest accepted version that is still valid (`YYYY-MM-DD`). Members who accepted an older
 * version, or none, are asked to accept again. Raise it to `LEGAL_LAST_UPDATED` only when a
 * change needs everyone's new acceptance; small fixes just update `LEGAL_LAST_UPDATED`.
 */
export const LEGAL_ACCEPTANCE_VERSION = "2026-12-10";

/**
 * Type guard for route params and other untrusted input.
 *
 * @param value - The value to check, e.g. the `doc` route param.
 * @returns {boolean} Whether `value` names a legal document.
 */
export function isLegalDocument(value: unknown): value is LegalDocument {
  return (
    typeof value === "string" &&
    (LEGAL_DOCUMENTS as readonly string[]).includes(value)
  );
}

/**
 * In-app route of a legal document.
 *
 * @param doc - The document.
 * @returns {string} The path, e.g. `/legal/privacy`.
 */
export function legalDocumentPath(
  doc: LegalDocument,
): `/legal/${LegalDocument}` {
  return `/legal/${doc}`;
}
