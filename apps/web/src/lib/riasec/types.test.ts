// Copyright (c) 2026 EdTech. All rights reserved.

import { describe, expect, it } from "vitest";

import {
  isShsStrand,
  isShsTrack,
  isStrandInTrack,
  isValidAge,
  NICKNAME_MAX_LENGTH,
  sanitizeNickname,
  SHS_STRANDS,
  SHS_STRANDS_BY_TRACK,
  SHS_TRACKS,
  STRAND_SHORT_NAME,
  strandLabel,
  strandShortName,
  trackOfStrand,
} from "./types";

describe("SHS tracks and strands", () => {
  it("has the two tracks", () => {
    expect(SHS_TRACKS).toEqual(["Academic", "Tech-Pro"]);
  });

  it("lists 5 Academic and 10 Tech-Pro strands, all in SHS_STRANDS", () => {
    expect(SHS_STRANDS_BY_TRACK.Academic).toHaveLength(5);
    expect(SHS_STRANDS_BY_TRACK["Tech-Pro"]).toHaveLength(10);
    expect(SHS_STRANDS).toHaveLength(15);
    expect(new Set(SHS_STRANDS).size).toBe(15);
  });

  it("puts every strand in exactly one track", () => {
    for (const strand of SHS_STRANDS) {
      const tracks = SHS_TRACKS.filter((track) =>
        isStrandInTrack(track, strand),
      );
      expect(tracks).toEqual([trackOfStrand(strand)]);
    }
  });

  it("derives the track", () => {
    expect(
      trackOfStrand("Science, Technology, Engineering, and Mathematics Cluster"),
    ).toBe("Academic");
    expect(trackOfStrand("Maritime")).toBe("Tech-Pro");
  });

  it("gives every strand a unique short name", () => {
    const names = SHS_STRANDS.map(strandShortName);
    expect(new Set(names).size).toBe(SHS_STRANDS.length);
    expect(Object.keys(STRAND_SHORT_NAME)).toHaveLength(SHS_STRANDS.length);
    expect(
      strandShortName("ICT Support and Computer Programming Technologies"),
    ).toBe("ICT");
  });

  it("rejects the retired strand list and Others", () => {
    for (const old of [
      "Science, Technology, Engineering, and Mathematics (STEM)",
      "General Academic Strand (GAS)",
      "Sports",
      "Others",
    ]) {
      expect(isShsStrand(old)).toBe(false);
    }
    expect(isShsTrack("TVL")).toBe(false);
    expect(isShsTrack("Tech-Pro")).toBe(true);
  });
});

describe("isValidAge", () => {
  it("accepts any age from 15 up", () => {
    for (const age of ["15", "16", "17", "30", "31", "45", "99"]) {
      expect(isValidAge(age)).toBe(true);
    }
  });

  it("rejects ages under 15, blanks, and non-numbers", () => {
    for (const age of ["", "10", "14", "1", "100", "abc"]) {
      expect(isValidAge(age)).toBe(false);
    }
  });
});

describe("strandLabel", () => {
  it("prints the track and the full strand", () => {
    expect(strandLabel("Maritime")).toBe("Tech-Pro: Maritime");
    expect(strandLabel("Field Experience")).toBe("Academic: Field Experience");
  });

  it("is null when nothing is picked", () => {
    expect(strandLabel(null)).toBeNull();
  });
});

describe("sanitizeNickname", () => {
  it("uppercases whatever is typed", () => {
    expect(sanitizeNickname("mari")).toBe("MARI");
  });

  it("keeps hyphens", () => {
    expect(sanitizeNickname("mari-el")).toBe("MARI-EL");
  });

  it("drops digits and other special characters", () => {
    expect(sanitizeNickname("m4r!_e l@")).toBe("MREL");
  });

  it("caps the length at the maximum", () => {
    expect(sanitizeNickname("abcdefghijkl")).toHaveLength(NICKNAME_MAX_LENGTH);
    expect(sanitizeNickname("abcdefghijkl")).toBe("ABCDEFGH");
  });

  it("returns an empty string when nothing valid is typed", () => {
    expect(sanitizeNickname("123 !!")).toBe("");
  });
});
