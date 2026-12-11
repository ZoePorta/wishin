/** Characters accepted as decimal or grouping separators in a typed price. */
const SEPARATORS = /[.,'’]/g;

/** Whitespace used as thousands grouping (plain, no-break and narrow no-break spaces). */
const GROUPING_SPACES = /[\s\u00a0\u202f]/g;

/**
 * Removes thousands separators from the integer part of a price, checking
 * that they form real groups: 1–3 leading digits, then groups of exactly 3.
 *
 * @param integerPart - Digits with grouping separators, e.g. `1.234.567`.
 * @returns The digits alone, or `null` when the grouping is not valid
 *   (e.g. `12..50` or `12.34.56`).
 */
function removeThousandsGrouping(integerPart: string): string | null {
  const [first, ...rest] = integerPart.split(SEPARATORS);
  const valid =
    /^\d{1,3}$/.test(first) && rest.every((group) => /^\d{3}$/.test(group));
  return valid ? first + rest.join("") : null;
}

/**
 * Parses a price typed by the user into a number, whatever decimal separator
 * their keyboard offers.
 *
 * The iOS decimal keypad only shows the locale's separator (a comma in Spain),
 * and `parseFloat` stops at the comma, dropping the decimals. Rules:
 * - `.`, `,` and `'` (or `’`) are all separators; spaces are ignored.
 * - A single separator is the decimal one (`12,5` → 12.5).
 * - With different separators, the last one is decimal and the rest group
 *   thousands (`1.234,56` → 1234.56, `1,234.56` → 1234.56).
 * - The same separator repeated only groups thousands (`1.234.567` → 1234567).
 * - Grouping separators must form groups of three digits (`12..50` is invalid).
 *
 * @param input - The raw text of the price field.
 * @returns The price as a non-negative number, or `null` when the text is
 *   empty or is not a valid price.
 */
export function parsePriceInput(input: string): number | null {
  const compact = input.replace(GROUPING_SPACES, "");
  if (!/^[\d.,'’]*$/.test(compact) || !/\d/.test(compact)) return null;

  const separators: string[] = compact.match(SEPARATORS) ?? [];
  const distinct = new Set(separators);
  const last = separators[separators.length - 1];

  let normalized: string;
  if (separators.length === 0) {
    normalized = compact;
  } else if (separators.length === 1) {
    normalized = compact.replace(SEPARATORS, ".");
  } else if (distinct.size === 1) {
    const digits = removeThousandsGrouping(compact);
    if (digits === null) return null;
    normalized = digits;
  } else {
    // The decimal separator must appear only once, at the end.
    if (separators.indexOf(last) !== separators.length - 1) return null;
    const decimalIndex = compact.lastIndexOf(last);
    const digits = removeThousandsGrouping(compact.slice(0, decimalIndex));
    if (digits === null) return null;
    normalized = digits + "." + compact.slice(decimalIndex + 1);
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
