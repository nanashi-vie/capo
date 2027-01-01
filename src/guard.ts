import { createHash } from 'node:crypto';
import {
  cpSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { STATE_DIR, stateDir } from './paths.js';

/** What stands at a path: `link` is the symlink target, `data` is null for a directory or an unreadable file. */
interface Entry { link: string | null; data: Buffer | null }

export interface Incident {
  /** Changed paths, relative to the repo root. */
  files: string[];
  /** Directory holding the changed versions, relative to the repo root; null when files were only deleted. */
  savedAt: string | null;
}

function readEntry(path: string): Entry | null {
  let link: string | null = null;
  try {
    if (lstatSync(path).isSymbolicLink()) link = readlinkSync(path);
  } catch {
    return null;
  }
  try {
    return { link, data: readFileSync(path) };
  } catch {
    return { link, data: null };
  }
}

function sameEntry(a: Entry | null, b: Entry | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.link !== b.link) return false;
  return a.data === null || b.data === null ? a.data === b.data : a.data.equals(b.data);
}

/**
 * Holds the config that this run was started with. Workers may not change it, and because it decides what capo
 * executes next time, a changed version must never be left in place for a later run to trust.
 */
export class ConfigGuard {
  /** Every restore so far. Workers overlap, so whoever was running during one cannot be cleared of it. */
  readonly incidents: Incident[] = [];
  private readonly baseline: Map<string, Entry | null>;

  /** Take it before the config is loaded, so that what is restored is what was used. */
  constructor(
    private readonly repoRoot: string, private readonly saveRoot: string,
    private readonly onRestore: (incident: Incident) => void = () => {},
  ) {
    this.baseline = new Map(this.list().map((p) => [p, readEntry(p)]));
  }

  /** Identifies the baseline, so that runs of different plans can tell whether they started from the same config. */
  fingerprint(): string {
    const h = createHash('sha256');
    for (const [path, entry] of [...this.baseline].sort(([a], [b]) => (a < b ? -1 : 1))) {
      if (entry) h.update(JSON.stringify([relative(this.repoRoot, path), entry.link, entry.data?.toString('base64') ?? null]));
    }
    return h.digest('hex');
  }

  /** Put back everything that differs from the baseline and keep the changed versions under `saveRoot`. */
  enforce(): void {
    // Sorted, so a directory is put back before the files in it.
    const paths = [...new Set([...this.baseline.keys(), ...this.list()])].sort();
    const differs = (p: string) => !sameEntry(this.baseline.get(p) ?? null, readEntry(p));
    const changed = new Set(paths.filter(differs));
    if (changed.size === 0) return;

    const saveDir = join(this.saveRoot, `${new Date().toISOString().replace(/[:.]/g, '-')}-${this.incidents.length + 1}`);
    let saved = false;
    for (const path of paths) {
      // Checked again: putting a directory back can remove or uncover the files below it.
      if (!differs(path)) continue;
      changed.add(path);
      if (this.restore(path, join(saveDir, relative(stateDir(this.repoRoot), path)))) saved = true;
    }

    const incident = {
      files: paths.filter((p) => changed.has(p)).map((p) => relative(this.repoRoot, p)),
      savedAt: saved ? relative(this.repoRoot, saveDir) : null,
    };
    this.incidents.push(incident);
    this.onRestore(incident);
  }

  /** Everything capo loads from the state directory, plus whatever else sits in tools/. */
  private list(): string[] {
    const tools = stateDir(this.repoRoot, 'tools');
    const paths = [stateDir(this.repoRoot, 'config.json'), stateDir(this.repoRoot, 'permissions.json'), tools];
    try {
      paths.push(...readdirSync(tools).map((f) => join(tools, f)));
    } catch {
      // no tools directory
    }
    return paths;
  }

  /** Returns whether a changed version was kept at `keep`. */
  private restore(path: string, keep: string): boolean {
    const want = this.baseline.get(path) ?? null;
    const now = readEntry(path);
    // The symlink itself is the user's; only the content behind it changed.
    const ownLink = now !== null && now.link !== null && now.link === want?.link;
    let saved = false;
    if (now !== null && !(ownLink && now.data === null)) {
      mkdirSync(dirname(keep), { recursive: true });
      if (ownLink) writeFileSync(keep, now.data as Buffer);
      else cpSync(path, keep, { recursive: true, verbatimSymlinks: true });
      saved = true;
    }
    // Removes a symlink itself, so nothing below is written through one that a worker made.
    if (now !== null && !ownLink) rmSync(path, { recursive: true, force: true });
    if (want === null) return saved;
    mkdirSync(dirname(path), { recursive: true });
    if (want.link !== null && !ownLink) symlinkSync(want.link, path);
    if (want.data !== null) writeFileSync(path, want.data);
    else if (want.link === null) mkdirSync(path, { recursive: true });
    return saved;
  }
}

/** The note shown to the user; it must not say who made the change, only when it was seen. */
export function describeIncidents(incidents: Incident[]): string {
  const saved = incidents.flatMap((i) => (i.savedAt ? [i.savedAt] : []));
  return `đã khôi phục cấu hình ${STATE_DIR}/${saved.length > 0 ? `, bản bị sửa nằm ở ${saved.join(', ')}` : ''}`;
}
