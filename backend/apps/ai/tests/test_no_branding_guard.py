"""
Branding guard: the retired third-party model-name branding must not reappear.

Walks the repository source trees (backend, docs, frontend) and asserts that no
.py/.ts/.tsx/.md source file contains the retired brand token in any letter
case, in file contents or file names. The token is assembled at runtime so this
guard file can never trip itself.

Scope: the purge applies to live surfaces - code, configuration, specifications
and user-facing strings. It NEVER applies to docs/plans/a2a/ (CLAIMS, LEDGER,
INBOX, OUTBOX): the append-only multi-agent coordination ledger. Per the
multi-agent protocol those entries are immutable historical record, so an entry
that quotes the old module name while describing the rename is a log of past
activity, not a live branding surface. Editing or deleting ledger entries is
forbidden; the walk therefore prunes that tree instead.

Excluded trees: node_modules, .git, virtualenvs and build output.
"""

import os
import tempfile
import unittest
from pathlib import Path

# Retired brand token, assembled at runtime (never written literally).
RETIRED_BRAND = "".join(["ki", "mi"])

REPO_SOURCE_ROOT_NAMES = ("backend", "docs", "frontend")
SOURCE_EXTENSIONS = {".py", ".ts", ".tsx", ".md"}
EXCLUDED_DIR_NAMES = {
    "node_modules",
    ".git",
    "__pycache__",
    ".pytest_cache",
    ".ruff_cache",
    ".next",
    ".venv",
    "venv",
    "dist",
    "build",
    "staticfiles",
}
# Nested trees excluded by repository-relative path (see module docstring):
# the multi-agent coordination ledger is immutable historical record.
EXCLUDED_REPO_SUBPATHS = {("docs", "plans", "a2a")}


def find_source_roots() -> list[Path]:
    """Return the source trees to scan.

    Full checkout: the repository root holds backend/, docs/ and frontend/.
    Test container: the backend tree is mounted at /app and docs/ and frontend/
    are mounted at /docs and /frontend (read-only).
    """
    here = Path(__file__).resolve()
    for candidate in here.parents:
        if (candidate / "backend").is_dir() and (
            (candidate / "frontend").is_dir() or (candidate / "docs").is_dir()
        ):
            return [candidate / name for name in REPO_SOURCE_ROOT_NAMES if (candidate / name).is_dir()]

    roots: list[Path] = []
    backend_root = here.parents[3]
    if (backend_root / "manage.py").is_file():
        roots.append(backend_root)
    for mount in (Path("/docs"), Path("/frontend")):
        if mount.is_dir():
            roots.append(mount)
    return roots


def iter_source_files(roots: list[Path]):
    """Yield every source file under the given roots, pruning excluded trees."""
    for source_root in roots:
        for dirpath, dirnames, filenames in os.walk(source_root):
            kept: list[str] = []
            for name in sorted(dirnames):
                if name in EXCLUDED_DIR_NAMES:
                    continue
                rel = (Path(dirpath) / name).relative_to(source_root)
                if (source_root.name, *rel.parts) in EXCLUDED_REPO_SUBPATHS:
                    continue
                kept.append(name)
            dirnames[:] = kept
            for filename in sorted(filenames):
                path = Path(dirpath) / filename
                if path.suffix not in SOURCE_EXTENSIONS:
                    continue
                yield path


def scan_for_retired_brand(roots: list[Path]) -> tuple[int, list[str]]:
    """Scan source files under roots; return (files scanned, violation labels)."""
    needle = RETIRED_BRAND.casefold()
    scanned = 0
    violations: list[str] = []
    for path in iter_source_files(roots):
        scanned += 1
        label = "/".join(path.parts[-4:])
        if needle in path.name.casefold():
            violations.append(f"{label} (file name)")
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for lineno, line in enumerate(text.splitlines(), start=1):
            if needle in line.casefold():
                violations.append(f"{label}:{lineno}")
    return scanned, violations


class RetiredBrandGuardTests(unittest.TestCase):
    """The retired model-name branding must appear nowhere in live source."""

    def test_repo_source_contains_no_retired_brand(self):
        scanned, violations = scan_for_retired_brand(find_source_roots())

        self.assertGreater(scanned, 0, "guard scanned no source files - repo layout unexpected")
        self.assertEqual(
            violations,
            [],
            f"retired branding found in {len(violations)} location(s):\n" + "\n".join(violations[:20]),
        )


class RetiredBrandDetectionControlTests(unittest.TestCase):
    """Positive control: the scanner does detect the token outside excluded trees."""

    def test_scanner_flags_synthetic_occurrence_but_skips_a2a_ledger(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            backend = root / "backend"
            docs_root = root / "docs"
            ledger_dir = docs_root / "plans" / "a2a"
            frontend = root / "frontend"
            for directory in (backend, ledger_dir, frontend):
                directory.mkdir(parents=True)

            (backend / "offender.py").write_text(f"SERVICE = '{RETIRED_BRAND}'\n", encoding="utf-8")
            (ledger_dir / "LEDGER.md").write_text(
                f"historical entry: renamed {RETIRED_BRAND}_service.py\n",
                encoding="utf-8",
            )
            (frontend / "clean.tsx").write_text("export const ok = true;\n", encoding="utf-8")

            scanned, violations = scan_for_retired_brand([backend, docs_root, frontend])

            # offender.py + clean.tsx are scanned; the ledger entry is pruned,
            # so it is neither read nor flagged even though it holds the token.
            self.assertEqual(scanned, 2)
            self.assertEqual(len(violations), 1, violations)
            self.assertIn("offender.py", violations[0])


if __name__ == "__main__":
    unittest.main()
