// TIDEBOUND hand-in program (Node 22, standard library only).
//
// The game is this repository's game/ folder: plain static files a desktop
// browser loads offline (game/index.html plus its scripts, no library, no
// network request). This program hands it in exactly as the bounty asks: it
// copies game/ and screenshots/ from beside this file into /output and writes
// /output/dossier.json with buildDossier from the kit's vendor library
// (vendor/makefun-game.ts, copied unchanged from the kit).
//
// Paths are resolved from import.meta.url, never from the working directory:
// the grader runs `node /bot/main.ts` with cwd=/ on a read-only filesystem.
// The program is deterministic: no clock, no randomness, no network; two
// runs produce byte-identical output. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, read from the kit after it opened:
// dossier text 163,840 bytes; at most 4 screenshots of 262,144 bytes each;
// game/ at most 993 entries and 48 MiB, paths at most 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}
const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`TIDEBOUND handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) written.`);
