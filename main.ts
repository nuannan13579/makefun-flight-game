// Aurora Courier — entry program.
//
// What this does: it takes the finished game out of this repository and
// lays it out exactly how the grader wants it. The game itself lives in
// game/ (static files only, no build step); the screenshots live in
// screenshots/; the dossier is the judge's summary of both, produced by
// the make.fun library vendored under vendor/.
//
// Run it locally like this (Node 22 or newer):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Without MAKEFUN_OUTPUT_DIR it writes to /output, the grader's directory.
// Run it twice and the dossier must come out byte for byte identical.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is the directory this file sits in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Limits the sealed scorer enforces on a valid entry. The dossier call
// below is given the same numbers, so a local run refuses exactly what
// the grader would refuse instead of silently handing in a bad entry.
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function layOutEntry() {
  mkdirSync(outputDir, { recursive: true });

  // The whole game, exactly as it ships: index.html plus its modules.
  const gameSource = resolve(join(repoRoot, 'game'));
  cpSync(gameSource, join(outputDir, 'game'), { recursive: true });

  // The screenshots, first by name being the cover the judge sees largest.
  const shotsDir = join(outputDir, 'screenshots');
  mkdirSync(shotsDir, { recursive: true });
  const shotsSource = join(repoRoot, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, shotsDir, { recursive: true });
  }

  // The dossier is derived from the laid-out files, never hand-written,
  // so it always describes exactly what was copied above.
  const dossier = buildDossier(outputDir, DOSSIER_LIMITS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

layOutEntry();
