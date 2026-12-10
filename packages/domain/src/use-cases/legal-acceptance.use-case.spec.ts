/* eslint-disable @typescript-eslint/unbound-method */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AcceptLegalTermsUseCase,
  HasAcceptedLegalTermsUseCase,
} from "./legal-acceptance.use-case";
import type { LegalAcceptanceRepository } from "../repositories/legal-acceptance.repository";
import { InvalidAttributeError } from "../errors/domain-errors";

describe("legal acceptance use cases", () => {
  let repository: LegalAcceptanceRepository;

  beforeEach(() => {
    repository = {
      findForCurrentUser: vi.fn(),
      findRegisteredAt: vi.fn().mockResolvedValue(null),
      saveForMember: vi.fn().mockResolvedValue(undefined),
    };
  });

  describe("HasAcceptedLegalTermsUseCase", () => {
    const useCase = () => new HasAcceptedLegalTermsUseCase(repository);

    it("should be false when the member never accepted", async () => {
      vi.mocked(repository.findForCurrentUser).mockResolvedValue(null);

      await expect(
        useCase().execute({ requiredVersion: "2026-12-10" }),
      ).resolves.toBe(false);
    });

    it("should be true when the member accepted the required version", async () => {
      vi.mocked(repository.findForCurrentUser).mockResolvedValue({
        version: "2026-12-10",
        acceptedAt: new Date("2026-12-10T10:00:00Z"),
      });

      await expect(
        useCase().execute({ requiredVersion: "2026-12-10" }),
      ).resolves.toBe(true);
    });

    it("should be true when the member accepted a later version", async () => {
      vi.mocked(repository.findForCurrentUser).mockResolvedValue({
        version: "2027-03-01",
        acceptedAt: new Date("2027-03-01T10:00:00Z"),
      });

      await expect(
        useCase().execute({ requiredVersion: "2026-12-10" }),
      ).resolves.toBe(true);
    });

    it("should be false when the member accepted an older version", async () => {
      vi.mocked(repository.findForCurrentUser).mockResolvedValue({
        version: "2026-12-10",
        acceptedAt: new Date("2026-12-10T10:00:00Z"),
      });

      await expect(
        useCase().execute({ requiredVersion: "2027-03-01" }),
      ).resolves.toBe(false);
    });

    it("should reject a malformed required version", async () => {
      await expect(
        useCase().execute({ requiredVersion: "v2" }),
      ).rejects.toBeInstanceOf(InvalidAttributeError);
    });
  });

  describe("AcceptLegalTermsUseCase", () => {
    it("should save the version with the time of acceptance for that member", async () => {
      const now = new Date("2026-12-10T11:22:33Z");
      const useCase = new AcceptLegalTermsUseCase(repository, () => now);

      await useCase.execute({ memberId: "user-1", version: "2026-12-10" });

      expect(repository.saveForMember).toHaveBeenCalledWith("user-1", {
        version: "2026-12-10",
        acceptedAt: now,
      });
    });

    it("should reject a missing member without saving", async () => {
      const useCase = new AcceptLegalTermsUseCase(repository);

      await expect(
        useCase.execute({ memberId: "", version: "2026-12-10" }),
      ).rejects.toBeInstanceOf(InvalidAttributeError);
      expect(repository.saveForMember).not.toHaveBeenCalled();
    });

    it("should reject a malformed version without saving", async () => {
      const useCase = new AcceptLegalTermsUseCase(repository);

      await expect(
        useCase.execute({ memberId: "user-1", version: "" }),
      ).rejects.toBeInstanceOf(InvalidAttributeError);
      expect(repository.saveForMember).not.toHaveBeenCalled();
    });
  });
});
