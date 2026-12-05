import { describe, expect, it } from "vitest";
import { clipboardHasAttachment } from "../../src/renderer/paste.js";

describe("clipboardHasAttachment (Q10)", () => {
  it("returns false for plain text, html, rtf, or empty clipboards", () => {
    expect(clipboardHasAttachment(null)).toBe(false);
    expect(clipboardHasAttachment({ types: [] })).toBe(false);
    expect(clipboardHasAttachment({ types: ["text/plain"] })).toBe(false);
    expect(clipboardHasAttachment({ types: ["text/plain", "text/html", "text/rtf"] })).toBe(false);
    expect(
      clipboardHasAttachment({
        types: ["text/plain"],
        items: [{ kind: "string", type: "text/plain" }],
      }),
    ).toBe(false);
  });

  it("returns true for copied files and images", () => {
    expect(clipboardHasAttachment({ types: ["Files"] })).toBe(true);
    expect(clipboardHasAttachment({ types: ["text/plain", "Files"] })).toBe(true);
    expect(clipboardHasAttachment({ types: ["image/png"] })).toBe(true);
    expect(clipboardHasAttachment({ types: ["image/jpeg"] })).toBe(true);
    expect(
      clipboardHasAttachment({
        types: [],
        items: [{ kind: "file", type: "application/pdf" }],
      }),
    ).toBe(true);
    expect(
      clipboardHasAttachment({
        types: [],
        items: [{ kind: "file", type: "image/png" }],
      }),
    ).toBe(true);
  });
});
