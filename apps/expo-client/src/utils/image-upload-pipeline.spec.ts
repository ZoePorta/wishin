import { describe, it, expect, vi, beforeEach } from "vitest";
import type { StorageRepository } from "@wishin/domain";

const { prepareImageForUpload, releasePreparedImage } = vi.hoisted(() => ({
  prepareImageForUpload: vi.fn(),
  releasePreparedImage: vi.fn(),
}));

vi.mock("./image-processing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./image-processing")>()),
  prepareImageForUpload,
  releasePreparedImage,
}));

vi.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: vi.fn() },
  SaveFormat: { JPEG: "jpeg", PNG: "png" },
}));

import { NotAnImageError } from "./image-processing";
import { ImageUploadError } from "./upload-errors";
import { prepareAndUpload } from "./image-upload-pipeline";

const picked = {
  uri: "blob:original",
  fileName: "Screenshot_20261205_Amazon.jpg",
  mimeType: "image/jpeg",
  fileSize: 612_000,
  width: 1080,
  height: 2400,
};

const prepared = {
  uri: "blob:prepared",
  fileName: "Screenshot_20261205_Amazon.jpg",
  mimeType: "image/jpeg",
  fileSize: 180_000,
  width: 720,
  height: 1600,
};

function storage(
  overrides: Partial<StorageRepository> = {},
): StorageRepository {
  return {
    upload: vi.fn().mockResolvedValue("file-1"),
    delete: vi.fn(),
    getPreview: vi.fn().mockResolvedValue("https://cdn/file-1"),
    extractFileId: vi.fn(),
    getCurrentUserId: vi.fn(),
    ...overrides,
  } as unknown as StorageRepository;
}

/** Runs the pipeline expecting it to fail, and returns the error. */
async function failure(repo: StorageRepository): Promise<ImageUploadError> {
  const error: unknown = await prepareAndUpload(picked, repo, () => true).catch(
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ImageUploadError);
  return error as ImageUploadError;
}

describe("prepareAndUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prepareImageForUpload.mockResolvedValue(prepared);
  });

  it("uploads the prepared image and returns its preview URL", async () => {
    const upload = vi.fn().mockResolvedValue("file-1");
    const repo = storage({ upload });

    await expect(prepareAndUpload(picked, repo, () => true)).resolves.toBe(
      "https://cdn/file-1",
    );
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ uri: "blob:prepared", size: 180_000 }),
    );
    expect(releasePreparedImage).toHaveBeenCalledWith(prepared, picked);
  });

  it("returns null when a newer request superseded this one", async () => {
    const upload = vi.fn();
    const repo = storage({ upload });

    await expect(
      prepareAndUpload(picked, repo, () => false),
    ).resolves.toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  it("rejects non-images before doing any work", async () => {
    const repo = storage();

    await expect(
      prepareAndUpload({ ...picked, mimeType: "video/mp4" }, repo, () => true),
    ).rejects.toBeInstanceOf(NotAnImageError);
    expect(prepareImageForUpload).not.toHaveBeenCalled();
  });

  it("reports a failure while preparing the image", async () => {
    const cause = new Error("decode failed");
    prepareImageForUpload.mockRejectedValue(cause);

    const error = await failure(storage());

    expect(error.step).toBe("prepare");
    expect(error.cause).toBe(cause);
  });

  it("reports a failure while uploading, with details but no file name", async () => {
    const cause = new Error("storage said no");
    const error = await failure(
      storage({ upload: vi.fn().mockRejectedValue(cause) }),
    );

    expect(error.step).toBe("upload");
    expect(error.cause).toBe(cause);
    expect(error.details).toEqual({
      mimeType: "image/jpeg",
      fileSize: 612_000,
      width: 1080,
      height: 2400,
      extension: "jpg",
      preparedMimeType: "image/jpeg",
      preparedSize: 180_000,
      preparedWidth: 720,
      preparedHeight: 1600,
      processed: true,
    });
    expect(JSON.stringify(error.details)).not.toContain("Screenshot");
    expect(releasePreparedImage).toHaveBeenCalled();
  });

  it("flags when processing fell back to the original image", async () => {
    prepareImageForUpload.mockResolvedValue(picked);

    const error = await failure(
      storage({ upload: vi.fn().mockRejectedValue(new Error("x")) }),
    );

    expect(error.details.processed).toBe(false);
  });

  it("reports a failure while building the preview URL", async () => {
    const error = await failure(
      storage({
        getPreview: vi.fn().mockRejectedValue(new Error("no preview")),
      }),
    );

    expect(error.step).toBe("preview");
  });

  it("reports when the image size cannot be measured", async () => {
    prepareImageForUpload.mockResolvedValue({
      ...prepared,
      fileSize: undefined,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );

    const error = await failure(storage());

    expect(error.step).toBe("measure");
    vi.unstubAllGlobals();
  });
});
