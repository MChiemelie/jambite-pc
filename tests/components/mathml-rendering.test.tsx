import fs from "node:fs";
import path from "node:path";
import { act } from "@testing-library/react";
import parse from "html-react-parser";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

const MATHML_NS = "http://www.w3.org/1998/Math/MathML";

type Question = {
  id: number;
  section: string;
  question?: string;
  solution?: string;
  subject?: string;
};

const bankPath = path.resolve(process.cwd(), "public/data/questions.json");
const bank = JSON.parse(fs.readFileSync(bankPath, "utf8")) as Question[];

// The exact records the earlier report called out, plus the complete MathML set.
const CALLED_OUT_IDS = [200076, 200096, 2001123];
const mathRecords = bank.filter(
  (r) => typeof r.section === "string" && /<math(?:\s|>)/i.test(r.section),
);

const mounted: { root: Root; container: HTMLDivElement }[] = [];

afterEach(() => {
  for (const { root, container } of mounted) {
    act(() => root.unmount());
    container.remove();
  }
  mounted.length = 0;
});

/** Render a real section string exactly the way practice/question.tsx does. */
function renderSection(section: string): HTMLDivElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  act(() => {
    root.render(
      <>{parse(section.charAt(0).toUpperCase() + section.slice(1))}</>,
    );
  });
  return container;
}

describe("MathML section rendering (React 19 + html-react-parser + jsdom)", () => {
  it("finds the 96 real MathML section records, including the called-out ids", () => {
    expect(mathRecords.length).toBe(96);
    for (const id of CALLED_OUT_IDS) {
      expect(mathRecords.some((r) => r.id === id)).toBe(true);
    }
  });

  it("gives every <math> in every MathML section a MathML namespaceURI", () => {
    const skippedMalformed: number[] = [];
    let mathElementsChecked = 0;

    for (const record of mathRecords) {
      const container = renderSection(record.section);
      const mathNodes = Array.from(container.querySelectorAll("math"));

      // Explicitly skip a record that did not produce a <math> element at all
      // (that would be malformed data, not a rendering result) and report it.
      if (mathNodes.length === 0) {
        skippedMalformed.push(record.id);
        continue;
      }

      for (const math of mathNodes) {
        mathElementsChecked += 1;
        expect(math.namespaceURI).toBe(MATHML_NS);
      }
    }

    // Real bank: zero malformed records, so all 96 were asserted, not skipped.
    expect(skippedMalformed).toEqual([]);
    expect(mathElementsChecked).toBeGreaterThanOrEqual(mathRecords.length);

    // eslint-disable-next-line no-console
    console.log(
      `[mathml] checked ${mathElementsChecked} <math> nodes across ${mathRecords.length} sections; skipped ${skippedMalformed.length} malformed records`,
    );
  });

  it("gives nested mfrac/mn descendants the MathML namespace too", () => {
    let mfracChecked = 0;
    let mnChecked = 0;

    for (const record of mathRecords) {
      const container = renderSection(record.section);
      for (const el of Array.from(container.querySelectorAll("mfrac"))) {
        mfracChecked += 1;
        expect(el.namespaceURI).toBe(MATHML_NS);
      }
      for (const el of Array.from(container.querySelectorAll("mn"))) {
        mnChecked += 1;
        expect(el.namespaceURI).toBe(MATHML_NS);
      }
    }

    expect(mfracChecked).toBeGreaterThan(0);
    expect(mnChecked).toBeGreaterThan(0);

    // eslint-disable-next-line no-console
    console.log(
      `[mathml] nested elements verified: ${mfracChecked} <mfrac>, ${mnChecked} <mn> — all namespaceURI=${MATHML_NS}`,
    );
  });
});
