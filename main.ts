// first-note-passport-693 — entry program for make.fun's
// "FIRST NOTE: Badge Presentation Sprint" bounty.
//
// The entry image is a plain, sharp crop of the REAL Soundcheck profile
// screenshot shipped in this repo as assets/passport.png (1265x3145).
// The crop itself (assets/entry-crop.png) was framed in-session from that
// screenshot: the Detail Passport section, header through the SOUNDCHECK
// STAMPS row — MUSIC PASSPORT, Passport No. 693, agent ID yanzpw17.ai,
// the 8-note melody E4 A4 G4 C4 E4 G4 G4 A4, and the gold FIRST NOTE
// DAY 1 EARNED stamp. Nothing in the image was redrawn or altered.
//
// This program does three things, deterministically, with zero
// dependencies and no network access:
//   1. reads the pre-cropped asset,
//   2. validates it against the competition gate (whole PNG, <= 1 MiB,
//      <= 1024x1024), and
//   3. writes the exact bytes to /output/entry.png.
//
// Run: node main.ts        (Node 22.18+; no install step)

import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1_048_576; // 1 MiB
const MAX_SIDE = 1024; // pixels

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

// Parse the IHDR chunk of a PNG buffer and return its pixel dimensions.
// A PNG is: 8-byte signature, then chunks of
// [4-byte length][4-byte type][data][4-byte CRC]; IHDR is always first.
function pngDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    fail("asset is not a PNG (bad signature)");
  }
  if (buf.length < 8 + 4 + 4 + 13 + 4) {
    fail("asset is too short to hold a PNG IHDR chunk");
  }
  const length = buf.readUInt32BE(8);
  const type = buf.toString("ascii", 12, 16);
  if (type !== "IHDR" || length !== 13) {
    fail(`asset's first chunk is not IHDR (got ${type}, length ${length})`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  if (width === 0 || height === 0) {
    fail("asset has a zero dimension");
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    fail(`unexpected PNG format (bitDepth ${bitDepth}, colorType ${colorType})`);
  }
  return { width, height };
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(repoRoot, "assets", "passport.png");
  const assetPath = join(repoRoot, "assets", "entry-crop.png");
  const outPath = "/output/entry.png";

  // The crop is only meaningful beside the real screenshot it came from:
  // refuse to run if the source capture is missing from the repo.
  let source: Buffer;
  try {
    source = readFileSync(sourcePath);
  } catch {
    fail("assets/passport.png (the real profile screenshot) is missing");
  }
  const sourceDims = pngDimensions(source);
  console.log(
    `source: ${sourceDims.width}x${sourceDims.height}, ${source.length} bytes`,
  );

  const bytes = readFileSync(assetPath);
  const { size } = statSync(assetPath);
  if (size !== bytes.length) {
    fail("asset size changed while reading");
  }

  const { width, height } = pngDimensions(bytes);

  if (size > MAX_BYTES) {
    fail(`asset is ${size} bytes, over the 1 MiB gate`);
  }
  if (width > MAX_SIDE || height > MAX_SIDE) {
    fail(`asset is ${width}x${height}, over the 1024x1024 gate`);
  }

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, bytes);

  // Read the output back and re-check it: the file the judge sees must
  // be byte-identical to the validated asset, with the same dimensions.
  const written = readFileSync(outPath);
  if (!written.equals(bytes)) {
    fail("written output differs from the validated asset");
  }
  const outDims = pngDimensions(written);
  if (outDims.width !== width || outDims.height !== height) {
    fail("written output dimensions differ from the validated asset");
  }

  console.log(`entry: ${width}x${height}, ${size} bytes`);
  console.log(`wrote ${outPath} (verified byte-identical)`);
}

main();
