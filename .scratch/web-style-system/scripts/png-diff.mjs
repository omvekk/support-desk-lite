#!/usr/bin/env node
/**
 * Pixel diff for Web Style System before/after evidence.
 *
 * Playwright ships pngjs (as `PNG` in its internal utilsBundle), so the
 * comparison runs without adding a dependency. Output is a JSON summary and,
 * optionally, a diff image where differing pixels are painted red on a faded
 * copy of the "after" screenshot.
 *
 * Usage:
 *   node .scratch/web-style-system/scripts/png-diff.mjs <before.png> <after.png>
 *     [--tolerance 2] [--out diff.png] [--json out.json]
 *
 * `--tolerance` is a per-channel byte tolerance (default 0 = exact match).
 * Differences caused by font antialiasing are usually 1-3. The summary always
 * reports the exact pixel count (any channel delta > 0), the count over the
 * requested tolerance, and the maximum channel delta, so a high tolerance can
 * never hide the underlying drift.
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const webDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../apps/web",
);

function loadPng() {
  try {
    const testPkg = require.resolve("@playwright/test/package.json", {
      paths: [webDir],
    });
    const corePkg = require.resolve("playwright-core/package.json", {
      paths: [dirname(testPkg), webDir],
    });
    // The package "exports" map hides lib/*, so resolve the file directly.
    const bundle = resolve(dirname(corePkg), "lib/utilsBundle.js");
    return require(bundle).PNG;
  } catch (error) {
    throw new Error(
      `Cannot locate Playwright's bundled pngjs. Run this from the repository with apps/web dependencies installed.\n${error.message}`,
    );
  }
}

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error(
    "usage: png-diff.mjs <before.png> <after.png> [--tolerance N] [--out diff.png] [--json out.json]",
  );
  process.exit(2);
}

function option(name, fallback) {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
}

const beforePath = args[0];
const afterPath = args[1];
const tolerance = Number(option("--tolerance", "0"));
const outPath = option("--out", null);
const jsonPath = option("--json", null);

const PNG = loadPng();
const before = PNG.sync.read(require("node:fs").readFileSync(beforePath));
const after = PNG.sync.read(require("node:fs").readFileSync(afterPath));

if (before.width !== after.width || before.height !== after.height) {
  console.error(
    `size mismatch: ${before.width}x${before.height} vs ${after.width}x${after.height}`,
  );
  process.exit(1);
}

const { width, height } = before;
const diff = new PNG({ width, height });
let differing = 0;
let exactDiffering = 0;
let maxChannelDelta = 0;
let minX = width;
let minY = height;
let maxX = -1;
let maxY = -1;
let exactMinX = width;
let exactMinY = height;
let exactMaxX = -1;
let exactMaxY = -1;

for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const index = (y * width + x) * 4;
    const dr = Math.abs(before.data[index] - after.data[index]);
    const dg = Math.abs(before.data[index + 1] - after.data[index + 1]);
    const db = Math.abs(before.data[index + 2] - after.data[index + 2]);
    const da = Math.abs(before.data[index + 3] - after.data[index + 3]);
    const delta = Math.max(dr, dg, db, da);
    if (delta > maxChannelDelta) maxChannelDelta = delta;
    const exact = delta > 0;
    const changed = delta > tolerance;
    if (exact) {
      exactDiffering += 1;
      if (x < exactMinX) exactMinX = x;
      if (y < exactMinY) exactMinY = y;
      if (x > exactMaxX) exactMaxX = x;
      if (y > exactMaxY) exactMaxY = y;
    }
    if (changed) {
      differing += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (exact) {
      diff.data[index] = 255;
      diff.data[index + 1] = 0;
      diff.data[index + 2] = 0;
      diff.data[index + 3] = 255;
    } else {
      diff.data[index] = Math.round(after.data[index] * 0.25 + 255 * 0.75);
      diff.data[index + 1] = Math.round(
        after.data[index + 1] * 0.25 + 255 * 0.75,
      );
      diff.data[index + 2] = Math.round(
        after.data[index + 2] * 0.25 + 255 * 0.75,
      );
      diff.data[index + 3] = 255;
    }
  }
}

const total = width * height;
const summary = {
  before: beforePath,
  after: afterPath,
  width,
  height,
  tolerance,
  exactDifferingPixels: exactDiffering,
  exactDifferingRatio: Number((exactDiffering / total).toFixed(6)),
  overTolerancePixels: differing,
  overToleranceRatio: Number((differing / total).toFixed(6)),
  // Kept for existing evidence manifests: same meaning as overTolerancePixels.
  differingPixels: differing,
  differingRatio: Number((differing / total).toFixed(6)),
  maxChannelDelta,
  // bbox describes only pixels over the requested tolerance; exactBbox covers
  // every pixel with any channel difference, so neither view hides the other.
  bbox:
    differing === 0
      ? null
      : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
  exactBbox:
    exactDiffering === 0
      ? null
      : {
          x: exactMinX,
          y: exactMinY,
          width: exactMaxX - exactMinX + 1,
          height: exactMaxY - exactMinY + 1,
        },
};

if (outPath) writeFileSync(outPath, PNG.sync.write(diff));
if (jsonPath) writeFileSync(jsonPath, `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
