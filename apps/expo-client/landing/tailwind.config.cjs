/**
 * Tailwind build for the landing iframe (`public/landing-content.html`), compiled to
 * `public/landing.css` by `pnpm landing:css` (ADR 037).
 *
 * The landing used to load the Tailwind Play CDN, which sent every visitor's IP to a third
 * party. Colours are not fixed here: the page injects them at runtime as `--color-<name>` and
 * `--color-<name>-rgb` from the theme tokens the app passes in the URL, so the CSS reads them
 * through those variables (the `-rgb` form keeps opacity modifiers such as `bg-primary/10`).
 */

/** Colour names the landing uses (keys of `defaultTokens.colors` and `themeTokens.colors`). */
const COLORS = [
  "primary",
  "on-primary",
  "on-primary-fixed-variant",
  "secondary",
  "on-secondary",
  "tertiary",
  "on-tertiary",
  "background",
  "surface",
  "on-surface",
  "on-surface-variant",
  "outline-variant",
  "primary-fixed",
  "primary-fixed-dim",
  "secondary-fixed",
  "secondary-fixed-dim",
  "tertiary-fixed",
  "surface-container",
  "surface-container-low",
];

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [`${__dirname}/../public/landing-content.html`],
  theme: {
    extend: {
      colors: Object.fromEntries(
        COLORS.map((name) => [
          name,
          `rgba(var(--color-${name}-rgb), <alpha-value>)`,
        ]),
      ),
      fontFamily: {
        headline: ["var(--font-headline)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
      },
      // Same values as `themeTokens.borderRadius` (src/theme/themeConfig.ts).
      borderRadius: {
        DEFAULT: "1rem",
        lg: "2rem",
        xl: "3rem",
        full: "9999px",
      },
    },
  },
  plugins: [
    require("@tailwindcss/forms"),
    require("@tailwindcss/container-queries"),
  ],
};
