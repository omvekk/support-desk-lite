import { mkdirSync } from "node:fs";
import { relative, resolve } from "node:path";

const evidenceRoot = resolve(
  process.cwd(),
  "../../.scratch/web-style-system/evidence",
);
const frozenBefore = resolve(evidenceRoot, "before");

/**
 * Resolve an evidence output directory and protect the frozen baseline.
 *
 * The pre-migration screenshots in `evidence/before/` are the immutable visual
 * contract for this migration. A capture run must never be able to rewrite
 * them by omission, so:
 *
 * - `EVIDENCE_OUT` is mandatory when the default target is the frozen set;
 * - any path that resolves inside `evidence/before/` is refused unless the
 *   operator explicitly sets `CONFIRM_BEFORE_OVERWRITE=1` (only for a
 *   deliberate re-baseline, which must be documented separately);
 * - output must stay inside the evidence root.
 */
export function resolveEvidenceOut(defaultRelative: string) {
  // The normal `test:e2e` run imports these specs (they self-skip) but must not
  // require capture configuration or touch the evidence tree.
  if (process.env.CAPTURE_EVIDENCE !== "1") {
    return resolve("/tmp/web-style-system-evidence-disabled");
  }

  const requested = process.env.EVIDENCE_OUT;
  if (!requested && defaultRelative === "before") {
    throw new Error(
      "EVIDENCE_OUT is required for this capture. evidence/before/ is the frozen pre-migration baseline; choose a new output directory.",
    );
  }

  const target = resolve(evidenceRoot, requested ?? defaultRelative);
  const rootRelative = relative(evidenceRoot, target);
  if (rootRelative.startsWith("..") || rootRelative.includes(":")) {
    throw new Error(
      `EVIDENCE_OUT must resolve inside ${evidenceRoot}; received ${target}.`,
    );
  }

  if (
    (target === frozenBefore || target.startsWith(`${frozenBefore}/`)) &&
    process.env.CONFIRM_BEFORE_OVERWRITE !== "1"
  ) {
    throw new Error(
      "Refusing to write into the frozen evidence/before/ baseline. Set CONFIRM_BEFORE_OVERWRITE=1 only for a documented re-baseline.",
    );
  }

  mkdirSync(target, { recursive: true });
  return target;
}
