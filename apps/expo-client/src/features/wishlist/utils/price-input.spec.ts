import { describe, it, expect } from "vitest";
import { parsePriceInput } from "./price-input";

describe("parsePriceInput", () => {
  it("parses plain integers and dot decimals", () => {
    expect(parsePriceInput("12")).toBe(12);
    expect(parsePriceInput("12.5")).toBe(12.5);
    expect(parsePriceInput("0.99")).toBe(0.99);
  });

  it("treats a comma as the decimal separator (iOS Spanish keypad)", () => {
    expect(parsePriceInput("12,5")).toBe(12.5);
    expect(parsePriceInput("12,50")).toBe(12.5);
    expect(parsePriceInput(",99")).toBe(0.99);
    expect(parsePriceInput("12,")).toBe(12);
  });

  it("treats an apostrophe as the decimal separator", () => {
    expect(parsePriceInput("12'5")).toBe(12.5);
    expect(parsePriceInput("12’5")).toBe(12.5);
  });

  it("uses the last separator as decimal when both kinds appear", () => {
    expect(parsePriceInput("1.234,56")).toBe(1234.56);
    expect(parsePriceInput("1,234.56")).toBe(1234.56);
  });

  it("treats a repeated separator as thousands grouping", () => {
    expect(parsePriceInput("1.234.567")).toBe(1234567);
    expect(parsePriceInput("1,234,567")).toBe(1234567);
  });

  it("ignores surrounding and grouping spaces", () => {
    expect(parsePriceInput("  12,5 ")).toBe(12.5);
    expect(parsePriceInput("1 234,5")).toBe(1234.5);
    expect(parsePriceInput("1\u00a0234,5")).toBe(1234.5);
  });

  it("returns null for empty or non-numeric input", () => {
    expect(parsePriceInput("")).toBeNull();
    expect(parsePriceInput("   ")).toBeNull();
    expect(parsePriceInput(",")).toBeNull();
    expect(parsePriceInput("abc")).toBeNull();
    expect(parsePriceInput("12a")).toBeNull();
    expect(parsePriceInput("-5")).toBeNull();
    expect(parsePriceInput("1.234,5.6")).toBeNull();
  });

  it("rejects separators that do not form valid thousands groups", () => {
    expect(parsePriceInput("12..50")).toBeNull();
    expect(parsePriceInput("12.34.56")).toBeNull();
    expect(parsePriceInput("1.2345.678")).toBeNull();
    expect(parsePriceInput(".234.567")).toBeNull();
    expect(parsePriceInput("12.34,5")).toBeNull();
  });
});
