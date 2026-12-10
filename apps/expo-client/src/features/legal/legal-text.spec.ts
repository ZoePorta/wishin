import { describe, it, expect } from "vitest";
import { parseLegalBody } from "./legal-text";

describe("parseLegalBody", () => {
  it("should split paragraphs on blank lines", () => {
    expect(parseLegalBody("First.\n\nSecond.")).toEqual([
      { type: "paragraph", text: "First." },
      { type: "paragraph", text: "Second." },
    ]);
  });

  it("should turn consecutive dash lines into one list", () => {
    expect(parseLegalBody("- One\n- Two")).toEqual([
      { type: "list", items: ["One", "Two"] },
    ]);
  });

  it("should keep a lead-in line before its list in the same block", () => {
    expect(parseLegalBody("We store:\n- Your email\n- Your lists")).toEqual([
      { type: "paragraph", text: "We store:" },
      { type: "list", items: ["Your email", "Your lists"] },
    ]);
  });

  it("should join wrapped paragraph lines with a space", () => {
    expect(parseLegalBody("A long\nsentence.")).toEqual([
      { type: "paragraph", text: "A long sentence." },
    ]);
  });

  it("should ignore surrounding whitespace and empty blocks", () => {
    expect(parseLegalBody("  \n\nOnly one.  \n\n\n")).toEqual([
      { type: "paragraph", text: "Only one." },
    ]);
  });
});
