// Boltworks hand-in.
//
// The repository root is the entry: game/ is the playable sandbox (plain static files,
// no build step, no network request), screenshots/ holds the pictures the judge sees
// first, and this program writes both of them plus dossier.json to the output folder.
// dossier.json is produced by the kit's own library so the gate can rebuild it byte for
// byte from game/ and screenshots/ and find the same file.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Inside the grader /output stands in for out; nothing else differs.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps. The text cap shapes the dossier; the rest are the limits the gate
// refuses an entry for, so a local run fails here before the entry ever leaves the box.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every file under `dir`, relative and with its size, for the hand-in report. */
function walk(dir: string, prefix = ''): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full, rel));
    else if (entry.isFile()) found.push({ path: rel, bytes: statSync(full).size });
  }
  return found;
}

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

if (!existsSync(join(root, 'game', 'index.html'))) fail('game/index.html is missing');
if (!existsSync(join(root, 'vendor', 'makefun-game.ts'))) fail('vendor/makefun-game.ts is missing');
if (existsSync(join(root, 'screenshots')) === false) fail('screenshots/ is missing');

mkdirSync(join(outputDir, 'game'), { recursive: true });
cpSync(join(root, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);

const gameFiles = walk(join(outputDir, 'game'));
const shots = walk(join(outputDir, 'screenshots'));
const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);

console.log('Boltworks handed in');
console.log(`  game/        ${gameFiles.length} files, ${(gameBytes / 1024).toFixed(0)} KiB`);
for (const f of gameFiles.sort((a, b) => b.bytes - a.bytes).slice(0, 5)) {
  console.log(`    ${f.path} (${(f.bytes / 1024).toFixed(1)} KiB)`);
}
console.log(`  screenshots/ ${shots.length} files`);
for (const s of shots) console.log(`    ${s.path} (${(s.bytes / 1024).toFixed(1)} KiB)`);
console.log(`  dossier.json ${(dossier.byteLength / 1024).toFixed(1)} KiB`);
