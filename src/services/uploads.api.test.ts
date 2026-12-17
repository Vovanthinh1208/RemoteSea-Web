import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/core/http/http-client";
import { uploadViaPresign, validateFile } from "./uploads.api";

const file = (type: string, size = 1024) =>
  new File([new Uint8Array(size)], "f", { type });

describe("validateFile — company logo (PB30 AC3: PNG/JPG, <= 5 MB)", () => {
  it.each(["image/png", "image/jpeg"])("accepts %s", (type) => {
    expect(validateFile(file(type), "logo")).toBeNull();
  });

  it.each(["image/webp", "image/gif"])("refuses %s", (type) => {
    expect(validateFile(file(type), "logo")).toEqual({
      key: "common.upload.mustBeImage",
    });
  });

  it("refuses a logo over 5 MB", () => {
    expect(
      validateFile(file("image/png", 5 * 1024 * 1024 + 1), "logo")
    ).toEqual({ key: "common.upload.tooLarge", params: { mb: 5 } });
  });

  it("keeps WebP for the cover image", () => {
    expect(validateFile(file("image/webp"), "cover")).toBeNull();
  });
});

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const cv = (name: string, type: string) => new File(["cv"], name, { type });

describe("validateFile — CV (PB53 AC2: PDF or .docx)", () => {
  it.each([
    ["cv.pdf", "application/pdf"],
    ["cv.docx", DOCX],
    ["cv.docx", ""],
    ["CV.PDF", ""],
    ["cv.pdf", "application/octet-stream"],
    ["cv.pdf", "application/x-pdf"],
  ])("accepts %s reported as '%s'", (name, type) => {
    expect(validateFile(cv(name, type), "resume")).toBeNull();
  });

  it.each([
    ["cv.doc", "application/msword"],
    ["cv.exe", ""],
    ["cv", ""],
    ["cv.pdf", "image/png"],
  ])("refuses %s reported as '%s'", (name, type) => {
    expect(validateFile(cv(name, type), "resume")).toEqual({
      key: "common.upload.mustBePdf",
    });
  });
});

describe("uploadViaPresign", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends the resolved type to both presign and storage", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { uploadUrl: "https://s3.test/put", publicUrl: "https://cdn/cv" },
    });
    const setRequestHeader = vi.fn();
    class FakeXhr {
      upload = {};
      status = 200;
      onload?: () => void;
      open = vi.fn();
      setRequestHeader = setRequestHeader;
      send = () => this.onload?.();
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr);

    await expect(uploadViaPresign(cv("cv.docx", ""), "resume")).resolves.toBe(
      "https://cdn/cv"
    );
    expect(post.mock.calls[0]?.[1]).toMatchObject({ contentType: DOCX });
    expect(setRequestHeader).toHaveBeenCalledWith("Content-Type", DOCX);
  });
});
