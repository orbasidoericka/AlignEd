// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import {
  hasCode,
  interestProfile,
  isValidTieOrder,
  nextTieQuestion,
  passwordSuffix,
  storedCodeValue,
  tieOrderFromPicks,
} from "./profile";
import type { RiasecScores } from "@/store/useAssessmentStore";

// Scores in R, I, A, S, E, C order.
const scores = (
  r: number,
  i: number,
  a: number,
  s: number,
  e: number,
  c: number,
): RiasecScores => ({
  realistic: r,
  investigative: i,
  artistic: a,
  social: s,
  enterprising: e,
  conventional: c,
});

const profile = (...v: [number, number, number, number, number, number]) =>
  interestProfile(scores(...v), 7);

describe("interestProfile", () => {
  it("gives an ordered code when the top three are distinct", () => {
    const p = profile(1, 6, 5, 4, 0, 2);
    expect(p.status).toBe("clear");
    expect(p.code).toEqual(["I", "A", "S"]);
    expect(p.shown).toEqual(["I", "A", "S"]);
    expect(hasCode(p)).toBe(true);
    expect(storedCodeValue(p)).toBe("IAS");
    expect(passwordSuffix(p)).toBe("IAS");
  });

  it("keeps a short code and never pads it with zero-score types", () => {
    const one = profile(0, 0, 4, 0, 0, 0);
    expect(one.status).toBe("clear");
    expect(one.code).toEqual(["A"]);
    const two = profile(0, 3, 0, 5, 0, 0);
    expect(two.status).toBe("clear");
    expect(two.code).toEqual(["S", "I"]);
    expect(two.others.flatMap((t) => t.letters)).toEqual(["R", "A", "E", "C"]);
  });

  it("shows a tie inside a settled top three as tied, with no code", () => {
    const p = profile(7, 5, 5, 3, 2, 1);
    expect(p.status).toBe("tied");
    expect(p.code).toBeNull();
    expect(p.shown).toEqual(["R", "I", "A"]);
    expect(p.tiers[1]).toMatchObject({ letters: ["I", "A"], tied: true, firstPlace: 2 });
    expect(storedCodeValue(p)).toBe("TIED");
    expect(passwordSuffix(p)).toBe("RIA");
  });

  it("shows two tied positive types as tied, not as a two-letter code", () => {
    const p = profile(3, 0, 0, 3, 0, 0);
    expect(p.status).toBe("tied");
    expect(p.code).toBeNull();
    expect(p.shown).toEqual(["R", "S"]);
  });

  it("is unresolved when four or more types compete for the top three, and keeps them all", () => {
    const boundary = profile(7, 6, 5, 5, 2, 1);
    expect(boundary.status).toBe("unresolved");
    expect(boundary.code).toBeNull();
    expect(boundary.shown).toEqual(["R", "I", "A", "S"]);

    const wide = profile(7, 5, 5, 5, 2, 1);
    expect(wide.status).toBe("unresolved");
    expect(wide.shown).toEqual(["R", "I", "A", "S"]);

    const top = profile(5, 5, 5, 5, 0, 0);
    expect(top.status).toBe("unresolved");
    expect(top.shown).toEqual(["R", "I", "A", "S"]);
    expect(storedCodeValue(top)).toBe("TIED");
  });

  it("calls six equal scores from 1 to 6 undifferentiated", () => {
    const p = profile(4, 4, 4, 4, 4, 4);
    expect(p.status).toBe("undifferentiated");
    expect(p.code).toBeNull();
    expect(p.shown).toHaveLength(6);
    expect(p.others).toEqual([]);
    expect(storedCodeValue(p)).toBe("TIED");
    expect(passwordSuffix(p)).toBe("RIASEC");
  });

  it("keeps the all-Yes and all-No results as they were", () => {
    const all = profile(7, 7, 7, 7, 7, 7);
    expect(all.status).toBe("all");
    expect(all.shown).toHaveLength(6);
    expect(storedCodeValue(all)).toBe("ALL");
    expect(passwordSuffix(all)).toBe("ALL");
    const none = profile(0, 0, 0, 0, 0, 0);
    expect(none.status).toBe("none");
    expect(none.shown).toEqual([]);
    expect(storedCodeValue(none)).toBe("NONE");
    expect(passwordSuffix(none)).toBe("NONE");
  });

  it("keeps ties among the other types visible", () => {
    const p = profile(7, 6, 5, 2, 2, 0);
    expect(p.status).toBe("clear");
    const others = p.others.map((t) => [t.letters, t.tied]);
    expect(others).toEqual([
      [["S", "E"], true],
      [["C"], false],
    ]);
  });

  it("is deterministic and never invents a code for an unordered profile", () => {
    for (let n = 0; n < 2000; n++) {
      const v = Array.from({ length: 6 }, (_, k) => ((n * (k + 3) + k * 7) >> k) % 8) as [
        number, number, number, number, number, number,
      ];
      const first = profile(...v);
      expect(profile(...v)).toEqual(first);
      if (first.status !== "clear") expect(first.code).toBeNull();
      if (first.status === "clear") expect(first.code!.length).toBeLessThanOrEqual(3);
      if (first.status === "clear" || first.status === "tied" || first.status === "unresolved") {
        const positive = v.filter((x) => x > 0).length;
        expect(first.shown.length).toBeLessThanOrEqual(positive);
      }
      if (first.status === "unresolved") expect(first.shown.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("optional tie order (FR-4.2)", () => {
  const ordered = (
    v: [number, number, number, number, number, number],
    order: Parameters<typeof interestProfile>[2],
  ) => interestProfile(scores(...v), 7, order);

  it("turns a tied profile into the student's code, keeping the tie in the tiers", () => {
    const p = ordered([7, 5, 5, 3, 2, 1], ["R", "A", "I"]);
    expect(p.status).toBe("clear");
    expect(p.chosenOrder).toBe(true);
    expect(p.code).toEqual(["R", "A", "I"]);
    expect(p.shown).toEqual(["R", "A", "I"]);
    expect(p.tiers[1]).toMatchObject({ letters: ["I", "A"], tied: true });
    expect(passwordSuffix(p)).toBe("RAI");
    // The saved row records the tie, never the student's order.
    expect(storedCodeValue(p)).toBe("TIED");
  });

  it("ignores an order that moves a type out of its own tier", () => {
    const p = ordered([7, 5, 5, 3, 2, 1], ["I", "R", "A"]);
    expect(p.status).toBe("tied");
    expect(p.chosenOrder).toBe(false);
  });

  it("ignores partial, repeated, stale and foreign orders", () => {
    for (const order of [
      ["R", "A"],
      ["R", "A", "A"],
      ["R", "A", "S"],
      [],
    ] as const) {
      expect(ordered([7, 5, 5, 3, 2, 1], order).status).toBe("tied");
    }
  });

  it("ignores any order on a profile with nothing to arrange", () => {
    expect(ordered([1, 6, 5, 4, 0, 2], ["I", "S", "A"]).code).toEqual(["I", "A", "S"]);
    expect(ordered([4, 4, 4, 4, 4, 4], ["R", "I", "A"]).status).toBe("undifferentiated");
    expect(ordered([7, 7, 7, 7, 7, 7], ["R", "I", "A"]).status).toBe("all");
  });

  it("lets the student pick which competing types take the last places (unresolved)", () => {
    // R 7, then A, E and C on 6: three types for two places.
    const p = ordered([7, 0, 6, 0, 6, 6], ["R", "E", "C"]);
    expect(p.status).toBe("clear");
    expect(p.chosenOrder).toBe(true);
    expect(p.code).toEqual(["R", "E", "C"]);
    expect(p.shown).toEqual(["R", "E", "C"]);
    // The one left out moves to "See the other types", still marked tied.
    expect(p.others[0]).toMatchObject({ letters: ["A"], score: 6, tied: true });
    expect(storedCodeValue(p)).toBe("TIED");
    // Two of the three, not all three, and none from outside the tier.
    expect(ordered([7, 0, 6, 0, 6, 6], ["R", "E", "A", "C"]).status).toBe("unresolved");
    expect(ordered([7, 0, 6, 0, 6, 6], ["R", "E", "S"]).status).toBe("unresolved");
    expect(ordered([7, 0, 6, 0, 6, 6], ["E", "R", "C"]).status).toBe("unresolved");
  });

  it("asks twice for two open places among three competitors, then stops", () => {
    const base = profile(7, 0, 6, 0, 6, 6);
    expect(nextTieQuestion(base, [])).toEqual({ place: 2, candidates: ["A", "E", "C"], score: 6 });
    expect(nextTieQuestion(base, ["E"])).toEqual({ place: 3, candidates: ["A", "C"], score: 6 });
    expect(tieOrderFromPicks(base, ["E"])).toBeNull();
    expect(tieOrderFromPicks(base, ["E", "A"])).toEqual(["R", "E", "A"]);
  });

  it("offers every type tied into the top three, even four or more, to pick from", () => {
    // R, I, A and S all on 6: nobody leads, and three places go to four types.
    const base = profile(6, 6, 6, 6, 0, 0);
    expect(base.status).toBe("unresolved");
    expect(nextTieQuestion(base, [])).toEqual({
      place: 1,
      candidates: ["R", "I", "A", "S"],
      score: 6,
    });
    expect(nextTieQuestion(base, ["S", "A"])).toEqual({
      place: 3,
      candidates: ["R", "I"],
      score: 6,
    });
    expect(tieOrderFromPicks(base, ["S", "A", "R"])).toEqual(["S", "A", "R"]);
    const chosen = interestProfile(scores(6, 6, 6, 6, 0, 0), 7, ["S", "A", "R"]);
    expect(chosen.code).toEqual(["S", "A", "R"]);
    expect(chosen.others[0]).toMatchObject({ letters: ["I"], score: 6 });
  });

  it("asks nothing for an undifferentiated profile", () => {
    expect(nextTieQuestion(profile(4, 4, 4, 4, 4, 4), [])).toBeNull();
    expect(tieOrderFromPicks(profile(4, 4, 4, 4, 4, 4), [])).toBeNull();
  });

  it("asks once for a two-way tie and fills the last type itself", () => {
    const base = profile(7, 5, 5, 3, 2, 1);
    expect(nextTieQuestion(base, [])).toEqual({ place: 2, candidates: ["I", "A"], score: 5 });
    expect(tieOrderFromPicks(base, [])).toBeNull();
    expect(nextTieQuestion(base, ["A"])).toBeNull();
    expect(tieOrderFromPicks(base, ["A"])).toEqual(["R", "A", "I"]);
  });

  it("asks twice for a three-way tie", () => {
    const base = profile(0, 6, 0, 6, 6, 0);
    expect(nextTieQuestion(base, [])?.place).toBe(1);
    expect(nextTieQuestion(base, ["S"])).toEqual({ place: 2, candidates: ["I", "E"], score: 6 });
    expect(tieOrderFromPicks(base, ["S", "E"])).toEqual(["S", "E", "I"]);
    expect(isValidTieOrder(base, ["S", "E", "I"])).toBe(true);
  });

  it("stops at a pick that does not fit, and asks nothing on an untied profile", () => {
    const base = profile(7, 5, 5, 3, 2, 1);
    expect(nextTieQuestion(base, ["S"])?.place).toBe(2);
    expect(nextTieQuestion(profile(1, 6, 5, 4, 0, 2), [])).toBeNull();
    expect(tieOrderFromPicks(profile(1, 6, 5, 4, 0, 2), [])).toBeNull();
  });
});
