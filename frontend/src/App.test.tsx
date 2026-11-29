import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import {
  parseApiBaseUrl,
  parseAppConfig,
  warnMockModeOnce,
} from "@/lib/config";
import {
  ICON_SIZE_PX,
  ICON_STROKE_WIDTH,
  ICON_TOKENS,
  LAYOUT_TOKENS,
} from "@/lib/layoutTokens";

describe("App smoke & accessibility test", () => {
  it("mounts cleanly with mock indicator hidden when useMock is false", async () => {
    const { container } = render(<App useMock={false} />);
    const heading = screen.getByRole("heading", { level: 1, name: "Agentica" });
    expect(heading).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();

    const results = await axe.run(container, {
      rules: {
        // not computable in jsdom; contrast is verified by exports/validate-tokens.py and browser QA
        "color-contrast": { enabled: false },
      },
    });
    expect(results.violations).toEqual([]);
  });

  it("renders accessible Mock data status indicator only when useMock is true and warns at most once", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      warnMockModeOnce(false);
      expect(warnSpy).toHaveBeenCalledTimes(0);

      warnMockModeOnce(true);
      warnMockModeOnce(true);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      const { container } = render(<App useMock={true} />);
      const statusBadge = screen.getByRole("status");
      expect(statusBadge.textContent).toContain("Mock data");

      const results = await axe.run(container, {
        rules: {
          // not computable in jsdom; contrast is verified by exports/validate-tokens.py and browser QA
          "color-contrast": { enabled: false },
        },
      });
      expect(results.violations).toEqual([]);
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe("Centralized runtime configuration (VITE_API_URL & defaults)", () => {
  it("returns production-safe Plan defaults when env is empty", () => {
    expect(parseAppConfig({})).toEqual({
      useMock: false,
      apiBaseUrl: "/api",
      reviewThreshold: 0.7,
      maxUploadMb: 20,
    });
  });

  it("accepts HTTP(S) URLs and root-relative paths while normalizing trailing slashes", () => {
    expect(parseApiBaseUrl("/api")).toBe("/api");
    expect(parseApiBaseUrl("/api/")).toBe("/api");
    expect(parseApiBaseUrl("/")).toBe("/");
    expect(parseApiBaseUrl("http://localhost:8000/")).toBe(
      "http://localhost:8000",
    );
    expect(parseApiBaseUrl("https://agentica.example.com/api/")).toBe(
      "https://agentica.example.com/api",
    );
  });

  it("rejects malformed values without silent coercion or fallback", () => {
    expect(() => parseApiBaseUrl("")).toThrow(/VITE_API_URL/);
    expect(() => parseApiBaseUrl("//host")).toThrow(/VITE_API_URL/);
    expect(() => parseApiBaseUrl("ftp://x")).toThrow(/VITE_API_URL/);
    expect(() => parseApiBaseUrl("relative/no-leading-slash")).toThrow(
      /VITE_API_URL/,
    );
    expect(() => parseAppConfig({ VITE_USE_MOCK: "yes" })).toThrow(
      /VITE_USE_MOCK/,
    );
    expect(() => parseAppConfig({ VITE_REVIEW_THRESHOLD: "1.5" })).toThrow(
      /VITE_REVIEW_THRESHOLD/,
    );
    expect(() => parseAppConfig({ VITE_MAX_UPLOAD_MB: "-5" })).toThrow(
      /VITE_MAX_UPLOAD_MB/,
    );
  });
});

describe("Self-contained layout.* and icon.* token constants", () => {
  it("exports the exact 7 documented unmapped layout.* values and icon.* scales", () => {
    expect(LAYOUT_TOKENS).toEqual({
      sidebarCompactWidth: "240px",
      headerTabletHeight: "60px",
      headerMobileHeight: "56px",
      containerMaxWidth: "1440px",
      controlHeightSm: "32px",
      controlHeightMd: "40px",
      controlHeightLg: "44px",
    });

    expect(ICON_TOKENS).toEqual({
      xs: "14px",
      sm: "16px",
      md: "20px",
      lg: "24px",
      xl: {
        min: "32px",
        max: "40px",
      },
    });

    expect(ICON_SIZE_PX).toEqual({
      xs: 14,
      sm: 16,
      md: 20,
      lg: 24,
      xlMin: 32,
      xlMax: 40,
    });

    expect(ICON_STROKE_WIDTH).toEqual({
      default: 1.75,
      large: 1.5,
    });
  });
});
