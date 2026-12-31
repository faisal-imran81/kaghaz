// Draws the iPhone app icon and the launch screen mark into the Xcode asset
// catalog. Run it again after changing the drawing:  node scripts/ios-assets.mjs
//
// The mark is the same sheet as src/app/icon.svg: a page of ink lines, the red
// stamp dot, and the perforated stub edge that Kaghaz uses for paid bills.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const assets = new URL("../ios/App/App/Assets.xcassets/", import.meta.url);

const light = {
  ground: "#1E2A5A",
  sheet: "#FAFBF7",
  ink: "#1E2A5A",
  line: "#1E2A5A",
  stamp: "#A8322B",
  outline: null,
};
const dark = {
  ground: "#101218",
  sheet: "#E6E9F2",
  ink: "#101218",
  line: "#2B3354",
  stamp: "#F2857C",
  outline: null,
};
// iOS tints this one itself, so it is drawn in greys only.
const tinted = {
  ground: "#000000",
  sheet: "#FFFFFF",
  ink: "#000000",
  line: "#5C5C5C",
  stamp: "#9A9A9A",
  outline: null,
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws the sheet into a square of side `size`, centred, filling `scale` of it.
function drawSheet(ctx, size, scale, colors) {
  const h = size * scale;
  const w = h * 0.76;
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  const r = w * 0.07;

  ctx.fillStyle = colors.sheet;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  if (colors.outline) {
    ctx.lineWidth = w * 0.06;
    ctx.strokeStyle = colors.outline;
    ctx.stroke();
  }

  // Lines of print.
  ctx.strokeStyle = colors.line;
  ctx.lineCap = "round";
  ctx.lineWidth = w * 0.075;
  const left = x + w * 0.2;
  const rows = [
    [0.2, 0.8],
    [0.34, 0.8],
    [0.48, 0.56],
  ];
  for (const [at, length] of rows) {
    ctx.beginPath();
    ctx.moveTo(left, y + h * at);
    ctx.lineTo(left + w * 0.6 * (length / 0.8), y + h * at);
    ctx.stroke();
  }

  // The perforated stub edge across the lower part of the sheet.
  const stubY = y + h * 0.7;
  const holes = 9;
  const holeR = w * 0.026;
  ctx.fillStyle = colors.outline ?? colors.ground;
  for (let i = 0; i < holes; i++) {
    const cx = x + (w / (holes + 1)) * (i + 1);
    ctx.beginPath();
    ctx.arc(cx, stubY, holeR, 0, Math.PI * 2);
    ctx.fill();
  }

  // The stamp dot on the stub.
  ctx.fillStyle = colors.stamp;
  ctx.beginPath();
  ctx.arc(x + w * 0.72, y + h * 0.85, w * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

// App Store icons must not have an alpha channel, and the canvas only writes
// RGBA, so the opaque icon is written as an RGB PNG here.
function opaquePng(ctx, size) {
  const rgba = ctx.getImageData(0, 0, size, size).data;
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    for (let x = 0; x < size; x++) {
      const from = (y * size + x) * 4;
      const to = row + 1 + x * 3;
      rows[to] = rgba[from];
      rows[to + 1] = rgba[from + 1];
      rows[to + 2] = rgba[from + 2];
    }
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function icon(colors) {
  const size = 1024;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  // App Store icons are square and opaque; iOS rounds the corners.
  ctx.fillStyle = colors.ground;
  ctx.fillRect(0, 0, size, size);
  drawSheet(ctx, size, 0.62, colors);
  return opaquePng(ctx, size);
}

function splash(colors, scale) {
  const size = 120 * scale;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  drawSheet(ctx, size, 0.86, colors);
  return canvas.toBuffer("image/png");
}

function write(path, data) {
  writeFileSync(new URL(path, assets), data);
}

write("AppIcon.appiconset/AppIcon.png", icon(light));
write("AppIcon.appiconset/AppIcon-dark.png", icon(dark));
write("AppIcon.appiconset/AppIcon-tinted.png", icon(tinted));
write(
  "AppIcon.appiconset/Contents.json",
  JSON.stringify(
    {
      images: [
        {
          filename: "AppIcon.png",
          idiom: "universal",
          platform: "ios",
          size: "1024x1024",
        },
        {
          appearances: [{ appearance: "luminosity", value: "dark" }],
          filename: "AppIcon-dark.png",
          idiom: "universal",
          platform: "ios",
          size: "1024x1024",
        },
        {
          appearances: [{ appearance: "luminosity", value: "tinted" }],
          filename: "AppIcon-tinted.png",
          idiom: "universal",
          platform: "ios",
          size: "1024x1024",
        },
      ],
      info: { author: "xcode", version: 1 },
    },
    null,
    2,
  ) + "\n",
);

// On the launch screen the sheet sits on the Paper colour, so it gets an ink
// outline in light mode and a light outline in dark mode.
const splashLight = { ...light, outline: "#1E2A5A", line: "#1E2A5A" };
const splashDark = {
  ...dark,
  sheet: "#191C24",
  outline: "#E6E9F2",
  line: "#E6E9F2",
};
const images = [];
for (const scale of [1, 2, 3]) {
  const name = `splash@${scale}x.png`;
  const darkName = `splash-dark@${scale}x.png`;
  write(`Splash.imageset/${name}`, splash(splashLight, scale));
  write(`Splash.imageset/${darkName}`, splash(splashDark, scale));
  images.push({ filename: name, idiom: "universal", scale: `${scale}x` });
  images.push({
    appearances: [{ appearance: "luminosity", value: "dark" }],
    filename: darkName,
    idiom: "universal",
    scale: `${scale}x`,
  });
}
write(
  "Splash.imageset/Contents.json",
  JSON.stringify({ images, info: { author: "xcode", version: 1 } }, null, 2) + "\n",
);

console.log("Wrote the app icon and launch screen images.");
