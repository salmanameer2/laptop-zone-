import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/uploadService", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    uploadImageToCloudinary: vi.fn(),
    cleanupUploadedImage: vi.fn(),
  };
});

import ProductImagePicker from "./ProductImagePicker";
import {
  cleanupUploadedImage,
  uploadImageToCloudinary,
} from "../../services/uploadService";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeFile(name = "photo.jpg", type = "image/jpeg", size = 4) {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1234 });
}

function uploadResult(overrides = {}) {
  return {
    url: "https://res.cloudinary.com/lz-test-cloud/image/upload/v1700000000/laptop-zone/products/uploaded-id.jpg",
    publicId: "laptop-zone/products/uploaded-id",
    width: 1600,
    height: 900,
    format: "jpg",
    bytes: 4,
    originalFilename: "photo.jpg",
    kind: "product",
    cloudName: "lz-test-cloud",
    ...overrides,
  };
}

function PickerHarness({
  initialImages = [],
  persistedPublicIds = [],
  maxImages = 12,
  onUploadingChange,
}) {
  const [images, setImages] = useState(initialImages);
  return (
    <ProductImagePicker
      images={images}
      onChange={setImages}
      maxImages={maxImages}
      persistedPublicIds={persistedPublicIds}
      onUploadingChange={onUploadingChange}
    />
  );
}

function selectFiles(files) {
  const input = screen.getByLabelText("Upload product images");
  fireEvent.change(input, { target: { files } });
}

let consoleErrorSpy;

beforeEach(() => {
  uploadImageToCloudinary.mockReset();
  cleanupUploadedImage.mockReset();
  cleanupUploadedImage.mockResolvedValue({ removed: true });
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("ProductImagePicker", () => {
  it("shows an empty state and a responsive drop zone", () => {
    render(<PickerHarness />);

    expect(
      screen.getByText("Product images").closest("p").textContent,
    ).toContain("(0/12)");
    expect(screen.getByText(/No images selected yet/)).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: /Drag and drop images here, or click to browse/i,
      }),
    ).toBeTruthy();
  });

  it("selects multiple files, renders previews, and reports per-image progress", async () => {
    const first = deferred();
    const second = deferred();
    uploadImageToCloudinary
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const onUploadingChange = vi.fn();

    render(<PickerHarness onUploadingChange={onUploadingChange} />);

    selectFiles([
      makeFile("front.jpg"),
      makeFile("side.jpg", "image/jpeg", 5),
    ]);

    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(2);
    expect(uploadImageToCloudinary).toHaveBeenCalledWith(
      expect.objectContaining({ name: "front.jpg", type: "image/jpeg" }),
      expect.objectContaining({ kind: "product" }),
    );
    expect(uploadImageToCloudinary).toHaveBeenCalledWith(
      expect.objectContaining({ name: "side.jpg", type: "image/jpeg" }),
      expect.objectContaining({ kind: "product" }),
    );
    expect(onUploadingChange).toHaveBeenCalledWith(true);

    const progressBars = screen.getAllByRole("progressbar");
    expect(progressBars).toHaveLength(2);
    expect(screen.getByAltText("Uploading front.jpg")).toBeTruthy();
    expect(screen.getByAltText("Uploading side.jpg")).toBeTruthy();

    await act(async () => {
      uploadImageToCloudinary.mock.calls[0][1].onProgress({ percent: 42 });
      uploadImageToCloudinary.mock.calls[1][1].onProgress({ percent: 75 });
    });

    expect(
      screen.getByRole("progressbar", {
        name: "Upload progress for front.jpg",
      }).getAttribute("aria-valuenow"),
    ).toBe("42");
    expect(
      screen.getByRole("progressbar", {
        name: "Upload progress for side.jpg",
      }).getAttribute("aria-valuenow"),
    ).toBe("75");

    await act(async () => {
      first.resolve(uploadResult());
      await first.promise;
    });

    await waitFor(() =>
      expect(screen.getByRole("img", { name: "front" })).toBeTruthy(),
    );
    expect(screen.getByRole("img", { name: "front" }).src).toBe(
      uploadResult().url,
    );
    expect(screen.getAllByText("Uploaded").length).toBeGreaterThan(0);

    await act(async () => {
      second.resolve(
        uploadResult({
          publicId: "laptop-zone/products/second-id",
          url: "https://res.cloudinary.com/lz-test-cloud/image/upload/v1700000000/laptop-zone/products/second-id.jpg",
        }),
      );
      await second.promise;
    });

    await waitFor(() =>
      expect(screen.getByRole("img", { name: "side" })).toBeTruthy(),
    );
    expect(screen.getByText("(2/12)")).toBeTruthy();
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);
  });

  it("supports drag-and-drop uploads", async () => {
    const pending = deferred();
    uploadImageToCloudinary.mockReturnValue(pending.promise);

    render(<PickerHarness />);

    const dropZone = screen.getByRole("button", {
      name: /Drag and drop images here, or click to browse/i,
    });
    fireEvent.dragOver(dropZone, {
      dataTransfer: { files: [makeFile("dropped.jpg")] },
    });
    fireEvent.drop(dropZone, {
      dataTransfer: { files: [makeFile("dropped.jpg")] },
    });

    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(1);
    expect(screen.getByAltText("Uploading dropped.jpg")).toBeTruthy();

    await act(async () => {
      pending.resolve(uploadResult());
      await pending.promise;
    });
  });

  it("shows a clear failed state and retries when requested", async () => {
    uploadImageToCloudinary.mockImplementationOnce(() =>
      Promise.reject(
        Object.assign(new Error("Session has expired. Please log in again."), {
          code: "UNAUTHORIZED",
          status: 401,
          isUploadError: true,
        }),
      ),
    );
    const retry = deferred();
    uploadImageToCloudinary.mockReturnValueOnce(retry.promise);
    const onUploadingChange = vi.fn();

    render(<PickerHarness onUploadingChange={onUploadingChange} />);
    selectFiles([makeFile("broken.jpg")]);

    expect(await screen.findByText("Upload failed")).toBeTruthy();
    expect(
      screen.getByText("Session has expired. Please log in again."),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Retry upload for broken.jpg" }),
    ).toBeTruthy();
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);

    fireEvent.click(
      screen.getByRole("button", { name: "Retry upload for broken.jpg" }),
    );

    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("progressbar", {
        name: "Upload progress for broken.jpg",
      }),
    ).toBeTruthy();
    expect(onUploadingChange).toHaveBeenLastCalledWith(true);

    await act(async () => {
      retry.resolve(uploadResult());
      await retry.promise;
    });
  });

  it("prevents duplicate uploads while a batch is in progress", () => {
    const pending = deferred();
    uploadImageToCloudinary.mockReturnValue(pending.promise);

    render(<PickerHarness />);
    selectFiles([makeFile("first.jpg")]);

    expect(
      screen.getByRole("button", { name: "Uploading…" }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: /Uploading images to Cloudinary/ })
        .disabled,
    ).toBe(true);

    selectFiles([makeFile("second.jpg")]);
    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(1);
  });

  it("rejects the same file twice in one selection", () => {
    const pending = deferred();
    uploadImageToCloudinary.mockReturnValue(pending.promise);
    const file = makeFile("same.jpg");

    render(<PickerHarness />);
    selectFiles([file, file]);

    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/"same\.jpg" is already selected or uploading\./),
    ).toBeTruthy();
  });

  it("removes an unsaved uploaded image and cleans it up from Cloudinary", async () => {
    uploadImageToCloudinary.mockResolvedValue(uploadResult());

    render(<PickerHarness />);
    selectFiles([makeFile("photo.jpg")]);

    await waitFor(() =>
      expect(screen.getByRole("img", { name: "photo" })).toBeTruthy(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove image 1" }));

    expect(cleanupUploadedImage).toHaveBeenCalledWith(
      "laptop-zone/products/uploaded-id",
    );
    expect(screen.queryByRole("img", { name: "photo" })).toBeNull();
    expect(
      await screen.findByText("Removed the unsaved upload from Cloudinary."),
    ).toBeTruthy();
  });

  it("does not immediately delete a persisted image when it is removed", () => {
    const persisted = {
      url: "https://res.cloudinary.com/lz-test-cloud/image/upload/v1/laptop-zone/products/persisted.jpg",
      publicId: "laptop-zone/products/persisted",
      alt: "Persisted laptop",
    };

    render(
      <PickerHarness
        initialImages={[persisted]}
        persistedPublicIds={[persisted.publicId]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove image 1" }));

    expect(cleanupUploadedImage).not.toHaveBeenCalled();
    expect(screen.queryByRole("img", { name: "Persisted laptop" })).toBeNull();
  });

  it("reorders selected images and preserves the new order", () => {
    const images = [
      {
        url: "/images/products/first.jpg",
        publicId: "",
        alt: "First image",
      },
      {
        url: "/images/products/second.jpg",
        publicId: "",
        alt: "Second image",
      },
    ];

    render(<PickerHarness initialImages={images} />);

    const list = screen.getByLabelText("Selected product images");
    expect(list.className).toContain("grid-cols-2");
    expect(list.className).toContain("sm:grid-cols-3");
    expect(list.className).toContain("lg:grid-cols-4");

    fireEvent.click(
      screen.getByRole("button", { name: "Move image 2 earlier" }),
    );

    expect(screen.getAllByRole("img").map((image) => image.alt)).toEqual([
      "Second image",
      "First image",
    ]);
    const primaryCard = screen
      .getByText("Main", { selector: "span" })
      .closest("li");
    expect(primaryCard?.querySelector("img")?.getAttribute("alt")).toBe(
      "Second image",
    );
    expect(primaryCard?.textContent).toContain("Bundled");
  });

  it("disables uploads when the image limit is reached", () => {
    const images = Array.from({ length: 12 }, (_, index) => ({
      url: `/images/products/image-${index + 1}.jpg`,
      publicId: "",
      alt: `Image ${index + 1}`,
    }));

    render(<PickerHarness initialImages={images} maxImages={12} />);

    expect(
      screen.getByRole("button", { name: "Upload images" }).disabled,
    ).toBe(true);
    expect(screen.getByText("Image limit reached")).toBeTruthy();
    expect(screen.getByText("(12/12)")).toBeTruthy();
  });

  it("distinguishes bundled, URL, saved Cloudinary, and newly uploaded images while editing", async () => {
    uploadImageToCloudinary.mockResolvedValue(uploadResult());
    const persisted = {
      url: "https://res.cloudinary.com/lz-test-cloud/image/upload/v1/laptop-zone/products/saved-id.jpg",
      publicId: "laptop-zone/products/saved-id",
      alt: "Saved laptop",
    };
    const bundled = {
      url: "/images/products/macbook-air-m3.jpg",
      publicId: "",
      alt: "Bundled laptop",
    };
    const external = {
      url: "https://example.com/laptop.jpg",
      publicId: "",
      alt: "External laptop",
    };

    render(
      <PickerHarness
        initialImages={[persisted, bundled, external]}
        persistedPublicIds={[persisted.publicId]}
      />,
    );

    expect(screen.getByText("Cloudinary")).toBeTruthy();
    expect(screen.getByText("Bundled")).toBeTruthy();
    expect(screen.getByText("Image URL")).toBeTruthy();
    expect(screen.getByText("(3/12)")).toBeTruthy();

    selectFiles([makeFile("new-angle.jpg")]);

    await waitFor(() =>
      expect(screen.getByRole("img", { name: "new-angle" })).toBeTruthy(),
    );
    expect(screen.getByText("Uploaded")).toBeTruthy();
    expect(screen.getByText("(4/12)")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Saved laptop" }).src).toBe(
      persisted.url,
    );
    expect(cleanupUploadedImage).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  consoleErrorSpy?.mockRestore();
});
