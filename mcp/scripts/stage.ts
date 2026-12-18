// Copy the documents Chitanion reads into .deploy/, laid out as in the repository,
// so the container image answers from the same text as this commit. Run it before
// building the image (docs/runbooks/chitanion-remote.md). .deploy/ is git-ignored.
import { cpSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOCS } from '../src/knowledge.ts';

const ROOT = new URL('../../', import.meta.url);

/** Copies every document to `out`, replacing what was there. Returns the paths copied. */
export function stage(out: URL = new URL('../.deploy/', import.meta.url)): string[] {
  rmSync(out, { recursive: true, force: true });
  const paths = Object.values(DOCS).map((d) => d.path);
  for (const path of paths) {
    const to = new URL(path, out);
    mkdirSync(dirname(fileURLToPath(to)), { recursive: true });
    cpSync(new URL(path, ROOT), to);
  }
  return paths;
}

// Both sides as real file paths, so a space, a Windows path or a symlink in the checkout still
// counts, with or without --preserve-symlinks-main.
if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  const paths = stage();
  console.log(`Staged ${paths.length} documents in mcp/.deploy/:\n${paths.map((p) => `  ${p}`).join('\n')}`);
}
