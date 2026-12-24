import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { readCatalog, validateCatalog } from "../../scripts/validate-catalog.mjs";
import {
  CATEGORIES,
  METHODOLOGIES,
  THEMES,
  cynefinHits,
  deriveCynefin,
  deriveTetra,
  splitMedium,
  tetraPoints,
  tetraReasons,
} from "./taxonomy";

function book(over = {}) {
  return {
    row: 2, title: "t", author: "a", released: "2020", read: "2021-01-01", medium: "Kindle",
    type: "Knowledge", category: "Psychology", methodology: "",
    themes: ["identity", "ethics", "creativity"], ...over,
  };
}

const catalog = readCatalog();
const row = (title: string) => catalog.find(b => b.title === title)!;

describe("enums", () => {
  it("match the lists in the taxonomy document", () => {
    expect(Object.values(CATEGORIES).map(c => Object.keys(c).length)).toEqual([15, 25, 3]);
    expect(Object.keys(THEMES)).toHaveLength(31);
    expect(METHODOLOGIES).toHaveLength(15);
  });
});

describe("deriveCynefin", () => {
  it.each([
    ["N/A", { type: "Story", category: "Business Fiction", methodology: "TOC", themes: ["chaos"] }],
    ["Clear", { type: "Reference", category: "Business", themes: ["chaos"] }],
    ["Clear", { category: "Organization", methodology: "Scrum" }],
    ["Complicated", { category: "Strategy", themes: ["complexity"] }],
    ["Complicated", { category: "Math", themes: ["chaos"] }],
    ["Complicated", { category: "Organization", methodology: "TOC" }],
    ["Complex", { category: "Organization", themes: ["chaos"] }],
    ["Aporetic", { category: "Philosophy", themes: ["emergence"] }],
    ["Chaotic", { themes: ["chaos"] }],
    ["Complex", { themes: ["emergence"] }],
    ["Confused", {}],
  ])("%s for %o", (domain, over) => {
    expect(deriveCynefin(book(over))).toBe(domain);
  });

  it("puts chaos before complexity, and does not ask about it", () => {
    const both = book({ themes: ["complexity", "chaos", "identity"] });
    expect(deriveCynefin(both)).toBe("Chaotic");
    expect(validateCatalog([both])).toEqual([]);
  });
});

describe("deriveTetra", () => {
  it("The Goal: the rule yields three equal faces, not Delivery + Business", () => {
    const t = deriveTetra(row("The Goal"));
    expect(t).toEqual({ business: 1 / 3, delivery: 1 / 3, design: 0, complexity: 1 / 3 });
  });

  it("Team Topologies: Complexity + Delivery", () => {
    expect(deriveTetra(row("Team Topologies")))
      .toEqual({ business: 0, delivery: 0.5, design: 0, complexity: 0.5 });
  });

  it("counts a category match twice", () => {
    expect(deriveTetra(book({ category: "Design", themes: ["flow", "business-value"] })))
      .toEqual({ business: 0.25, delivery: 0.25, design: 0.5, complexity: 0 });
  });

  it("is all zero without a match, and sums to 1 otherwise", () => {
    expect(deriveTetra(book())).toEqual({ business: 0, delivery: 0, design: 0, complexity: 0 });
    for (const b of catalog) {
      const sum = Object.values(deriveTetra(b)).reduce((a, w) => a + w, 0);
      if (sum !== 0) expect(sum).toBeCloseTo(1, 10);
    }
  });
});

describe("cynefinHits", () => {
  it("leads with the answer of deriveCynefin, for every book in the catalog", () => {
    expect(catalog.length).toBeGreaterThan(1000);
    for (const b of catalog) {
      const said = b.type === "Story" ? "N/A" : cynefinHits(b)[0]?.domain;
      expect(said, b.title).toBe(deriveCynefin(b));
    }
  });

  it("names every rule that fires, in rule order", () => {
    expect(cynefinHits(row("Antifragile"))).toEqual([
      { domain: "Chaotic", reason: "theme chaos", kind: "theme" },
      { domain: "Complex", reason: "theme complexity", kind: "theme" },
    ]);
    expect(cynefinHits(book())).toEqual([{ domain: "Confused", reason: "no rule fires" }]);
    expect(cynefinHits(row("Der Fürst"))[0]).toMatchObject({ domain: "Complicated", kind: "placed" });
  });

  it("lights a story through its themes only", () => {
    const story = { type: "Story", category: "Strategy", methodology: "TOC" };
    expect(cynefinHits(book({ ...story, themes: ["chaos"] })))
      .toEqual([{ domain: "Chaotic", reason: "theme chaos", kind: "theme" }]);
    expect(cynefinHits(book(story))).toEqual([]);
  });

  // Pinned on 88b7024. A change to the catalog or to a rule moves it: then update it, on purpose.
  it("leaves deriveCynefin and deriveTetra answering as before, for every book", () => {
    const answers = JSON.stringify(catalog.map(b => [deriveCynefin(b), deriveTetra(b)]));
    expect(createHash("sha256").update(answers).digest("hex"))
      .toBe("9b5a82e9ec2ca0bddb359a04637290291640565c52ffab150272275a8529f0fc");
  });
});

describe("tetraPoints and tetraReasons", () => {
  it("are what deriveTetra normalizes, for every book", () => {
    for (const b of catalog) {
      const points = Object.values(tetraPoints(b));
      const total = points.reduce((a, p) => a + p, 0) || 1;
      expect(Object.values(deriveTetra(b)), b.title).toEqual(points.map(p => p / total));
    }
  });

  it("name shelf and themes, strongest face first, and nothing without a match", () => {
    expect(tetraReasons(row("The Odyssey"))).toBe("Business, because of theme strategy.");
    expect(tetraReasons(row("Thinking in Systems"))).toBe(
      "Complexity, because of shelf Systems Thinking and themes complexity, emergence, systems-thinking. " +
      "Delivery, because of theme flow.");
    expect(tetraReasons(book())).toBe("");
  });
});

describe("splitMedium", () => {
  it("lists each medium once per work", () => {
    expect(splitMedium("Audible|Kindle")).toEqual(["Audible", "Kindle"]);
    expect(splitMedium("Kindle")).toEqual(["Kindle"]);
    expect(splitMedium("")).toEqual([]);
  });
});

describe("validateCatalog", () => {
  const checks = (...books: ReturnType<typeof book>[]) =>
    validateCatalog(books).map(f => `${f.level}:${f.check}`);

  it("passes a clean row", () => {
    expect(checks(book())).toEqual([]);
  });

  it.each([
    ["stray type", { type: "Essay" }],
    ["stray category", { category: "Digital" }],
    ["type/category mismatch", { category: "Biography" }],
    ["stray methodology", { methodology: "Waterfall" }],
    ["stray medium", { medium: "Kindle|Paper" }],
    ["stray theme", { themes: ["identity", "ethics", "innovation"] }],
    ["repeated theme", { themes: ["identity", "ethics", "ethics"] }],
  ])("reports a violation: %s", (check, over) => {
    expect(checks(book(over))).toEqual([`violation:${check}`]);
  });

  it("only asks for review where a human must look", () => {
    expect(checks(book({ released: "" }))).toEqual(["review:missing year"]);
    const reference = { type: "Reference", category: "Technical" };
    expect(checks(book({ ...reference, themes: ["digital", "agile"] }))).toEqual([]);
    expect(checks(book({ ...reference, themes: ["digital"] }))).toEqual(["review:fewer than 3 themes"]);
    expect(checks(book({ themes: ["digital", "agile"] }))).toEqual(["review:fewer than 3 themes"]);
  });

  it("finds the same work twice", () => {
    expect(checks(book(), book({ row: 3, title: "T!" }))).toEqual([]);
    expect(checks(book(), book({ row: 3, title: "T" }))).toEqual(["violation:duplicate work"]);
  });
});
