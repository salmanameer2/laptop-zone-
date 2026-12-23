import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom/Vitest cannot read the bytes of a jsdom Blob through the native
// URL.createObjectURL implementation, so previews use deterministic fake URLs
// in tests instead.
let previewCounter = 0;

URL.createObjectURL = () => {
  previewCounter += 1;
  return `blob:laptop-zone-test-preview-${previewCounter}`;
};

URL.revokeObjectURL = () => {};

afterEach(() => {
  cleanup();
});
