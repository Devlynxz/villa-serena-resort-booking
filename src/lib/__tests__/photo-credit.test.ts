import { describe, expect, it } from "vitest";
import { photoCredit } from "../photo-credit";

describe("photoCredit", () => {
  it("names the photographer and links to the original", () => {
    expect(photoCredit("/demo/resort/mount-makiling.jpg")).toEqual({
      author: "JHSolis",
      source: "https://commons.wikimedia.org/wiki/File:Mount_Makiling.jpg",
    });
  });

  it.each([null, undefined, "", "/demo/resort/hero.jpg", "constructor", "https://abc123.public.blob.vercel-storage.com/photos/pool.jpg"])("gives no credit for %s", (url) => {
    expect(photoCredit(url)).toBeNull();
  });
});
