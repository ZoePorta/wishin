import { describe, it, expect } from "vitest";
import {
  LEGAL_DOCUMENTS,
  LEGAL_SECTIONS,
  isLegalDocument,
  legalDocumentPath,
} from "./legal-documents";
import { resources, SUPPORTED_LANGUAGES } from "../../i18n/resources";

describe("isLegalDocument", () => {
  it.each(LEGAL_DOCUMENTS)("should accept %s", (doc) => {
    expect(isLegalDocument(doc)).toBe(true);
  });

  it.each([undefined, "", "terms", "../privacy", "PRIVACY"])(
    "should reject %s",
    (value) => {
      expect(isLegalDocument(value)).toBe(false);
    },
  );
});

describe("legalDocumentPath", () => {
  it("should build the in-app route of each document", () => {
    expect(legalDocumentPath("legal-notice")).toBe("/legal/legal-notice");
    expect(legalDocumentPath("privacy")).toBe("/legal/privacy");
    expect(legalDocumentPath("cookies")).toBe("/legal/cookies");
  });
});

describe("legal translations", () => {
  it.each(SUPPORTED_LANGUAGES)(
    "%s should translate every section of every document",
    (lng) => {
      const legal = resources[lng].translation.legal;
      for (const doc of LEGAL_DOCUMENTS) {
        const sections: Record<string, { title: string; body: string }> =
          legal.documents[doc].sections;
        expect(Object.keys(sections).sort(), doc).toEqual(
          [...LEGAL_SECTIONS[doc]].sort(),
        );
      }
    },
  );
});
