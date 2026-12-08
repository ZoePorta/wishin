# ADR 034: Explaining Image Upload Failures

## Status

Accepted

Amends [ADR 031](031-client-side-image-normalization.md)

## Context

ADR 031 (decision 7) made upload errors visible on every platform, but with a single generic message ("Could not upload the image. Please try again.") for any failure other than "not an image". A user who hit it uploading a gallery image from Chrome on Android could not tell whether she had done something wrong, and we could not tell what had failed: the real error stayed in her browser console.

ADR 033 added Sentry, so failures can now be reported. What was missing was knowing which step failed, telling the user whose fault it was, and linking what the user sees to the report.

## Decision

1. **Classify every failure** (`classifyUploadError`, `src/utils/upload-errors.ts`) by walking the error and its `cause` chain:
   - `notAnImage`
   - `offline` (when `navigator.onLine` is false, or on a fetch/network error)
   - `sessionExpired` (no session, or a 401)
   - `tooLarge` (Appwrite `storage_invalid_file_size`, a 413, or the use case's size limit)
   - `unsupportedFormat` (Appwrite `storage_file_type_unsupported` / `storage_invalid_file`, or the use case's type check)
   - `server` (5xx)
   - `unknown`

   Appwrite errors are matched by shape (`code` and `type`), not by class.

2. **Tell the user whose fault it is.** Each kind has its own translated title and message (`imageUploadErrors.*`). For `server` and `unknown`, the message starts with "It's not you". The other kinds tell the user what they can do.
3. **Record where it broke.** The pipeline (`prepareAndUpload`, moved to `src/utils/image-upload-pipeline.ts` so it can be tested without React) wraps any failure in an `ImageUploadError` with the step (`prepare` → `measure` → `upload` → `preview`) and non-identifying image details:
   - the original and prepared MIME type, size and dimensions;
   - whether processing fell back to the original (`processed: false`);
   - the file extension.

   The file name is never included.

4. **Report what is worth investigating.** Everything except `notAnImage` and `offline` is sent to Sentry with the details as extra context and `reference`, `upload_error` and `upload_step` as tags. Storage rejections are reported too: ADR 031's normalization should prevent them, so they point to a bug.
5. **A reference code links the user to the report.** Each report gets a 6-character code without ambiguous characters (no 0/O, 1/I/L). It is shown in the alert ("Reference code: AB23CD") and found in Sentry with `reference:AB23CD`. It identifies a report, not a person, and is not a secret.

## Consequences

- **Positive**:
  - Users know whether to retry, fix something on their side, or wait for us.
  - A user can pass on a reference code that leads to the exact event, with its step, image details, breadcrumbs and replay.
  - The pipeline steps are unit-tested.
- **Negative**:
  - Classification depends on Appwrite error `type` strings and on a few message patterns (use case validation, network errors). If those change, failures fall back to `unknown`, which is still reported.
  - The web alert is a native browser dialog, so the code cannot be copied with a tap. Users have to type it or send a screenshot.
