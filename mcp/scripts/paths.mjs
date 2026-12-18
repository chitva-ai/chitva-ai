// Where things live on this computer, for the configuration connect.mjs prints.
import { realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * The path to write into a client's configuration for this Node. Package
 * managers keep each version in its own folder (Homebrew's Cellar/node/26.1.0),
 * which disappears on upgrade, so prefer a PATH entry that leads to the same
 * binary. fnm's per-shell folders are temporary, so they are skipped.
 */
export function stableNodePath(execPath = process.execPath, searchPath = process.env.PATH ?? '', realpath = realpathSync) {
  const real = (p) => {
    try {
      return realpath(p);
    } catch {
      return null;
    }
  };
  const target = real(execPath);
  const found = searchPath
    .split(path.delimiter)
    .filter((dir) => path.isAbsolute(dir) && !dir.includes('fnm_multishells'))
    .map((dir) => path.join(dir, path.basename(execPath)))
    .find((candidate) => target !== null && real(candidate) === target);
  return found ?? execPath;
}

/**
 * Quote a path for the command people paste: a folder name must never run as
 * shell code. Windows gets PowerShell's rules: a quote inside
 * quotes is doubled, and curly apostrophes count as quotes too.
 */
export function shellQuote(value, platform = process.platform) {
  return platform === 'win32' ? `'${value.replace(/['\u2018-\u201B]/g, '$&$&')}'` : `'${value.replaceAll("'", "'\\''")}'`;
}

/** Where Claude Desktop keeps its configuration. */
export function desktopConfigPath(platform = process.platform, home = os.homedir(), appData = process.env.APPDATA) {
  if (platform === 'darwin') return path.posix.join(home, 'Library/Application Support/Claude/claude_desktop_config.json');
  if (platform === 'win32') return path.win32.join(appData ?? path.win32.join(home, 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  return path.posix.join(home, '.config/Claude/claude_desktop_config.json');
}
