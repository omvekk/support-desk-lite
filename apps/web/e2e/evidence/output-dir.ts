import { existsSync, mkdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";

const evidenceRoot = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence",
);
const frozenBefore = resolve(evidenceRoot, "before");
/**
 * Committed archival batches. They are evidence, not a scratch target: reruns
 * must create a new directory under the evidence root instead of rewriting
 * these (and their symlinks must not work either).
 */
const archivedDirectories = [
  resolve(evidenceRoot, "final-addendum/before"),
  resolve(evidenceRoot, "final-addendum/after"),
];

function isInside(parent: string, child: string) {
  const rel = relative(parent, child);
  return (
    rel === "" ||
    (!rel.startsWith(`..${sep}`) && rel !== ".." && !isAbsolute(rel))
  );
}

/**
 * Resolve a path through the filesystem so symlinks cannot redirect an output
 * directory outside the evidence root (or into the frozen baseline). Missing
 * trailing segments are appended to the real path of the deepest existing
 * ancestor.
 */
function realPathOf(target: string) {
  const segments: string[] = [];
  let current = target;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) break;
    segments.unshift(current.slice(parent.length + 1));
    current = parent;
  }
  const real = realpathSync(current);
  return resolve(real, ...segments);
}

/**
 * Resolve an evidence output directory and protect the frozen baseline.
 *
 * The pre-migration screenshots in `evidence/before/` are the immutable visual
 * contract for this migration. A capture run must never be able to rewrite
 * them by omission, by an explicit relative path, by escaping with `..`, or by
 * a symlink. Therefore:
 *
 * - `EVIDENCE_OUT` is mandatory when the default target is the frozen set;
 * - the resolved real path must stay inside the evidence root;
 * - it must not resolve inside `evidence/before/` unless the operator sets
 *   `CONFIRM_BEFORE_OVERWRITE=1` (only for a documented re-baseline);
 * - the directory is created and the real path is checked again afterwards,
 *   so a pre-existing symlink cannot slip through validation.
 */
export function resolveEvidenceOut(
  defaultRelative?: string,
  options: { fresh?: boolean } = {},
) {
  // The normal `test:e2e` run imports these specs (they self-skip) but must not
  // require capture configuration or touch the evidence tree.
  if (process.env.CAPTURE_EVIDENCE !== "1") {
    return resolve("/tmp/web-style-system-evidence-disabled");
  }

  const requested = process.env.EVIDENCE_OUT;
  if (!requested && !defaultRelative) {
    throw new Error(
      "EVIDENCE_OUT is required for this capture. Choose a new directory under the evidence root (for example final-addendum/rerun-<timestamp>/before).",
    );
  }
  if (!requested && defaultRelative === "before") {
    throw new Error(
      "EVIDENCE_OUT is required for this capture. evidence/before/ is the frozen pre-migration baseline; choose a new output directory.",
    );
  }

  const target = resolve(evidenceRoot, requested ?? defaultRelative ?? "");
  const realRoot = realpathSync(evidenceRoot);
  const realTarget = realPathOf(target);
  const realBefore = realPathOf(frozenBefore);

  if (!isInside(realRoot, realTarget)) {
    throw new Error(
      `EVIDENCE_OUT must resolve inside ${realRoot}; resolved to ${realTarget}.`,
    );
  }
  for (const archive of archivedDirectories) {
    if (isInside(realPathOf(archive), realTarget)) {
      throw new Error(
        `Refusing to write into the archived evidence batch ${archive}. Choose a new directory (for example final-addendum/rerun-<timestamp>/before).`,
      );
    }
  }
  if (
    isInside(realBefore, realTarget) &&
    process.env.CONFIRM_BEFORE_OVERWRITE !== "1"
  ) {
    throw new Error(
      "Refusing to write into the frozen evidence/before/ baseline. Set CONFIRM_BEFORE_OVERWRITE=1 only for a documented re-baseline.",
    );
  }

  if (options.fresh) {
    // Atomic batch creation: the leaf must not exist, so a pre-existing file
    // symlink (for example a hostile `measurements.json`) cannot be followed
    // by a later write. Only the parents may be created recursively.
    if (existsSync(realTarget)) {
      throw new Error(
        `Refusing to write into existing evidence directory ${realTarget}. Choose a new batch directory.`,
      );
    }
    mkdirSync(dirname(realTarget), { recursive: true });
    try {
      mkdirSync(realTarget);
    } catch (error) {
      throw new Error(
        `Could not create a fresh evidence directory ${realTarget}: ${(error as Error).message}`,
      );
    }
  } else {
    mkdirSync(realTarget, { recursive: true });
  }

  const created = realpathSync(realTarget);
  if (!isInside(realRoot, created)) {
    throw new Error(
      `Evidence output escaped the evidence root after creation: ${created}.`,
    );
  }
  if (
    isInside(realBefore, created) &&
    process.env.CONFIRM_BEFORE_OVERWRITE !== "1"
  ) {
    throw new Error(
      "Refusing to write into the frozen evidence/before/ baseline.",
    );
  }
  return created;
}
