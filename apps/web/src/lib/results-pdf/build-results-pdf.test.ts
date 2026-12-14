import { describe, expect, it } from "vitest";

import { UNIFORM_RESULT_MESSAGE } from "@/lib/riasec/scoring";

import { buildResultsPdf } from "./build-results-pdf";

const input = {
  nickname: "MARI",
  gradeLevel: "11",
  strand: "Academic: Science, Technology, Engineering, and Mathematics Cluster",
  age: "17",
  scores: {
    realistic: 6,
    investigative: 7,
    artistic: 5,
    social: 2,
    enterprising: 1,
    conventional: 0,
  },
  maxScore: 7,
  takenOn: new Date(2026, 8, 30),
  password: "MARIIRA",
  ownerPassword: "owner-secret",
};

describe("buildResultsPdf", () => {
  it("encrypts with the student's password using AES-256", () => {
    const doc = buildResultsPdf(input);
    expect(doc.userPassword).toBe("MARIIRA");
    // PDF 1.7 extension level 3 is what makes PDFKit use AES-256.
    expect(doc.version).toBe("1.7ext3");
  });

  it("lets the student print and copy, but not edit", () => {
    const doc = buildResultsPdf(input);
    // A separate owner password, or PDFKit forbids everything.
    expect(doc.ownerPassword).toBe("owner-secret");
    expect(doc.permissions).toMatchObject({
      printing: "highResolution",
      copying: true,
      modifying: false,
    });
  });

  it("includes the Holland Code, every score, and the code's majors", () => {
    const text = JSON.stringify(buildResultsPdf(input).content);
    expect(text).toContain("I-R-A");
    expect(text).toContain(
      "MARI · 17 years old · Grade 11 · Academic: Science, Technology, Engineering, and Mathematics Cluster\"",
    );
    // No school, and no results ID.
    expect(text).not.toContain("Results ID");
    expect(text).toContain("7 / 7");
    expect(text).toContain("0 / 7");
    // One major from each code letter's pathway sheet entry.
    expect(text).toContain("Marine Biology");
    expect(text).toContain("Construction");
    expect(text).toContain("Photography");
    // Letters outside the code are scored but not expanded.
    expect(text).not.toContain("Accounting");
  });

  const flat = (value: number) => ({
    realistic: value,
    investigative: value,
    artistic: value,
    social: value,
    enterprising: value,
    conventional: value,
  });

  it("swaps the code for the all-Yes paragraph and lists all six types", () => {
    const text = JSON.stringify(
      buildResultsPdf({ ...input, scores: flat(7) }).content,
    );
    expect(text).toContain(UNIFORM_RESULT_MESSAGE.all);
    expect(text).not.toContain("R-I-A");
    expect(text).toContain("MAJORS AND PATHWAYS FOR ALL SIX TYPES");
    expect(text).toContain("Accounting");
    expect(text).toContain("Marine Biology");
  });

  it("prints a short code with its note, and only its letters' majors", () => {
    const text = JSON.stringify(
      buildResultsPdf({
        ...input,
        scores: { ...flat(0), realistic: 3, social: 2 },
        password: "MARIRS",
      }).content,
    );
    expect(text).toContain("R-S");
    expect(text).not.toContain("R-S-");
    expect(text).toContain(
      "Only Realistic and Social got Yes answers, so your code has two letters.",
    );
    expect(text).toContain("Construction");
    expect(text).not.toContain("Marine Biology");
  });

  it("states what the results do not measure and that scores are provisional", () => {
    const ordinary = JSON.stringify(buildResultsPdf(input).content);
    expect(ordinary).toContain("decide admission eligibility");
    expect(ordinary).toContain("provisional indicators");
    expect(ordinary).not.toContain("inconclusive");
    expect(ordinary).not.toContain("strongest");
  });

  it("puts the tie statement in place of a code when the top three tie inside", () => {
    const text = JSON.stringify(
      buildResultsPdf({
        ...input,
        scores: { ...flat(0), realistic: 7, investigative: 5, artistic: 5, social: 3 },
        password: "MARITIED",
      }).content,
    );
    expect(text).toContain("YOUR HOLLAND CODE");
    expect(text).not.toContain("YOUR TOP INTERESTS");
    expect(text).toContain("Your assessment results show tied scores: Investigative and Artistic were equally endorsed (5). Because of this tie, your top three interest types cannot be put in a distinct order, so no Holland Code is given.");
    expect(text).toContain("Each list comes from that one type alone");
    expect(text).toContain("Thinkers (tied)");
    expect(text).not.toContain("Your Holland Code is");
    expect(text).not.toContain("R-I-A");
    expect(text).toContain("MAJORS AND PATHWAYS FOR THE TYPES SHOWN");
  });

  it("shows every competing type, and says no code is given, when four types compete", () => {
    const text = JSON.stringify(
      buildResultsPdf({
        ...input,
        scores: { ...flat(0), realistic: 7, investigative: 6, artistic: 5, social: 5, enterprising: 2 },
        password: "MARITIED",
      }).content,
    );
    expect(text).toContain("Artistic and Social were equally endorsed (5)");
    expect(text).toContain("so no Holland Code is given");
    expect(text).toContain("retake the assessment");
    expect(text).not.toContain("invalid");
    // Every type in the competition is expanded; types outside it are only scored.
    expect(text).toContain("Counseling");
    expect(text).toContain("Photography");
    expect(text).not.toContain("Accounting");
  });

  it("calls six equal scores tied, with no code, and lists all six types", () => {
    const text = JSON.stringify(
      buildResultsPdf({ ...input, scores: flat(4), password: "MARITIED" }).content,
    );
    expect(text).toContain("all six types were equally endorsed (4), so no type stands out and no Holland Code is given");
    expect(text).toContain("MAJORS AND PATHWAYS FOR ALL SIX TYPES");
    expect(text).not.toContain("Your Holland Code is");
  });

  it("swaps the code for the all-No paragraph and lists no pathways", () => {
    const text = JSON.stringify(
      buildResultsPdf({ ...input, scores: flat(0) }).content,
    );
    expect(text).toContain(UNIFORM_RESULT_MESSAGE.none);
    expect(text).not.toContain("R-I-A");
    expect(text).not.toContain("MAJORS AND PATHWAYS");
    expect(text).not.toContain("Marine Biology");
  });
});
