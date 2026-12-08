import {
  UploadImageUseCase,
  GetImagePreviewUseCase,
  type FileData,
  type StorageRepository,
} from "@wishin/domain";
import {
  assertIsImage,
  prepareImageForUpload,
  releasePreparedImage,
  type PickedImage,
  type PrepareImageOptions,
} from "./image-processing";
import {
  ImageUploadError,
  type UploadErrorDetails,
  type UploadStep,
} from "./upload-errors";

/**
 * The upload pipeline shared by every image upload (ADR 031): prepare → measure → upload →
 * preview. Each step's failure is wrapped in an {@link ImageUploadError} that records the step and
 * non-identifying image details, so reports say exactly where it broke (ADR 034).
 */

/**
 * Resolves file metadata for an image, measuring its size with `fetch` when unknown.
 *
 * @param image - The prepared image.
 * @returns File data with size, URI, file name and MIME type.
 * @throws {Error} If the size cannot be determined (the fetch error, if any, is the `cause`).
 */
async function resolveFileData(image: PickedImage): Promise<FileData> {
  let fileSize = image.fileSize;
  let fetchError: unknown;

  if (!fileSize) {
    try {
      const response = await fetch(image.uri);
      const blob = await response.blob();
      fileSize = blob.size;
    } catch (err) {
      fetchError = err;
    }
  }

  if (!fileSize) {
    throw new Error("Could not determine image size.", { cause: fetchError });
  }

  return {
    uri: image.uri,
    filename: image.fileName ?? image.uri.split("/").pop() ?? "image.jpg",
    mimeType: image.mimeType ?? "image/jpeg",
    size: fileSize,
  };
}

/**
 * The file extension of a name, lowercased, without the rest of the name (which may be personal).
 *
 * @param fileName - The file name.
 * @returns The extension, or undefined if there is none.
 */
function extensionOf(fileName: string | null | undefined): string | undefined {
  const match = fileName ? /\.([a-z0-9]{1,8})$/i.exec(fileName) : null;
  return match ? match[1].toLowerCase() : undefined;
}

/**
 * Prepares (resizes/re-encodes), uploads and previews a picked image, releasing the temporary
 * prepared image afterwards.
 *
 * @param image - The picked image.
 * @param storageRepository - The storage repository.
 * @param isCurrent - Whether the request is still the latest one.
 * @param options - Platform-dependent processing options.
 * @returns The preview URL, or null if the request became stale.
 * @throws {NotAnImageError} If the file is not an image (before any work is done).
 * @throws {ImageUploadError} If a pipeline step fails; `step` says which and `cause` why.
 */
export async function prepareAndUpload(
  image: PickedImage,
  storageRepository: StorageRepository,
  isCurrent: () => boolean,
  options: PrepareImageOptions = {},
): Promise<string | null> {
  assertIsImage(image);

  const details: UploadErrorDetails = {
    mimeType: image.mimeType,
    fileSize: image.fileSize,
    width: image.width,
    height: image.height,
    extension: extensionOf(image.fileName),
  };
  let step: UploadStep = "prepare";
  let prepared: PickedImage | undefined;

  try {
    prepared = await prepareImageForUpload(image, options);
    Object.assign(details, {
      preparedMimeType: prepared.mimeType,
      preparedSize: prepared.fileSize,
      preparedWidth: prepared.width,
      preparedHeight: prepared.height,
      processed: prepared.uri !== image.uri,
    });
    if (!isCurrent()) return null;

    step = "measure";
    const fileData = await resolveFileData(prepared);
    details.preparedSize = fileData.size;
    if (!isCurrent()) return null;

    step = "upload";
    const fileId = await new UploadImageUseCase(storageRepository).execute(
      fileData,
    );

    step = "preview";
    const previewUrl = await new GetImagePreviewUseCase(
      storageRepository,
    ).execute(fileId);
    return isCurrent() ? previewUrl : null;
  } catch (err) {
    throw new ImageUploadError(step, err, details);
  } finally {
    if (prepared) releasePreparedImage(prepared, image);
  }
}
