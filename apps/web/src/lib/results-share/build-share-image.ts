// Copyright (c) 2026 EdTech. All rights reserved.

import type { InterestProfile } from "@/lib/riasec/profile";
import {
  formatHollandCode,
  TRAIT_META,
  traitForLetter,
  UNIFORM_RESULT_MESSAGE,
} from "@/lib/riasec/scoring";
import { TRAIT_SHADE_KEEP } from "@/lib/riasec/letter-chip-styles";
import { TRAIT_LABEL_FIL } from "@/lib/riasec/results-fil";
import type { RiasecLetter } from "@/lib/riasec/types";
import type { QuestionLanguage } from "@/lib/riasec/questions";

// The picture behind "Share my results" (PRD FR-12). Drawn in the browser and
// never uploaded. The content below is the whole card, so anything added here
// is published by the student: no name, school, scores or ranking words.

export interface ShareCardContent {
  title: string;
  code: string;
  // Drawn in place of the code when the result has none (tied, unresolved or
  // undifferentiated): a plain line, never a ranking.
  note?: string;
  traits: { letter: RiasecLetter; label: string }[];
  // The all-Yes / all-No paragraph, drawn in place of the code and badges.
  message?: string;
  footer: string;
}

export function shareCardContent(
  profile: InterestProfile,
  language: QuestionLanguage = "en",
): ShareCardContent {
  const fil = language === "fil";
  const footer = fil
    ? "AlignEd · mga interes sa karera ng RIASEC"
    : "AlignEd · RIASEC career interests";
  if (profile.status === "all" || profile.status === "none") {
    // English in both languages, like the results page.
    return {
      title: fil ? "Aking resulta sa RIASEC" : "My RIASEC results",
      code: "",
      traits: [],
      message: UNIFORM_RESULT_MESSAGE[profile.status],
      footer,
    };
  }
  const traits = profile.shown.map((letter) => {
    const trait = traitForLetter(letter);
    return {
      letter,
      label: fil ? TRAIT_LABEL_FIL[trait] : TRAIT_META[trait].label,
    };
  });
  if (profile.status === "clear") {
    return {
      title: fil ? "Aking Holland Code" : "My Holland Code",
      code: formatHollandCode(profile.code ?? []),
      traits,
      footer,
    };
  }
  // A tie inside the top three is still shown as a code, its tied letters
  // in display order and not ranked (PRD FR-4.2). The card shows no ranks,
  // so it needs no tie note.
  if (profile.status === "tied") {
    return {
      title: fil ? "Aking Holland Code" : "My Holland Code",
      code: formatHollandCode(profile.shown),
      traits,
      footer,
    };
  }
  return {
    title: fil ? "Aking mga interes sa RIASEC" : "My RIASEC interests",
    code: "",
    note:
      profile.status === "undifferentiated"
        ? "All six types were equally endorsed."
        : "These types were equally endorsed, so no ordered code is given.",
    traits,
    footer,
  };
}

export interface SharePalette {
  card: string;
  foreground: string;
  muted: string;
  traitInk: string;
  traits: Record<RiasecLetter, string>;
}

export interface ShareFonts {
  heading: string;
  body: string;
}

const SIZE = 1080;
// The emblem's own viewBox is 448x534.
const BADGE_WIDTH = 252;
const BADGE_HEIGHT = 300;

// Evenly spaced badge centres for one to six types. Up to three keep the
// original size and spacing (1: 540; 2: 360, 720; 3: 220, 540, 860); four to
// six shrink so they still fit the 1080 card.
function badgeLayout(count: number): { centers: number[]; scale: number } {
  const scale = count <= 3 ? 1 : (3 / count) * 0.95;
  const spacing = Math.min(360, count <= 3 ? 320 + (3 - count) * 20 : 960 / count);
  const first = SIZE / 2 - (spacing * (count - 1)) / 2;
  return {
    centers: Array.from({ length: count }, (_, i) => first + i * spacing),
    scale,
  };
}

// A canvas cannot resolve var(), so the tokens are read off the root element.
// The card therefore follows whichever theme the student is using.
function readSharePalette(root: CSSStyleDeclaration): SharePalette {
  const token = (name: string) => root.getPropertyValue(name).trim();
  return {
    card: token("--card"),
    foreground: token("--foreground"),
    muted: token("--muted-foreground"),
    traitInk: token("--trait-foreground"),
    traits: {
      R: token("--trait-r"),
      I: token("--trait-i"),
      A: token("--trait-a"),
      S: token("--trait-s"),
      E: token("--trait-e"),
      C: token("--trait-c"),
    },
  };
}

// An SVG loaded as an image is cut off from the page's CSS, so every colour
// the emblem takes from it has to be written in as a plain value first.
export function emblemMarkup(
  svg: SVGSVGElement,
  colors: { trait: string; ink: string; shade: string },
): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  clone.setAttribute("width", String(BADGE_WIDTH));
  clone.setAttribute("height", String(BADGE_HEIGHT));
  return new XMLSerializer()
    .serializeToString(clone)
    .replaceAll("currentColor", colors.trait)
    .replaceAll("var(--trait-foreground)", colors.ink)
    .replaceAll("var(--trait-shade)", colors.shade);
}

// The emblem's darker rim: the same mix as letterArtStyle, resolved to rgb so
// it survives being written into a standalone SVG.
function traitShade(trait: string, ink: string, keep: number): string {
  const probe = document.createElement("span");
  probe.style.color = `color-mix(in oklab, ${trait} ${keep}%, ${ink})`;
  document.body.append(probe);
  const mixed = getComputedStyle(probe).color;
  probe.remove();

  const pixel = document.createElement("canvas");
  pixel.width = 1;
  pixel.height = 1;
  const ctx = pixel.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable.");
  ctx.fillStyle = mixed;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

// load/error rather than image.decode(), which is the less forgiving of the
// two for SVG sources.
function loadEmblem(markup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("An emblem could not be loaded."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  });
}

function hexagonPath(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
) {
  ctx.beginPath();
  for (let corner = 0; corner < 6; corner++) {
    const angle = (Math.PI / 3) * corner - Math.PI / 2;
    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);
    if (corner === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// Greedy word wrap to `maxWidth` in the context's current font.
function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const MESSAGE_LINE_HEIGHT = 64;

// `emblems` is null when this browser cannot draw the emblem art: each trait
// then gets a plain hexagon with its letter, so the student still has a card.
export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  content: ShareCardContent,
  palette: SharePalette,
  fonts: ShareFonts,
  emblems: readonly CanvasImageSource[] | null,
) {
  ctx.fillStyle = palette.card;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = palette.foreground;
  ctx.font = `600 56px ${fonts.heading}`;
  ctx.fillText(content.title, SIZE / 2, 150);

  if (content.message) {
    // The paragraph, centred in the space the code and badges would take.
    ctx.font = `700 44px ${fonts.body}`;
    const lines = wrapLines(ctx, content.message, 900);
    const top = 560 - ((lines.length - 1) * MESSAGE_LINE_HEIGHT) / 2;
    lines.forEach((line, index) => {
      ctx.fillText(line, SIZE / 2, top + index * MESSAGE_LINE_HEIGHT);
    });
    ctx.fillStyle = palette.muted;
    ctx.font = `600 36px ${fonts.body}`;
    ctx.fillText(content.footer, SIZE / 2, 960);
    return;
  }

  if (content.note) {
    ctx.font = `700 46px ${fonts.body}`;
    const lines = wrapLines(ctx, content.note, 900);
    const top = 290 - ((lines.length - 1) * 56) / 2;
    lines.forEach((line, index) => {
      ctx.fillText(line, SIZE / 2, top + index * 56);
    });
  } else {
    ctx.font = `800 168px ${fonts.heading}`;
    ctx.fillText(content.code, SIZE / 2, 310);
  }

  const { centers, scale } = badgeLayout(content.traits.length);
  content.traits.forEach(({ letter, label }, index) => {
    const x = centers[index]!;
    if (emblems) {
      const width = BADGE_WIDTH * scale;
      const height = BADGE_HEIGHT * scale;
      ctx.drawImage(emblems[index]!, x - width / 2, 585 - height / 2, width, height);
    } else {
      hexagonPath(ctx, x, 585, 130 * scale);
      ctx.fillStyle = palette.traits[letter];
      ctx.strokeStyle = palette.traits[letter];
      ctx.lineWidth = 16;
      ctx.lineJoin = "round";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.traitInk;
      ctx.font = `800 ${Math.round(120 * scale)}px ${fonts.heading}`;
      ctx.fillText(letter, x, 585 + 4 * scale);
    }

    ctx.fillStyle = palette.foreground;
    ctx.font = `700 ${Math.round(42 * Math.max(scale, 0.7))}px ${fonts.heading}`;
    ctx.fillText(label, x, 800);
  });

  ctx.fillStyle = palette.muted;
  ctx.font = `600 36px ${fonts.body}`;
  ctx.fillText(content.footer, SIZE / 2, 960);
}

// `badges` are the rendered TraitEmblem SVGs, one per code letter, in order.
// For the all-Yes / all-No patterns the card has no badges.
export async function buildShareImage(
  profile: InterestProfile,
  badges: readonly SVGSVGElement[],
  language: QuestionLanguage = "en",
): Promise<File> {
  const root = getComputedStyle(document.documentElement);
  const fonts: ShareFonts = {
    heading: root.getPropertyValue("--font-heading").trim(),
    body: root.getPropertyValue("--font-sans").trim(),
  };
  // A canvas does not wait for a web font: drawing before it has loaded
  // silently uses the fallback. A font that fails is only a plainer card.
  await Promise.allSettled([
    document.fonts.load(`800 168px ${fonts.heading}`),
    document.fonts.load(`700 42px ${fonts.heading}`),
    document.fonts.load(`600 56px ${fonts.heading}`),
    document.fonts.load(`600 36px ${fonts.body}`),
    document.fonts.load(`700 44px ${fonts.body}`),
  ]);

  const palette = readSharePalette(root);
  const content = shareCardContent(profile, language);

  const render = async (
    emblems: readonly HTMLImageElement[] | null,
  ): Promise<File> => {
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable.");
    drawShareCard(ctx, content, palette, fonts, emblems);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("The image could not be encoded.");
    return new File([blob], "aligned-holland-code.png", { type: "image/png" });
  };

  if (content.message) return render(null);

  // Some phone browsers cannot load an SVG into a canvas, or refuse to export
  // a canvas that has one drawn on it. Neither should cost the student the
  // whole card, so both land on the plain version.
  try {
    const emblems = await Promise.all(
      profile.shown.map((letter, index) => {
        const trait = palette.traits[letter];
        const ink = palette.traitInk;
        return loadEmblem(
          emblemMarkup(badges[index]!, {
            trait,
            ink,
            shade: traitShade(trait, ink, TRAIT_SHADE_KEEP[letter]),
          }),
        );
      }),
    );
    return await render(emblems);
  } catch (error) {
    console.warn("Share image: drawing without emblems:", error);
    return render(null);
  }
}
