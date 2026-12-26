import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { DemoBanner } from "@/components/demo-banner";
import { demoRobots } from "../demo";

vi.mock("next/link", () => ({ default: (props: Record<string, unknown>) => createElement("a", props) }));

const banner = () => renderToString(createElement(DemoBanner, { businessName: "Villa Serena" })).replace(/<!-- -->/g, "");

describe("demo mode", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("says the business isn't real and stays out of search", () => {
    vi.stubEnv("DEMO_MODE", "true");
    expect(demoRobots()).toEqual({ index: false, follow: false });
    expect(sitemap()).toEqual([]);
    expect(banner()).toContain("Villa Serena isn&#x27;t a real place, its photos are samples, and no real money is taken.");
  });

  it("changes nothing on a real site", () => {
    vi.stubEnv("DEMO_MODE", "false");
    expect(demoRobots()).toBeUndefined();
    expect(sitemap()).toHaveLength(2);
    expect(banner()).toBe("");
  });
});
