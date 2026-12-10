import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss, { type Config } from "tailwindcss";

const require = createRequire(__filename);
const inputPath = join(__dirname, "input.css");
const outputPath = join(__dirname, "..", "public", "landing.css");

/**
 * Compiles the landing's Tailwind CSS from `landing/input.css` and the classes used in
 * `public/landing-content.html` (ADR 037).
 *
 * @returns {Promise<string>} The CSS that `public/landing.css` must contain.
 * @throws {Error} If Tailwind or PostCSS fail to compile the input.
 */
export async function buildLandingCss(): Promise<string> {
  const config = require("./tailwind.config.cjs") as Config;
  const result = await postcss([tailwindcss(config)]).process(
    readFileSync(inputPath, "utf8"),
    { from: inputPath, to: outputPath },
  );
  return result.css;
}

// `pnpm landing:css`: regenerate public/landing.css.
if (require.main === module) {
  buildLandingCss()
    .then((css) => {
      writeFileSync(outputPath, css);
      process.stdout.write(`Wrote ${outputPath}\n`);
    })
    .catch((err: unknown) => {
      console.error(err);
      process.exit(1);
    });
}
