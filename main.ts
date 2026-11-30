// Skywright's entrypoint (Node 22, standard library only). It hands the game in:
// copy this directory's game/ and screenshots/ to /output and write
// /output/dossier.json with the vendored make.fun library, exactly as the kit
// asks. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is plain static files under game/ (a hand-written 2D physics
// sandbox: build towers from wood, stone and steel, bolt parts with rigid rods,
// pin them to the sky, tie them with rope, dig ponds to float on, launch rockets
// and balloons, knock down the targets, touch the star, survive the quake), and
// screenshots/ holds 3 or 4 renders of that game in a browser.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: game/ at most 993 files and 48 MiB, index.html at most
// 1 MiB, screenshots/ at most 4 files of 256 KiB each, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listProblems(out));
  process.exitCode = 1;
}

// A short, human-readable list of everything in out/ that would refuse the
// entry, so a local run shows all of them at once instead of one at a time.
function listProblems(dir: string): string {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const countFiles = (path: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) {
        const sub = countFiles(full);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(full).size;
      } else {
        problems.push(`game/${full.slice(gameDir.length + 1)} is not a plain file`);
      }
    }
    return { files, bytes };
  };
  try {
    const { files, bytes } = countFiles(gameDir);
    if (files > 993) problems.push(`game/ holds ${files} files (max 993)`);
    if (bytes > 50331648) problems.push(`game/ is ${bytes} bytes (max 48 MiB)`);
  } catch {
    problems.push('game/ cannot be read');
  }
  const indexPath = join(gameDir, 'index.html');
  try {
    if (lstatSync(indexPath).size > 1048576) problems.push('game/index.html is over 1 MiB');
  } catch {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (lstatSync(full).size > 262144) problems.push(`screenshots/${name} is over 256 KiB`);
      const head = readFileSync(full).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    problems.push('screenshots/ cannot be read');
  }
  return problems.length === 0 ? '(no further problems found locally)' : problems.map((p) => `  - ${p}`).join('\n');
}
