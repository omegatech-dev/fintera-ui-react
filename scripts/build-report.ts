import { brotliCompressSync, gzipSync } from "node:zlib";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

interface AssetReport {
  file: string;
  raw: number;
  gzip: number;
  brotli: number;
  precached: boolean;
}

const dist = join(process.cwd(), "dist");
const swPath = join(dist, "sw.js");
const sw = readFileSync(swPath, "utf8");
const precached = new Set(
  [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1]),
);

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const assets = walk(join(dist, "assets"))
  .filter((path) => /\.(js|css)$/.test(path))
  .map((path): AssetReport => {
    const file = relative(dist, path);
    const contents = readFileSync(path);
    return {
      file,
      raw: contents.byteLength,
      gzip: gzipSync(contents, { level: 9 }).byteLength,
      brotli: brotliCompressSync(contents).byteLength,
      precached: precached.has(file),
    };
  })
  .sort((a, b) => b.gzip - a.gzip);

const precacheFiles = [...precached].filter((file) => {
  try {
    return statSync(join(dist, file)).isFile();
  } catch {
    return false;
  }
});

const total = assets.reduce(
  (acc, asset) => ({
    raw: acc.raw + asset.raw,
    gzip: acc.gzip + asset.gzip,
    brotli: acc.brotli + asset.brotli,
  }),
  { raw: 0, gzip: 0, brotli: 0 },
);

const precache = precacheFiles.reduce(
  (acc, file) => {
    const contents = readFileSync(join(dist, file));
    acc.raw += contents.byteLength;
    acc.gzip += gzipSync(contents, { level: 9 }).byteLength;
    return acc;
  },
  { files: precacheFiles.length, raw: 0, gzip: 0 },
);

const report = { assets: total, precache, chunks: assets };

if (process.argv.includes("--json")) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} else {
  const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KiB`;
  console.log(
    `Assets: ${assets.length} files, ${kb(total.raw)} raw, ${kb(total.gzip)} gzip, ${kb(total.brotli)} brotli`,
  );
  console.log(
    `Precache: ${precache.files} files, ${kb(precache.raw)} raw, ${kb(precache.gzip)} gzip`,
  );
  console.log("\nLargest gzip assets:");
  for (const asset of assets.slice(0, 25)) {
    console.log(
      `${kb(asset.gzip).padStart(11)}  ${asset.precached ? "precache" : "       "}  ${asset.file}`,
    );
  }
}
