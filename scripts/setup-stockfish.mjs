import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const stockfishDir = path.join(rootDir, "node_modules", "stockfish", "src");
const altStockfishDir = path.join(rootDir, "node_modules", "stockfish", "bin");
const outDir = path.join(rootDir, "public", "engines");

fs.mkdirSync(outDir, { recursive: true });

function findEngineFiles(baseDir) {
  if (!fs.existsSync(baseDir)) return [];
  const entries = fs.readdirSync(baseDir);
  return entries.map((name) => path.join(baseDir, name));
}

const candidates = [
  ...findEngineFiles(stockfishDir),
  ...findEngineFiles(altStockfishDir),
  ...findEngineFiles(path.join(rootDir, "node_modules", "stockfish")),
];

// Prefer lite single-threaded WASM build (fast load, no COOP/COEP SharedArrayBuffer headers required)
const liteSingleJs =
  candidates.find((f) => /stockfish.*lite.*single.*\.js$/i.test(f)) ||
  candidates.find((f) => /stockfish.*single.*\.js$/i.test(f)) ||
  candidates.find((f) => /stockfish.*\.js$/i.test(f) && !f.endsWith("cli.js") && !f.endsWith("index.js"));

if (!liteSingleJs) {
  console.error("Could not locate Stockfish engine JS in node_modules/stockfish. Found:", candidates);
  process.exit(1);
}

const basePrefix = liteSingleJs.replace(/\.js$/i, "");
const matchingFiles = candidates.filter(
  (f) => f === liteSingleJs || f.startsWith(basePrefix)
);

// Copy engine JS as stockfish-worker.js AND preserve its exact original basename for WASM relative lookup
for (const file of matchingFiles) {
  const name = path.basename(file);
  fs.copyFileSync(file, path.join(outDir, name));
}

const jsBasename = path.basename(liteSingleJs);
const manifest = {
  workerFile: `/engines/${jsBasename}`,
  files: matchingFiles.map((f) => path.basename(f)),
};
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));

console.log(`✓ Stockfish WASM staged to public/engines/: ${manifest.files.join(", ")}`);
