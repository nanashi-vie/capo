import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));

/** Clean build in a temporary copy; returns the copy's directory (the command is dist/cli.js in it). */
export function buildCli(): string {
  const copy = mkdtempSync(join(tmpdir(), 'capo-build-'));
  for (const f of ['package.json', 'tsconfig.json', 'src']) cpSync(join(repo, f), join(copy, f), { recursive: true });
  symlinkSync(join(repo, 'node_modules'), join(copy, 'node_modules'));
  execFileSync('npm', ['run', 'build'], { cwd: copy, stdio: 'pipe' });
  return copy;
}
