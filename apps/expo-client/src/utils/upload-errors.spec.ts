import { describe, it, expect, vi } from "vitest";
import { PersistenceError, ValidationError } from "@wishin/domain";

vi.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: vi.fn() },
  SaveFormat: { JPEG: "jpeg", PNG: "png" },
}));

import { NotAnImageError } from "./image-processing";
import {
  ImageUploadError,
  UPLOAD_ERROR_KEYS,
  buildUploadErrorAlert,
  buildUploadErrorReport,
  classifyUploadError,
  createReferenceCode,
  isPlatformFault,
  shouldReportUploadError,
  type UploadErrorKind,
} from "./upload-errors";

/** Mimics react-native-appwrite's AppwriteException (code + type). */
function appwriteError(code: number, type = "", message = "Appwrite error") {
  return Object.assign(new Error(message), {
    name: "AppwriteException",
    code,
    type,
  });
}

/** Wraps a cause the way AppwriteStorageRepository and the upload hook do. */
function wrapped(cause: unknown) {
  return new ImageUploadError(
    "upload",
    new PersistenceError("Failed to upload file", { cause }),
    {
      mimeType: "image/jpeg",
    },
  );
}

describe("upload-errors", () => {
  describe("classifyUploadError", () => {
    it("recognizes files that are not images", () => {
      expect(classifyUploadError(new NotAnImageError("video/mp4"))).toBe(
        "notAnImage",
      );
      expect(
        classifyUploadError(new Error("Unsupported file type: text/markdown.")),
      ).toBe("notAnImage");
    });

    it("treats any failure while the device is offline as offline", () => {
      expect(
        classifyUploadError(wrapped(appwriteError(500)), { isOnline: false }),
      ).toBe("offline");
    });

    it("recognizes network failures through the cause chain", () => {
      expect(
        classifyUploadError(wrapped(new TypeError("Failed to fetch"))),
      ).toBe("offline");
      expect(
        classifyUploadError(wrapped(new TypeError("Network request failed"))),
      ).toBe("offline");
    });

    it("recognizes a missing or expired session", () => {
      expect(
        classifyUploadError(
          new ImageUploadError(
            "upload",
            new PersistenceError(
              "Unauthorized: No active session for file upload",
            ),
          ),
        ),
      ).toBe("sessionExpired");
      expect(
        classifyUploadError(wrapped(appwriteError(401, "user_unauthorized"))),
      ).toBe("sessionExpired");
    });

    it("recognizes files rejected by storage for their size", () => {
      expect(
        classifyUploadError(
          wrapped(appwriteError(400, "storage_invalid_file_size")),
        ),
      ).toBe("tooLarge");
      expect(classifyUploadError(wrapped(appwriteError(413)))).toBe("tooLarge");
    });

    it("recognizes files rejected by storage for their format", () => {
      expect(
        classifyUploadError(
          wrapped(appwriteError(400, "storage_file_type_unsupported")),
        ),
      ).toBe("unsupportedFormat");
      expect(
        classifyUploadError(
          wrapped(appwriteError(400, "storage_invalid_file")),
        ),
      ).toBe("unsupportedFormat");
    });

    it("recognizes files rejected by the upload use case", () => {
      expect(
        classifyUploadError(
          new ImageUploadError(
            "upload",
            new ValidationError("File size exceeds the maximum limit of 10MB."),
          ),
        ),
      ).toBe("tooLarge");
      expect(
        classifyUploadError(
          new ImageUploadError(
            "upload",
            new ValidationError("Invalid file type. Only images are allowed."),
          ),
        ),
      ).toBe("unsupportedFormat");
    });

    it("recognizes server failures", () => {
      expect(classifyUploadError(wrapped(appwriteError(503)))).toBe("server");
    });

    it("falls back to unknown", () => {
      expect(classifyUploadError(wrapped(new Error("Something odd")))).toBe(
        "unknown",
      );
      expect(classifyUploadError("not even an error")).toBe("unknown");
    });

    it("does not loop on circular causes", () => {
      const a = new Error("a");
      const b = new Error("b", { cause: a });
      (a as { cause?: unknown }).cause = b;

      expect(classifyUploadError(a)).toBe("unknown");
    });
  });

  describe("ImageUploadError", () => {
    it("keeps the failed step, the cause and the image details", () => {
      const cause = new Error("boom");
      const error = new ImageUploadError("prepare", cause, {
        mimeType: "image/png",
        width: 10,
      });

      expect(error.step).toBe("prepare");
      expect(error.cause).toBe(cause);
      expect(error.details).toEqual({ mimeType: "image/png", width: 10 });
      expect(error.message).toContain("prepare");
      expect(error.message).toContain("boom");
    });
  });

  describe("fault and reporting", () => {
    it("blames the platform only for server and unknown failures", () => {
      const ours: UploadErrorKind[] = ["server", "unknown"];
      for (const kind of Object.keys(UPLOAD_ERROR_KEYS) as UploadErrorKind[]) {
        expect(isPlatformFault(kind)).toBe(ours.includes(kind));
      }
    });

    it("reports everything except a wrong file or a lost connection", () => {
      expect(shouldReportUploadError("notAnImage")).toBe(false);
      expect(shouldReportUploadError("offline")).toBe(false);
      for (const kind of [
        "sessionExpired",
        "tooLarge",
        "unsupportedFormat",
        "server",
        "unknown",
      ] as const) {
        expect(shouldReportUploadError(kind)).toBe(true);
      }
    });
  });

  describe("buildUploadErrorReport", () => {
    it("includes the step, the image details and searchable tags", () => {
      const error = new ImageUploadError("upload", new Error("x"), {
        mimeType: "image/jpeg",
        fileSize: 612_000,
      });

      expect(buildUploadErrorReport(error, "unknown", "AB23CD", "web")).toEqual(
        {
          extra: {
            kind: "unknown",
            platform: "web",
            step: "upload",
            mimeType: "image/jpeg",
            fileSize: 612_000,
          },
          tags: {
            flow: "image_upload",
            reference: "AB23CD",
            upload_error: "unknown",
            upload_step: "upload",
          },
        },
      );
    });

    it("works for errors that did not come from the pipeline", () => {
      expect(
        buildUploadErrorReport(
          new Error("picker"),
          "unknown",
          "AB23CD",
          "android",
        ),
      ).toEqual({
        extra: { kind: "unknown", platform: "android" },
        tags: {
          flow: "image_upload",
          reference: "AB23CD",
          upload_error: "unknown",
        },
      });
    });
  });

  describe("createReferenceCode", () => {
    it("creates short codes that are easy to read aloud", () => {
      const code = createReferenceCode();

      expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
      expect(createReferenceCode()).not.toBe(code);
    });
  });

  describe("buildUploadErrorAlert", () => {
    const t = (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key;

    it("translates the title and message for the kind", () => {
      expect(buildUploadErrorAlert("offline", t)).toEqual({
        title: UPLOAD_ERROR_KEYS.offline.title,
        message: UPLOAD_ERROR_KEYS.offline.message,
      });
    });

    it("appends the reference code when there is one", () => {
      const alert = buildUploadErrorAlert("unknown", t, "AB23CD");

      expect(alert.message).toBe(
        `${UPLOAD_ERROR_KEYS.unknown.message}\n\nimageUploadErrors.reference:{"reference":"AB23CD"}`,
      );
    });
  });
});
