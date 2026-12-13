import { describe, expect, it } from "vitest";

import {
  buildResultsEmail,
  normalizeEmail,
  parseTakenOn,
  validateRequest,
} from "./email-content";

const scores = {
  realistic: 6,
  investigative: 7,
  artistic: 5,
  social: 2,
  enterprising: 1,
  conventional: 0,
};

const valid = {
  email: "  Mari@Example.com ",
  consent: true,
  website: "",
  results: {
    nickname: "MARI",
    gradeLevel: "11",
    code: ["I", "R", "A"],
    scores,
    maxScore: 7,
    takenOn: "2026-09-30",
  },
};

describe("validateRequest", () => {
  it("ignores a Holland Code the browser sends: the server works it out from the scores", () => {
    const result = validateRequest({
      ...valid,
      results: { ...valid.results, code: ["S", "E", "C"] },
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.results).not.toHaveProperty("code");
  });

  it("accepts a well-formed request and trims the address", () => {
    const result = validateRequest(valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.email).toBe("Mari@Example.com");
  });

  it("rejects a bad address, missing consent, or a non-object body", () => {
    expect(validateRequest({ ...valid, email: "not-an-email" }).ok).toBe(false);
    expect(validateRequest({ ...valid, consent: false }).ok).toBe(false);
    expect(validateRequest("hello").ok).toBe(false);
  });

  it("rejects results that could smuggle in arbitrary text", () => {
    const withResults = (results: object) =>
      validateRequest({ ...valid, results: { ...valid.results, ...results } });
    expect(withResults({ nickname: "<b>hi</b>" }).ok).toBe(false);
    expect(withResults({ gradeLevel: "13" }).ok).toBe(false);
    expect(withResults({ scores: { ...scores, social: 8 } }).ok).toBe(false);
    expect(withResults({ scores: { ...scores, social: "lots" } }).ok).toBe(false);
  });

  it("accepts an optional tie order of up to three distinct letters, and nothing else", () => {
    const withOrder = (tieOrder: unknown) =>
      validateRequest({ ...valid, results: { ...valid.results, tieOrder } });
    const ok = withOrder(["R", "A", "I"]);
    expect(ok.ok && ok.value.results.tieOrder).toEqual(["R", "A", "I"]);
    const absent = validateRequest(valid);
    expect(absent.ok && absent.value.results).not.toHaveProperty("tieOrder");
    expect(withOrder(["R", "R"]).ok).toBe(false);
    expect(withOrder(["X"]).ok).toBe(false);
    expect(withOrder(["R", "I", "A", "S"]).ok).toBe(false);
    expect(withOrder("RAI").ok).toBe(false);
    expect(withOrder(["<b>"]).ok).toBe(false);
  });

  it("passes the honeypot through so the route can quietly drop bots", () => {
    const result = validateRequest({ ...valid, website: "spam.example" });
    expect(result.ok && result.value.website).toBe("spam.example");
  });
});

describe("results ID", () => {
  it("is never carried into the email or its PDF", () => {
    const result = validateRequest({
      ...valid,
      results: { ...valid.results, resultsId: "ALGN-7KQ2-MX9P" },
    });
    expect(result.ok && result.value.results).not.toHaveProperty("resultsId");
  });
});

describe("photos", () => {
  it("ignores a photo sent by an older page, so nothing but the PDF goes out", () => {
    const result = validateRequest({ ...valid, photo: "/9j/2Q==" });
    expect(result.ok).toBe(true);
    expect(result.ok && "photo" in result.value).toBe(false);
  });
});

describe("normalizeEmail", () => {
  it("treats case and spaces as the same address for rate limiting", () => {
    expect(normalizeEmail(" Mari@Example.COM ")).toBe("mari@example.com");
  });
});

describe("assessment date", () => {
  const withTakenOn = (takenOn: unknown) =>
    validateRequest({ ...valid, results: { ...valid.results, takenOn } });

  it("accepts a real calendar date and rejects anything else", () => {
    expect(withTakenOn("2026-09-30").ok).toBe(true);
    expect(withTakenOn("2026-02-30").ok).toBe(false); // no 30 February
    expect(withTakenOn("09/30/2026").ok).toBe(false);
    expect(withTakenOn(undefined).ok).toBe(false);
  });

  it("parses to local midnight, so the password date is the student's day", () => {
    const date = parseTakenOn("2026-09-30")!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 8, 30,
    ]);
  });

  it("only allows the grades the app offers", () => {
    const withGrade = (gradeLevel: unknown) =>
      validateRequest({ ...valid, results: { ...valid.results, gradeLevel } });
    expect(withGrade("12").ok).toBe(true);
    expect(withGrade(null).ok).toBe(true);
    expect(withGrade("Grade <b>11</b>").ok).toBe(false);
  });
});

describe("buildResultsEmail", () => {
  const email = buildResultsEmail({
    nickname: "MARI",
    gradeLevel: "11",
    scores,
    maxScore: 7,
    takenOn: "2026-09-30",
  });

  it("greets the student and names the PDF attachment", () => {
    expect(email.subject).toBe("Your AlignEd results (PDF)");
    expect(email.html).toContain("Hi MARI,");
    expect(email.text).toContain("Hi MARI,");
    expect(email.attachmentName).toBe("AlignEd-results-MARI.pdf");
  });

  it("explains the password rule without giving away the password", () => {
    for (const body of [email.html, email.text]) {
      expect(body).toContain("the letters shown on your results screen");
      // This student's real password must never be in the email.
      expect(body).not.toContain("MARIIRA");
    }
  });

  it("never mentions a photo", () => {
    for (const body of [email.html, email.text]) {
      expect(body).not.toMatch(/photo/i);
    }
  });

  it("keeps the results themselves inside the locked PDF", () => {
    for (const body of [email.html, email.text]) {
      expect(body).not.toContain("I-R-A");
      expect(body).not.toContain("7 / 7");
      expect(body).not.toContain("Marine Biology");
    }
  });

  it("tells the student the address was not kept", () => {
    expect(email.text).toContain("did not keep your address");
  });

  it("covers every result in one password rule, never naming which applies", () => {
    for (const body of [email.html, email.text]) {
      expect(body).toContain("your code letters");
      expect(body).toContain("ALL or NONE");
      expect(body).not.toContain("MARIALL");
    }
  });

  it("closes with the code wording only when there is a clear code", () => {
    const full = { ...scores };
    for (const key of Object.keys(full) as (keyof typeof full)[]) full[key] = 7;
    const uniform = buildResultsEmail({
      nickname: "MARI",
      gradeLevel: "11",
      scores: full,
      maxScore: 7,
      takenOn: "2026-09-30",
    });
    for (const body of [uniform.html, uniform.text]) {
      expect(body).toContain("Your results are a starting point");
      expect(body).not.toContain("Your code is a starting point");
      expect(body).not.toContain("R-I-A");
    }
    expect(email.text).toContain("Your code is a starting point");
  });
});
