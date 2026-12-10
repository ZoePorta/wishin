import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildLandingCss } from "./build-landing-css";

const publicDir = join(__dirname, "..", "public");
const html = readFileSync(join(publicDir, "landing-content.html"), "utf8");
const inputCss = readFileSync(join(__dirname, "input.css"), "utf8");
const landingCss = readFileSync(join(publicDir, "landing.css"), "utf8");

/** URLs that point to another origin (`https://…`, `http://…` or protocol-relative `//…`). */
const isExternal = (url: string) => /^(?:https?:)?\/\//i.test(url.trim());

/**
 * Every URL a stylesheet can load: `url(…)` (quoted or not) and `@import "…"`.
 *
 * @param css - CSS source.
 * @returns The URLs found.
 */
const cssUrls = (css: string) => [
  // Quoted values may contain parentheses: `url("a(1).png")`.
  ...[
    ...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/gi),
  ].map((m) => m.slice(1, 4).join("")),
  // `@import "x"` and `@import"x"` (`@import url(x)` is caught above).
  ...[...css.matchAll(/@import\s*(["'])([^"']+)\1/gi)].map((m) => m[2]),
];

/**
 * Every URL an HTML page loads: resource attributes (double-quoted, single-quoted or
 * unquoted) and inline `url()`/`@import`.
 *
 * @param markup - HTML source.
 * @returns The URLs found.
 */
const htmlUrls = (markup: string) => [
  // Each tag first, then every resource attribute in it, whatever their order.
  ...[
    ...markup.matchAll(
      // A `>` inside a quoted attribute value does not end the tag.
      /<(?:script|link|img|iframe|source|video|audio|object|embed)\b(?:"[^"]*"|'[^']*'|[^"'>])*>/gi,
    ),
  ]
    .flatMap(([tag]) => [
      ...tag.matchAll(
        /\s(?:src|href|srcset|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      ),
    ])
    // Only one of the three quoting groups matches; the others are undefined.
    .map((match) => match.slice(1, 4).join(""))
    // A `srcset` lists several "url descriptor" candidates.
    .flatMap((value) =>
      value.split(",").map((part) => part.trim().split(/\s+/)[0]),
    ),
  ...cssUrls(markup),
];

/**
 * Where a URL in the stylesheet points to on disk, resolved like the browser does against
 * the served `/landing.css` (so `fonts/x`, `./fonts/x`, `../fonts/x` and `/fonts/x` agree).
 *
 * @param url - URL as written in the stylesheet.
 * @returns The file path under `public`.
 */
const servedPath = (url: string) =>
  join(
    publicDir,
    decodeURIComponent(
      new URL(url.trim(), "https://landing.invalid/landing.css").pathname,
    ),
  );

describe("landing assets (ADR 037)", () => {
  it("should not load scripts, styles or fonts from other origins", () => {
    expect(htmlUrls(html).filter(isExternal)).toEqual([]);
  });

  it("should not load anything from other origins in its stylesheets", () => {
    expect(cssUrls(inputCss).filter(isExternal)).toEqual([]);
    expect(cssUrls(landingCss).filter(isExternal)).toEqual([]);
  });

  it("should detect external URLs however they are quoted", () => {
    expect(
      cssUrls(
        "@import\"https://x.test/h.css\"; a{background:url(https://x.test/a.png)} @import 'https://x.test/b.css'; b{src:url('//x.test/f.woff2')} c{background:url(\"https://x.test/a(1).png\")}",
      ).filter(isExternal),
    ).toHaveLength(5);
    expect(
      htmlUrls(
        `<script src="https://x.test/q.js?q=>"></script><img alt="a > b" src="https://x.test/g.png"><img src="/local.png" srcset="https://x.test/e.png 1x"><img srcset="/local.png 1x, https://x.test/d.png 2x"><script src='https://x.test/a.js'></script><img alt="" src=//x.test/b.png><link rel="stylesheet" href="https://x.test/c.css">`,
      ).filter(isExternal),
    ).toHaveLength(7);
  });

  it("should resolve stylesheet paths like the browser", () => {
    const font = join(publicDir, "fonts/x.woff2");
    expect(servedPath("../fonts/x.woff2")).toBe(font);
    expect(servedPath("./fonts/x.woff2?v=1")).toBe(font);
    expect(servedPath("/fonts/x.woff2")).toBe(font);
  });

  it("should self-host every file its stylesheet declares", () => {
    const files = cssUrls(inputCss).filter(
      (url) => !isExternal(url) && !url.trim().startsWith("data:"),
    );

    expect(files.some((url) => url.includes("fonts/"))).toBe(true);
    for (const file of files) {
      expect(existsSync(servedPath(file)), file).toBe(true);
    }
  });

  it("should ship a landing.css built from the current markup (run `pnpm landing:css`)", async () => {
    expect(landingCss).toBe(await buildLandingCss());
  });
});
