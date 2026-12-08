import type { TFunction } from "i18next";
import { isNotAnImageError } from "./image-processing";

/**
 * Explaining image upload failures to the user (ADR 034).
 *
 * The user must always be able to tell whether they can fix the problem (wrong file, no
 * connection, expired session) or whether it is the platform's fault. Failures worth
 * investigating are reported to Sentry with a short reference code shown in the alert.
 */

/**
 * Why an image upload failed, from the user's point of view.
 * Language-agnostic: UI state never depends on translated text.
 */
export type UploadErrorKind =
  | "notAnImage"
  | "offline"
  | "sessionExpired"
  | "tooLarge"
  | "unsupportedFormat"
  | "server"
  | "unknown";

/**
 * Stage of the upload pipeline (pick → prepare → measure → upload → preview) that failed.
 */
export type UploadStep = "prepare" | "measure" | "upload" | "preview";

/**
 * Non-identifying details about the image, attached to error reports.
 * The file name is never included; only its extension.
 */
export interface UploadErrorDetails {
  mimeType?: string;
  fileSize?: number;
  width?: number;
  height?: number;
  extension?: string;
  [key: string]: string | number | boolean | undefined;
}

/**
 * Wraps a failure in the upload pipeline with the step where it happened and image details,
 * so a report says exactly where it broke. The original error is kept as `cause`.
 */
export class ImageUploadError extends Error {
  /**
   * @param step - The pipeline step that failed.
   * @param cause - The original error.
   * @param details - Non-identifying details about the image.
   */
  constructor(
    readonly step: UploadStep,
    cause: unknown,
    readonly details: UploadErrorDetails = {},
  ) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`Image upload failed at "${step}": ${reason}`);
    this.name = "ImageUploadError";
    this.cause = cause;
  }
}

/**
 * Translation keys (title and message) for each kind of failure.
 */
export const UPLOAD_ERROR_KEYS = {
  notAnImage: {
    // Shared with ImagePickerField, which rejects non-images before uploading.
    title: "imagePicker.notAnImageTitle",
    message: "imagePicker.notAnImageMessage",
  },
  offline: {
    title: "imageUploadErrors.offlineTitle",
    message: "imageUploadErrors.offlineMessage",
  },
  sessionExpired: {
    title: "imageUploadErrors.sessionExpiredTitle",
    message: "imageUploadErrors.sessionExpiredMessage",
  },
  tooLarge: {
    title: "imageUploadErrors.tooLargeTitle",
    message: "imageUploadErrors.tooLargeMessage",
  },
  unsupportedFormat: {
    title: "imageUploadErrors.unsupportedFormatTitle",
    message: "imageUploadErrors.unsupportedFormatMessage",
  },
  server: {
    title: "imageUploadErrors.serverTitle",
    message: "imageUploadErrors.serverMessage",
  },
  unknown: {
    title: "imageUploadErrors.unknownTitle",
    message: "imageUploadErrors.unknownMessage",
  },
} as const satisfies Record<
  UploadErrorKind,
  { title: string; message: string }
>;

/** Shape of an Appwrite SDK error (`AppwriteException`), matched structurally. */
interface AppwriteLikeError {
  code: number;
  type: string;
}

const isAppwriteLike = (value: unknown): value is AppwriteLikeError =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { code?: unknown }).code === "number" &&
  typeof (value as { type?: unknown }).type === "string";

/**
 * Lists an error and its causes, outermost first. Stops at cycles and after a few levels.
 *
 * @param err - Any thrown value.
 * @returns The error chain.
 */
function causeChain(err: unknown): unknown[] {
  const chain: unknown[] = [];
  let current: unknown = err;
  while (current !== undefined && current !== null && chain.length < 8) {
    if (chain.includes(current)) break;
    chain.push(current);
    current = current instanceof Error ? current.cause : undefined;
  }
  return chain;
}

const isNetworkFailure = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes("failed to fetch") ||
    message.includes("network request failed") ||
    message.includes("networkerror") ||
    // Safari's fetch error; compared exactly, since "upload failed" contains it.
    message === "load failed"
  );
};

/**
 * Classifies an upload failure by inspecting the error and its causes.
 *
 * @param err - The error thrown while picking, preparing or uploading.
 * @param options - `isOnline`: the device's connectivity (`navigator.onLine` on web); when false,
 *   any failure is reported as `offline`.
 * @returns The kind of failure.
 */
export function classifyUploadError(
  err: unknown,
  options: { isOnline?: boolean } = {},
): UploadErrorKind {
  const chain = causeChain(err);

  if (chain.some(isNotAnImageError)) return "notAnImage";
  if (options.isOnline === false || chain.some(isNetworkFailure)) {
    return "offline";
  }

  for (const error of chain) {
    if (error instanceof Error) {
      if (/no active session/i.test(error.message)) return "sessionExpired";
      // UploadImageUseCase's own validation (ValidationError).
      if (/file size exceeds/i.test(error.message)) return "tooLarge";
      if (/invalid file type/i.test(error.message)) return "unsupportedFormat";
    }
    if (!isAppwriteLike(error)) continue;
    if (error.code === 401) return "sessionExpired";
    if (error.code === 413 || error.type === "storage_invalid_file_size") {
      return "tooLarge";
    }
    if (
      error.type === "storage_file_type_unsupported" ||
      error.type === "storage_invalid_file"
    ) {
      return "unsupportedFormat";
    }
    if (error.code >= 500) return "server";
  }
  return "unknown";
}

/**
 * Whether the failure is the platform's fault rather than something the user can fix.
 * The UI says so explicitly, so users don't wonder whether they did something wrong.
 *
 * @param kind - The kind of failure.
 * @returns True for server and unknown failures.
 */
export const isPlatformFault = (kind: UploadErrorKind): boolean =>
  kind === "server" || kind === "unknown";

/**
 * Whether the failure should be reported to Sentry. A file that is not an image or a lost
 * connection are expected and say nothing about the app; everything else (including storage
 * rejections, which image normalization should prevent) is worth investigating.
 *
 * @param kind - The kind of failure.
 * @returns True if it should be reported.
 */
export const shouldReportUploadError = (kind: UploadErrorKind): boolean =>
  kind !== "notAnImage" && kind !== "offline";

/**
 * Builds the Sentry payload for an upload failure: the failed step and image details as extra
 * context, and the flow (`image_upload`), reference code, kind and step as searchable tags.
 *
 * @param err - The error thrown by the upload flow.
 * @param kind - Its classification.
 * @param reference - The reference code shown to the user.
 * @param platform - `Platform.OS`.
 * @returns The `extra` and `tags` for `reportError`.
 */
export function buildUploadErrorReport(
  err: unknown,
  kind: UploadErrorKind,
  reference: string,
  platform: string,
): { extra: Record<string, unknown>; tags: Record<string, string> } {
  const extra: Record<string, unknown> = { kind, platform };
  const tags: Record<string, string> = {
    flow: "image_upload",
    reference,
    upload_error: kind,
  };
  if (err instanceof ImageUploadError) {
    Object.assign(extra, { step: err.step, ...err.details });
    tags.upload_step = err.step;
  }
  return { extra, tags };
}

/** No 0/O, 1/I/L: codes are read out loud or typed from a screenshot. */
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * Creates a short reference code for a reported error. It is attached to the Sentry event as
 * the `reference` tag, so `reference:AB23CD` finds the exact report. Not a secret.
 *
 * @returns A 6-character code.
 */
export function createReferenceCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code +=
      REFERENCE_ALPHABET[Math.floor(Math.random() * REFERENCE_ALPHABET.length)];
  }
  return code;
}

/**
 * Builds the translated alert for an upload failure.
 *
 * @param kind - The kind of failure.
 * @param t - Translation function.
 * @param reference - Reference code of the Sentry report, if one was sent.
 * @returns The alert title and message.
 */
export function buildUploadErrorAlert(
  kind: UploadErrorKind,
  t: TFunction | ((key: string, options?: Record<string, unknown>) => string),
  reference?: string,
): { title: string; message: string } {
  const keys = UPLOAD_ERROR_KEYS[kind];
  const message = t(keys.message);
  return {
    title: t(keys.title),
    message: reference
      ? `${message}\n\n${t("imageUploadErrors.reference", { reference })}`
      : message,
  };
}
