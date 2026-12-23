import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, apiRequest: vi.fn() };
});

import { apiRequest, createApiError } from "./api";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  cleanupUploadedImage,
  getImageSourceKind,
  isManagedUploadPublicId,
  requestUploadSignature,
  uploadImageToCloudinary,
  validateImageFile,
} from "./uploadService";

class MockXMLHttpRequest {
  static instances = [];

  constructor() {
    this.upload = {};
    this.headers = {};
    this.status = 0;
    this.responseText = "";
    this.aborted = false;
    MockXMLHttpRequest.instances.push(this);
  }

  open(method, url) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name, value) {
    this.headers[name] = value;
  }

  send(body) {
    this.body = body;
  }

  abort() {
    this.aborted = true;
  }
}

const originalXhr = globalThis.XMLHttpRequest;

function fileDetails(overrides = {}) {
  return {
    name: "laptop.jpg",
    type: "image/jpeg",
    size: 240_000,
    ...overrides,
  };
}

function signatureResponse(overrides = {}) {
  const publicId = overrides.publicId || "laptop-zone/products/signed-id";
  return {
    data: {
      cloudName: "lz-test-cloud",
      apiKey: "1234567890",
      timestamp: 1_700_000_000,
      signature: "signed-hash",
      publicId,
      folder: "laptop-zone/products",
      uploadUrl:
        "https://api.cloudinary.com/v1_1/lz-test-cloud/image/upload",
      uploadParams: {
        public_id: publicId,
        timestamp: 1_700_000_000,
        allowed_formats: "jpg,jpeg,png,webp,avif,gif",
      },
      allowedFormats: ["jpg", "jpeg", "png", "webp", "avif", "gif"],
      maxFileSizeBytes: MAX_IMAGE_UPLOAD_BYTES,
      expiresInSeconds: 600,
      ...overrides,
    },
  };
}

beforeEach(() => {
  MockXMLHttpRequest.instances = [];
  globalThis.XMLHttpRequest = MockXMLHttpRequest;
  apiRequest.mockReset();
});

afterEach(() => {
  globalThis.XMLHttpRequest = originalXhr;
});

describe("validateImageFile", () => {
  it("accepts supported image formats and matches MIME types to extensions", () => {
    expect(validateImageFile(fileDetails())).toBe("");
    expect(
      validateImageFile(fileDetails({ name: "photo.jpeg", type: "image/jpeg" })),
    ).toBe("");
    expect(
      validateImageFile(fileDetails({ name: "photo.png", type: "image/png" })),
    ).toBe("");
    expect(
      validateImageFile(fileDetails({ name: "photo.webp", type: "image/webp" })),
    ).toBe("");
    expect(
      validateImageFile(fileDetails({ name: "photo.avif", type: "image/avif" })),
    ).toBe("");
    expect(
      validateImageFile(fileDetails({ name: "photo.gif", type: "image/gif" })),
    ).toBe("");
  });

  it("rejects empty, unsupported, mismatched, and oversized files", () => {
    expect(validateImageFile(null)).toMatch(/Choose an image file/);
    expect(validateImageFile(fileDetails({ name: "" }))).toMatch(
      /file name is required/i,
    );
    expect(validateImageFile(fileDetails({ name: "../evil.jpg" }))).toMatch(
      /file name is invalid/i,
    );
    expect(
      validateImageFile(fileDetails({ name: "payload.svg", type: "image/svg+xml" })),
    ).toMatch(/Unsupported image format/);
    expect(
      validateImageFile(fileDetails({ name: "photo.png", type: "image/jpeg" })),
    ).toBe("Image file type does not match its extension.");
    expect(validateImageFile(fileDetails({ size: 0 }))).toMatch(
      /empty or unreadable/i,
    );
    expect(
      validateImageFile(fileDetails({ size: MAX_IMAGE_UPLOAD_BYTES + 1 })),
    ).toMatch(/too large/i);
  });
});

describe("upload metadata helpers", () => {
  it("recognises managed Laptop Zone Cloudinary public IDs", () => {
    expect(isManagedUploadPublicId("laptop-zone/products/abc-123")).toBe(true);
    expect(isManagedUploadPublicId("laptop-zone/categories/abc-123")).toBe(true);
    expect(isManagedUploadPublicId("laptop-zone/heroes/abc-123")).toBe(false);
    expect(isManagedUploadPublicId("/images/products/local.jpg")).toBe(false);
    expect(isManagedUploadPublicId("laptop-zone/products/../other")).toBe(false);
    expect(isManagedUploadPublicId("other-folder/products/abc")).toBe(false);
  });

  it("classifies bundled, Cloudinary, and external images", () => {
    expect(
      getImageSourceKind({
        url: "https://res.cloudinary.com/demo/image/upload/v1/laptop-zone/products/a.jpg",
        publicId: "laptop-zone/products/a",
      }),
    ).toBe("cloudinary");
    expect(getImageSourceKind({ url: "/images/products/local.jpg" })).toBe(
      "local",
    );
    expect(getImageSourceKind({ url: "https://example.com/cat.jpg" })).toBe(
      "external",
    );
  });
});

describe("requestUploadSignature", () => {
  it("sends only file metadata to the authenticated signature endpoint", async () => {
    apiRequest.mockResolvedValue(signatureResponse());

    const signature = await requestUploadSignature({
      kind: "product",
      file: fileDetails(),
    });

    expect(apiRequest).toHaveBeenCalledWith({
      url: "/uploads/signature",
      method: "post",
      data: {
        kind: "product",
        file: { name: "laptop.jpg", type: "image/jpeg", size: 240_000 },
      },
    });
    expect(signature.publicId).toBe("laptop-zone/products/signed-id");
    expect(signature.uploadUrl).toBe(
      "https://api.cloudinary.com/v1_1/lz-test-cloud/image/upload",
    );
    expect("apiSecret" in signature).toBe(false);
  });

  it("rejects tampered or unexpected signature payloads", async () => {
    apiRequest.mockResolvedValue(
      signatureResponse({
        publicId: "laptop-zone/products/expected",
        uploadParams: {
          public_id: "laptop-zone/products/different",
          timestamp: 1_700_000_000,
          allowed_formats: "jpg",
        },
      }),
    );

    await expect(
      requestUploadSignature({ kind: "product", file: fileDetails() }),
    ).rejects.toMatchObject({ code: "INVALID_UPLOAD_SIGNATURE" });

    apiRequest.mockResolvedValue(
      signatureResponse({ uploadUrl: "https://evil.example.com/upload" }),
    );

    await expect(
      requestUploadSignature({ kind: "product", file: fileDetails() }),
    ).rejects.toMatchObject({ code: "INVALID_UPLOAD_SIGNATURE" });
  });

  it("propagates an expired admin session error from the API client", async () => {
    apiRequest.mockRejectedValue(
      createApiError({
        status: 401,
        code: "UNAUTHORIZED",
        message: "Session has expired. Please log in again.",
      }),
    );

    await expect(
      requestUploadSignature({ kind: "category", file: fileDetails() }),
    ).rejects.toMatchObject({
      status: 401,
      message: "Session has expired. Please log in again.",
    });
    expect(MockXMLHttpRequest.instances).toHaveLength(0);
  });
});

describe("uploadImageToCloudinary", () => {
  it("uploads the file directly to Cloudinary with progress and normalizes the result", async () => {
    apiRequest.mockResolvedValue(signatureResponse());
    const progress = [];
    const file = new File(["fake-image-bytes"], "laptop.jpg", {
      type: "image/jpeg",
    });

    const uploadPromise = uploadImageToCloudinary(file, {
      kind: "product",
      onProgress: (event) => progress.push(event.percent),
    });

    await vi.waitFor(() =>
      expect(MockXMLHttpRequest.instances).toHaveLength(1),
    );
    const xhr = MockXMLHttpRequest.instances[0];

    expect(xhr.method).toBe("POST");
    expect(xhr.url).toBe(
      "https://api.cloudinary.com/v1_1/lz-test-cloud/image/upload",
    );
    expect(xhr.headers).toEqual({ Accept: "application/json" });
    expect(xhr.headers.Authorization).toBeUndefined();
    expect(xhr.body).toBeInstanceOf(FormData);
    expect(xhr.body.get("file")).toBe(file);
    expect(xhr.body.get("api_key")).toBe("1234567890");
    expect(xhr.body.get("signature")).toBe("signed-hash");
    expect(xhr.body.get("public_id")).toBe(
      "laptop-zone/products/signed-id",
    );
    expect(xhr.body.get("timestamp")).toBe("1700000000");
    expect(xhr.body.get("allowed_formats")).toBe(
      "jpg,jpeg,png,webp,avif,gif",
    );
    expect(xhr.body.get("api_secret")).toBeNull();

    xhr.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
    xhr.status = 200;
    xhr.responseText = JSON.stringify({
      secure_url:
        "https://res.cloudinary.com/lz-test-cloud/image/upload/v1700000000/laptop-zone/products/signed-id.jpg",
      public_id: "laptop-zone/products/signed-id",
      width: 1600,
      height: 900,
      format: "jpg",
      bytes: 16,
    });
    xhr.onload();

    const result = await uploadPromise;

    expect(result).toMatchObject({
      url: "https://res.cloudinary.com/lz-test-cloud/image/upload/v1700000000/laptop-zone/products/signed-id.jpg",
      publicId: "laptop-zone/products/signed-id",
      width: 1600,
      height: 900,
      format: "jpg",
      kind: "product",
      cloudName: "lz-test-cloud",
    });
    expect(progress[0]).toBe(50);
    expect(progress.at(-1)).toBe(100);
  });

  it("maps network, timeout, rejection, and invalid response failures to safe errors", async () => {
    const file = new File(["x"], "photo.png", { type: "image/png" });

    async function startUpload() {
      apiRequest.mockResolvedValue(
        signatureResponse({
          publicId: "laptop-zone/categories/cat-id",
        }),
      );
      const previousCount = MockXMLHttpRequest.instances.length;
      const promise = uploadImageToCloudinary(file, { kind: "category" });
      const rejection = promise.catch((error) => error);
      await vi.waitFor(() =>
        expect(MockXMLHttpRequest.instances.length).toBe(previousCount + 1),
      );
      return { xhr: MockXMLHttpRequest.instances.at(-1), rejection };
    }

    let run = await startUpload();
    run.xhr.onerror();
    expect(await run.rejection).toMatchObject({
      code: "UPLOAD_NETWORK",
      message: expect.stringMatching(/Unable to reach Cloudinary/i),
    });

    run = await startUpload();
    run.xhr.ontimeout();
    expect(await run.rejection).toMatchObject({
      code: "UPLOAD_TIMEOUT",
      message: expect.stringMatching(/timed out/i),
    });

    run = await startUpload();
    run.xhr.status = 400;
    run.xhr.onload();
    expect(await run.rejection).toMatchObject({
      status: 400,
      code: "UPLOAD_REJECTED",
      message: expect.stringMatching(/Cloudinary rejected this image/i),
    });

    run = await startUpload();
    run.xhr.status = 200;
    run.xhr.responseText = JSON.stringify({
      secure_url:
        "https://res.cloudinary.com/lz-test-cloud/image/upload/v1/laptop-zone/categories/other.png",
      public_id: "laptop-zone/categories/other",
    });
    run.xhr.onload();
    expect(await run.rejection).toMatchObject({
      code: "INVALID_UPLOAD_RESPONSE",
    });
  });

  it("supports aborting an in-flight upload", async () => {
    apiRequest.mockResolvedValue(signatureResponse());
    const controller = new AbortController();
    const file = new File(["x"], "photo.jpg", { type: "image/jpeg" });

    const promise = uploadImageToCloudinary(file, {
      kind: "product",
      signal: controller.signal,
    });
    const rejection = promise.catch((error) => error);

    await vi.waitFor(() => expect(MockXMLHttpRequest.instances).toHaveLength(1));
    controller.abort();

    expect(await rejection).toMatchObject({ code: "UPLOAD_ABORTED" });
    expect(MockXMLHttpRequest.instances[0].aborted).toBe(true);
  });

  it("rejects before uploading when local file validation fails", async () => {
    await expect(
      uploadImageToCloudinary(
        new File([], "empty.jpg", { type: "image/jpeg" }),
        { kind: "product" },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(apiRequest).not.toHaveBeenCalled();
    expect(MockXMLHttpRequest.instances).toHaveLength(0);
  });
});

describe("cleanupUploadedImage", () => {
  it("only calls the cleanup endpoint for managed Laptop Zone public IDs", async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: { publicId: "laptop-zone/products/orphan", removed: true },
    });

    const skipped = await cleanupUploadedImage("/images/products/local.jpg");
    expect(skipped).toEqual({ removed: false, skipped: true });
    expect(apiRequest).not.toHaveBeenCalled();

    const skippedHero = await cleanupUploadedImage("laptop-zone/heroes/orphan");
    expect(skippedHero).toEqual({ removed: false, skipped: true });
    expect(apiRequest).not.toHaveBeenCalled();

    const removed = await cleanupUploadedImage("laptop-zone/products/orphan");
    expect(apiRequest).toHaveBeenCalledWith({
      url: "/uploads/cleanup",
      method: "post",
      data: { publicId: "laptop-zone/products/orphan" },
    });
    expect(removed).toEqual({
      publicId: "laptop-zone/products/orphan",
      removed: true,
    });
  });
});
