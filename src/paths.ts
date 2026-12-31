import { join } from 'node:path';

/** The only place that knows the names of the data directories and files. */
export const STATE_DIR = '.capo';
export const BLOCKED_MARKER = '.capo-blocked.json';

/** Path inside the state directory of a target repo. */
export function stateDir(repoRoot: string, ...parts: string[]): string {
  return join(repoRoot, STATE_DIR, ...parts);
}

/** Path inside the user's own configuration directory. */
export function userConfigDir(homeDir: string, ...parts: string[]): string {
  return join(homeDir, '.config', 'capo', ...parts);
}
