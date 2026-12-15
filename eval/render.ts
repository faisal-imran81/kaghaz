/**
 * Turns the lines of a sample document into the kinds of file people upload:
 * a PDF that carries its text, a scan, or a phone photo with the usual faults.
 * Everything is drawn in memory, so no real bill is stored anywhere.
 */
import { createCanvas } from "@napi-rs/canvas";
import { pdf, scannedPdf } from "../tests/fixtures/files";

export type PhotoFaults = {
  /** Degrees the paper is turned on the table. */
  tilt?: number;
  /** Pixels of blur, as from a shaky hand. */
  blur?: number;
  /** Share of pixels speckled, like grain from a dim room. */
  grain?: number;
  /** Font size in pixels; smaller means the phone was further away. */
  size?: number;
  /** Ink colour; grey ink on grey paper is a faded thermal print. */
  ink?: string;
  paper?: string;
};

/** A small seeded random number generator, so every run draws the same photo. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function photoOf(lines: string[], faults: PhotoFaults = {}) {
  const {
    tilt = 0,
    blur = 0,
    grain = 0,
    size = 34,
    ink = "#1b1b1b",
    paper = "#f6f3ea",
  } = faults;
  const lineHeight = Math.round(size * 1.7);
  const width = 1400;
  const height = 160 + lines.length * lineHeight;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");

  // The table around the page shows at the edges of a tilted photo.
  context.fillStyle = "#8a8478";
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate((tilt * Math.PI) / 180);
  context.translate(-width / 2, -height / 2);
  context.fillStyle = paper;
  context.fillRect(30, 20, width - 60, height - 40);
  if (blur > 0) context.filter = `blur(${blur}px)`;
  context.fillStyle = ink;
  context.font = `${size}px sans-serif`;
  lines.forEach((line, i) => context.fillText(line, 80, 100 + i * lineHeight));
  context.restore();

  if (grain > 0) {
    const random = seeded(lines.length * 7919 + Math.round(grain * 1000));
    const image = context.getImageData(0, 0, width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      if (random() < grain) {
        const shade = random() * 255;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = shade;
      }
    }
    context.putImageData(image, 0, 0);
  }
  return canvas.toBuffer("image/jpeg", 85);
}

export type Format =
  { kind: "pdf" } | { kind: "scan" } | { kind: "photo"; faults?: PhotoFaults };

export function fileFor(lines: string[], format: Format) {
  switch (format.kind) {
    case "pdf":
      return { bytes: new Uint8Array(pdf(lines)), type: "application/pdf" as const };
    case "scan":
      return {
        bytes: new Uint8Array(scannedPdf(lines)),
        type: "application/pdf" as const,
      };
    case "photo":
      return {
        bytes: new Uint8Array(photoOf(lines, format.faults)),
        type: "image/jpeg" as const,
      };
  }
}
