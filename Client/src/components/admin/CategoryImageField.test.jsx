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

import CategoryImageField from "./CategoryImageField";
import {
  cleanupUploadedImage,
  uploadImageToCloudinary,
} from "../../services/uploadService";

const OLD_PUBLIC_ID = "laptop-zone/categories/old-category";
const NEW_PUBLIC_ID = "laptop-zone/categories/new-category";
const OLD_URL =
  "https://res.cloudinary.com/lz-test-cloud/image/upload/v1/laptop-zone/categories/old-category.jpg";
const NEW_URL =
  "https://res.cloudinary.com/lz-test-cloud/image/upload/v2/laptop-zone/categories/new-category.jpg";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeFile(name = "category.jpg", type = "image/jpeg", size = 4) {
  return new File([new Uint8Array(size)], name, { type, lastModified: 1234 });
}

function uploadResult(overrides = {}) {
  return {
    url: NEW_URL,
    publicId: NEW_PUBLIC_ID,
    width: 1200,
    height: 800,
    format: "jpg",
    bytes: 4,
    originalFilename: "category.jpg",
    kind: "category",
    cloudName: "lz-test-cloud",
    ...overrides,
  };
}

function FieldHarness({
  initialImage = { url: "", publicId: "", alt: "" },
  persistedImage = null,
  onUploadingChange,
  onChangeSpy,
}) {
  const [image, setImage] = useState(initialImage);
  return (
    <CategoryImageField
      image={image}
      persistedImage={persistedImage}
      onChange={(next) => {
        setImage(next);
        onChangeSpy?.(next);
      }}
      onUploadingChange={onUploadingChange}
    />
  );
}

function selectFile(file) {
  fireEvent.change(screen.getByLabelText("Upload category image"), {
    target: { files: [file] },
  });
}

let consoleErrorSpy;

beforeEach(() => {
  uploadImageToCloudinary.mockReset();
  cleanupUploadedImage.mockReset();
  cleanupUploadedImage.mockResolvedValue({ removed: true });
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleErrorSpy?.mockRestore();
});

describe("CategoryImageField", () => {
  it("shows a preview and distinguishes bundled from saved Cloudinary images", () => {
    const { rerender } = render(
      <FieldHarness
        initialImage={{
          url: "/images/categories/gaming.jpg",
          publicId: "",
          alt: "Gaming",
        }}
      />,
    );

    expect(screen.getByAltText("Selected category preview").src).toContain(
      "/images/categories/gaming.jpg",
    );
    expect(screen.getByText("Bundled")).toBeTruthy();
    expect(screen.getByLabelText("Upload category image")).toBeTruthy();

    rerender(
      <FieldHarness
        key="cloudinary"
        initialImage={{ url: OLD_URL, publicId: OLD_PUBLIC_ID, alt: "Old" }}
        persistedImage={{
          url: OLD_URL,
          publicId: OLD_PUBLIC_ID,
          alt: "Old",
        }}
      />,
    );

    expect(screen.getByText("Cloudinary")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Replace with upload" })).toBeTruthy();
  });

  it("uploads a category image with progress and stores the URL and public ID", async () => {
    const pending = deferred();
    uploadImageToCloudinary.mockReturnValue(pending.promise);
    const onUploadingChange = vi.fn();
    const onChangeSpy = vi.fn();

    render(
      <FieldHarness
        onUploadingChange={onUploadingChange}
        onChangeSpy={onChangeSpy}
      />,
    );

    selectFile(makeFile("category.jpg"));

    expect(uploadImageToCloudinary).toHaveBeenCalledWith(
      expect.objectContaining({ name: "category.jpg", type: "image/jpeg" }),
      expect.objectContaining({ kind: "category" }),
    );
    expect(
      screen.getByRole("button", { name: "Uploading…" }).disabled,
    ).toBe(true);
    expect(screen.getByAltText("Uploading category.jpg")).toBeTruthy();
    expect(
      screen.getByText(/saving is disabled until the upload finishes/),
    ).toBeTruthy();
    expect(onUploadingChange).toHaveBeenCalledWith(true);

    await act(async () => {
      uploadImageToCloudinary.mock.calls[0][1].onProgress({ percent: 63 });
    });

    const progressbar = screen.getByRole("progressbar", {
      name: "Category image upload progress",
    });
    expect(progressbar.getAttribute("aria-valuenow")).toBe("63");
    expect(screen.getAllByText(/Uploading 63%/).length).toBeGreaterThan(0);

    await act(async () => {
      pending.resolve(uploadResult());
      await pending.promise;
    });

    await waitFor(() =>
      expect(onChangeSpy).toHaveBeenCalledWith({
        url: NEW_URL,
        publicId: NEW_PUBLIC_ID,
        alt: "",
      }),
    );
    expect(screen.getByAltText("Selected category preview").src).toBe(NEW_URL);
    expect(screen.getByText("Uploaded")).toBeTruthy();
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);
    expect(cleanupUploadedImage).not.toHaveBeenCalled();
  });

  it("shows upload errors with retry and discard actions", async () => {
    uploadImageToCloudinary.mockImplementationOnce(() =>
      Promise.reject(
        Object.assign(new Error("The image upload timed out."), {
          code: "UPLOAD_TIMEOUT",
          isUploadError: true,
        }),
      ),
    );
    const retry = deferred();
    uploadImageToCloudinary.mockReturnValueOnce(retry.promise);
    const onUploadingChange = vi.fn();

    render(<FieldHarness onUploadingChange={onUploadingChange} />);
    selectFile(makeFile("category.jpg"));

    expect((await screen.findAllByText(/failed to upload/)).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("The image upload timed out.").length,
    ).toBeGreaterThan(0);
    expect(onUploadingChange).toHaveBeenLastCalledWith(false);

    fireEvent.click(screen.getByRole("button", { name: "Retry upload" }));
    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("progressbar", {
        name: "Category image upload progress",
      }),
    ).toBeTruthy();
    expect(onUploadingChange).toHaveBeenLastCalledWith(true);

    await act(async () => {
      retry.resolve(uploadResult());
      await retry.promise;
    });
    await waitFor(() =>
      expect(screen.getByAltText("Selected category preview").src).toBe(NEW_URL),
    );
  });

  it("discards a failed upload without changing the saved image", async () => {
    uploadImageToCloudinary.mockImplementationOnce(() =>
      Promise.reject(
        Object.assign(new Error("Unable to reach Cloudinary."), {
          code: "UPLOAD_NETWORK",
          isUploadError: true,
        }),
      ),
    );

    render(
      <FieldHarness
        initialImage={{ url: OLD_URL, publicId: OLD_PUBLIC_ID, alt: "Old" }}
        persistedImage={{
          url: OLD_URL,
          publicId: OLD_PUBLIC_ID,
          alt: "Old",
        }}
      />,
    );

    selectFile(makeFile("category.jpg"));
    await screen.findByText(/failed to upload/);
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));

    expect(screen.queryByText(/failed to upload/)).toBeNull();
    expect(screen.getByAltText("Selected category preview").src).toBe(OLD_URL);
    expect(screen.getByText("Cloudinary")).toBeTruthy();
  });

  it("replaces an existing Cloudinary image without deleting the saved asset early", async () => {
    uploadImageToCloudinary.mockResolvedValue(uploadResult());

    render(
      <FieldHarness
        initialImage={{ url: OLD_URL, publicId: OLD_PUBLIC_ID, alt: "Old" }}
        persistedImage={{
          url: OLD_URL,
          publicId: OLD_PUBLIC_ID,
          alt: "Old",
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Replace with upload" }));
    selectFile(makeFile("new-category.jpg"));

    await waitFor(() =>
      expect(screen.getByAltText("Selected category preview").src).toBe(NEW_URL),
    );
    expect(screen.getByText("Uploaded")).toBeTruthy();
    expect(cleanupUploadedImage).not.toHaveBeenCalled();
  });

  it("accepts a dropped image file", async () => {
    const pending = deferred();
    uploadImageToCloudinary.mockReturnValue(pending.promise);
    const { container } = render(<FieldHarness />);

    const dropZone = container.querySelector('[class*="aspect-[16/10]"]');
    expect(dropZone).toBeTruthy();
    fireEvent.drop(dropZone, {
      dataTransfer: { files: [makeFile("dropped-category.jpg")] },
    });

    expect(uploadImageToCloudinary).toHaveBeenCalledTimes(1);
    expect(screen.getByAltText("Uploading dropped-category.jpg")).toBeTruthy();

    await act(async () => {
      pending.resolve(uploadResult());
      await pending.promise;
    });
  });

  it("removes the selected image and does not call Cloudinary cleanup directly", () => {
    const onChangeSpy = vi.fn();
    render(
      <FieldHarness
        initialImage={{ url: OLD_URL, publicId: OLD_PUBLIC_ID, alt: "Old" }}
        persistedImage={{
          url: OLD_URL,
          publicId: OLD_PUBLIC_ID,
          alt: "Old",
        }}
        onChangeSpy={onChangeSpy}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove image" }));

    expect(onChangeSpy).toHaveBeenCalledWith({
      url: "",
      publicId: "",
      alt: "",
    });
    expect(screen.queryByAltText("Selected category preview")).toBeNull();
    expect(cleanupUploadedImage).not.toHaveBeenCalled();
  });

  it("shows a validation error instead of uploading an invalid file", () => {
    render(<FieldHarness />);
    selectFile(makeFile("payload.svg", "image/svg+xml"));

    expect(screen.getByText(/Unsupported image format/)).toBeTruthy();
    expect(uploadImageToCloudinary).not.toHaveBeenCalled();
  });
});
