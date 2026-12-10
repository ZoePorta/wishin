import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildLandingCss } from "./build-landing-css";

const publicDir = join(__dirname, "..", "public");
const html = readFileSync(join(publicDir, "landing-content.html"), "utf8");
const inputCss = readFileSync(join(__dirname, "input.css"), "utf8");

describe("landing assets (ADR 037)", () => {
  it("should not load scripts, styles or fonts from other origins", () => {
    const external = [
      ...html.matchAll(
        /<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)="([^"]+)"/g,
      ),
      ...html.matchAll(/url\(\s*["']?([^"')]+)/g),
    ]
      .map((match) => match[1])
      .filter((url) => /^(?:https?:)?\/\//.test(url));

    expect(external).toEqual([]);
  });

  it("should self-host every font it declares", () => {
    const fonts = [...inputCss.matchAll(/url\("(\/fonts\/[^"]+)"\)/g)].map(
      (match) => match[1],
    );

    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) {
      expect(existsSync(join(publicDir, font)), font).toBe(true);
    }
  });

  it("should ship a landing.css built from the current markup (run `pnpm landing:css`)", async () => {
    const committed = readFileSync(join(publicDir, "landing.css"), "utf8");

    expect(committed).toBe(await buildLandingCss());
  });
});
