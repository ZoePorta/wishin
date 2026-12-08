import { useState, useCallback, useRef } from "react";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { useTranslation } from "react-i18next";
import { DeleteImageUseCase } from "@wishin/domain";
import { useStorageRepository } from "../contexts/WishlistRepositoryContext";
import { UniversalAlert as Alert } from "../utils/Alert";
import type { PickedImage } from "../utils/image-processing";
import { prepareAndUpload } from "../utils/image-upload-pipeline";
import { isReportingEnabled, reportError } from "../utils/observability";
import {
  buildUploadErrorAlert,
  buildUploadErrorReport,
  classifyUploadError,
  createReferenceCode,
  shouldReportUploadError,
} from "../utils/upload-errors";

/** `extent` (used to flatten transparency onto a background) is only implemented on web. */
const PREPARE_OPTIONS = { canFlatten: Platform.OS === "web" };

/**
 * The browser's connectivity, when it is known (`navigator.onLine` exists on web only).
 *
 * @returns False when the device reports being offline, otherwise undefined or true.
 */
function deviceOnlineStatus(): boolean | undefined {
  return typeof navigator !== "undefined" &&
    typeof (navigator as { onLine?: unknown }).onLine === "boolean"
    ? navigator.onLine
    : undefined;
}

/**
 * Custom hook to handle picking an image from the device and uploading it to storage.
 * Manages multiple concurrent uploads and provides cleaning functions.
 *
 * @returns {Object} State and functions for image picking and uploading.
 * @returns {boolean} returns.uploading - Whether any image is currently being uploaded.
 * @returns {string|null} returns.error - Error message if the last operation failed.
 * @returns {number} returns.inflightCount - Number of active uploads.
 * @returns {Function} returns.pickAndUpload - Triggers the image picker and starts an upload.
 * @returns {Function} returns.uploadFile - Uploads a selected file from its URI.
 * @returns {Function} returns.deleteUpload - Deletes an uploaded file by its URL.
 */
export function useImagePickerAndUpload() {
  const storageRepository = useStorageRepository();
  const { t } = useTranslation();
  const [inflightCount, setInflightCount] = useState(0);
  const uploading = inflightCount > 0;
  const [error, setError] = useState<string | null>(null);
  const latestRequestRef = useRef(0);

  /**
   * Reports an upload failure worth investigating to Sentry (ADR 034). Runs for every failure,
   * including uploads already replaced by a newer one, whose error the user never sees.
   *
   * @param {unknown} err - The error thrown while picking, preparing or uploading.
   * @returns The reference code of the report, or `undefined` if nothing was reported.
   */
  const reportUploadError = useCallback((err: unknown): string | undefined => {
    const kind = classifyUploadError(err, { isOnline: deviceOnlineStatus() });
    // Without Sentry nothing is sent: no reference code, no "we've been notified".
    if (!shouldReportUploadError(kind) || !isReportingEnabled()) {
      return undefined;
    }
    const reference = createReferenceCode();
    const { extra, tags } = buildUploadErrorReport(
      err,
      kind,
      reference,
      Platform.OS,
    );
    reportError(err, extra, tags);
    return reference;
  }, []);

  /**
   * Tells the user why an image could not be used (ADR 034): whether they can fix it (wrong file,
   * no connection, expired session) or it is the platform's fault, with the reference code of
   * the report when there is one.
   *
   * @param {unknown} err - The error thrown while picking, preparing or uploading.
   * @param {string} [reference] - The reference code returned by `reportUploadError`.
   */
  const showUploadError = useCallback(
    (err: unknown, reference?: string) => {
      const kind = classifyUploadError(err, { isOnline: deviceOnlineStatus() });
      const { title, message } = buildUploadErrorAlert(kind, t, reference);
      Alert.alert(title, message);
    },
    [t],
  );

  /**
   * Triggers the native image picker and uploads the selected image.
   * Handles permissions, cancellation, and file size resolution.
   *
   * @returns {Promise<string | null>} The preview URL of the uploaded image, or null if canceled/failed.
   */
  const pickAndUpload = useCallback(async (): Promise<string | null> => {
    const requestId = ++latestRequestRef.current;

    if (requestId === latestRequestRef.current) {
      setError(null);
    }

    let didIncrement = false;
    try {
      // Stage 1: Request Permissions
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== ImagePicker.PermissionStatus.GRANTED) {
        Alert.alert(
          t("imagePicker.permissionTitle"),
          t("imagePicker.uploadPermission"),
        );
        return null;
      }

      // Stage 2: Pick Image
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (requestId !== latestRequestRef.current) return null;

      if (pickerResult.canceled || pickerResult.assets.length === 0) {
        return null;
      }

      setInflightCount((prev) => prev + 1);
      didIncrement = true;

      const asset = pickerResult.assets[0];
      const picked: PickedImage = {
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
        width: asset.width,
        height: asset.height,
      };
      return await prepareAndUpload(
        picked,
        storageRepository,
        () => requestId === latestRequestRef.current,
        PREPARE_OPTIONS,
      );
    } catch (err) {
      console.error("Error in pickAndUpload:", err);
      const reference = reportUploadError(err);
      if (requestId === latestRequestRef.current) {
        const message =
          err instanceof Error ? err.message : "An error occurred";
        setError(message);
        showUploadError(err, reference);
      }
      return null;
    } finally {
      if (didIncrement) {
        setInflightCount((prev) => Math.max(0, prev - 1));
      }
    }
  }, [storageRepository, t, reportUploadError, showUploadError]);

  /**
   * Prepares (resizes/re-encodes) a picked image, uploads it and returns its preview URL.
   * Resolves file size if not provided.
   *
   * @param {PickedImage} file - The picked image (URI plus optional name, MIME type, size and dimensions).
   * @returns {Promise<string | null>} The preview URL of the uploaded image, or null if failed.
   */
  const uploadFile = useCallback(
    async (file: PickedImage): Promise<string | null> => {
      const requestId = ++latestRequestRef.current;

      if (requestId === latestRequestRef.current) {
        setError(null);
      }

      setInflightCount((prev) => prev + 1);
      try {
        return await prepareAndUpload(
          file,
          storageRepository,
          () => requestId === latestRequestRef.current,
          PREPARE_OPTIONS,
        );
      } catch (err) {
        console.error("Error in uploadFile:", err);
        const reference = reportUploadError(err);
        if (requestId === latestRequestRef.current) {
          const message =
            err instanceof Error ? err.message : "An error occurred";
          setError(message);
          showUploadError(err, reference);
        }
        return null;
      } finally {
        setInflightCount((prev) => Math.max(0, prev - 1));
      }
    },
    [storageRepository, t, reportUploadError, showUploadError],
  );

  /**
   * Deletes an uploaded file from storage using its preview URL.
   * Extracts the file ID from the URL before deletion.
   *
   * @param {string} url - The preview URL of the file to delete.
   * @returns {Promise<void>} Resolves when deletion is attempted.
   */
  const deleteUpload = useCallback(
    async (url: string): Promise<void> => {
      const fileId = storageRepository.extractFileId(url);
      if (!fileId) return;

      try {
        const deleteUseCase = new DeleteImageUseCase(storageRepository);
        await deleteUseCase.execute(fileId);
      } catch (err) {
        console.error("Error in deleteUpload:", err);
        // We don't alert the user for cleanup failures as it's an internal background task
      }
    },
    [storageRepository],
  );

  return {
    pickAndUpload,
    uploadFile,
    deleteUpload,
    uploading,
    error,
    inflightCount,
  };
}
