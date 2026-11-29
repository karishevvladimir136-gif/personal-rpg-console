#!/usr/bin/env python3
"""Package a committed, bounded AI DM source export; never read keys or owner state."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
PREFIX = "AI_DM_Researcher_Kit"
SOURCES = [
    "src", "scripts", "tests", "supabase/migrations", "test-fixtures",
    "docs/campaigns", "docs/stages", "docs/researcher-guide",
    "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json",
    "eslint.config.mjs", "next-env.d.ts", "next.config.ts", "postcss.config.mjs",
    "RESEARCHER_START_HERE.md", "README.md", ".gitignore", "CLAUDE.md",
    # Exact committed records required by the replication regression tests.
    "docs/runs/game-player-replicate-1-group1.json",
    "docs/runs/game-player-replicate-1-group1-tags.json",
    "docs/runs/game-player-2-run-20261025-092000.json",
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ref", default="HEAD", help="Committed source ref; working-tree edits are excluded")
    parser.add_argument("--output", required=True, type=Path, help="New .zip path")
    parser.add_argument("--example-dir", type=Path, help="Optional successful offline company output; text records only")
    parser.add_argument("--brief", type=Path, help="Optional English lab-brief PDF")
    args = parser.parse_args()
    if args.output.exists():
        parser.error("Output already exists; choose a new path.")
    commit = subprocess.check_output(["git", "rev-parse", "--verify", "--end-of-options", f"{args.ref}^{{commit}}"], cwd=ROOT, text=True).strip()
    exported = subprocess.check_output(["git", "archive", commit, "--", *SOURCES], cwd=ROOT)
    contents = {}
    with tarfile.open(fileobj=io.BytesIO(exported)) as archive:
        for member in archive:
            if member.isdir():
                continue
            if not member.isfile() or member.name.startswith("/") or ".." in Path(member.name).parts:
                raise ValueError(f"Unsupported archive entry: {member.name}")
            contents[member.name] = archive.extractfile(member).read()
    contents["SOURCE_COMMIT.txt"] = (commit + "\n").encode()
    contents["docs/runs/.keep"] = b""
    # Give the portable export a researcher front door, retaining the app's originals.
    contents["docs/researcher-guide/APP_PACKAGE.json"] = contents["package.json"]
    contents["docs/researcher-guide/APP_README.md"] = contents["README.md"]
    package = json.loads(contents["package.json"])
    package["scripts"] = {
        "doctor": "node scripts/researcher-doctor.mjs",
        "test": "node scripts/researcher-verify.mjs",
        "check:researcher": "node scripts/researcher-verify.mjs",
        "smoke": "node --experimental-transform-types scripts/researcher-smoke.mjs",
        "smoke:solo": "node --experimental-transform-types scripts/researcher-smoke.mjs --mode solo",
    }
    contents["package.json"] = (json.dumps(package, indent=2) + "\n").encode()
    contents["README.md"] = contents["RESEARCHER_START_HERE.md"]
    extras = ["researcher-facing README and package scripts; original app files preserved under docs/researcher-guide"]
    if args.example_dir:
        verification = json.loads((args.example_dir / "verification.json").read_text())
        if (verification.get("mode"), verification.get("status"), verification.get("providerMode"), verification.get("billedUsd")) != ("company", "passed", "scripted", 0):
            raise ValueError("Example must be a passed scripted company smoke with zero billed cost.")
        for file in sorted(args.example_dir.rglob("*")):
            rel = file.relative_to(args.example_dir)
            if "frozen" in rel.parts or not file.is_file() or file.suffix not in {".json", ".md", ".html"}:
                continue
            if file.is_symlink():
                raise ValueError(f"Example symlink refused: {rel}")
            contents[f"examples/scripted-company/{rel.as_posix()}"] = file.read_bytes()
        contents["examples/README.md"] = (
            "# Scripted example, not an empirical model result\n\n"
            "These are the complete text records from an offline company smoke. Start with "
            "scripted-company/verification.json, then multi-hero-1-rounds.html and the transcripts. "
            "Names and internal cost estimates come from scripted responses; actual billed cost was $0. "
            "The frozen database archive is omitted; run the smoke to generate your own. "
            "The example records its own source commit and runner hash.\n"
        ).encode()
        extras.append("scripted company example; database snapshot excluded")
    if args.brief:
        contents["AI_DM_Lab_Brief_EN.pdf"] = args.brief.read_bytes()
        extras.append("English lab brief")
    contents["START_HERE.txt"] = (
        "AI DM RESEARCHER KIT\n\n"
        "Read RESEARCHER_START_HERE.md and docs/researcher-guide/README.md.\n"
        "Tested tools: Node.js 24.22.3 and pnpm 11.25.0 on Linux.\n"
        "No Git installation is required to execute this source export.\n\n"
        "From this folder:\n"
        "  pnpm install --frozen-lockfile\n"
        "  pnpm check:researcher\n\n"
        "This verifies package integrity, the harness regression tests and both smoke modes.\n"
        "Expected ending: RESEARCHER CHECK PASSED. Allow about two minutes after installation.\n"
        "Optional: pnpm doctor (preflight only), pnpm smoke, pnpm smoke:solo.\n\n"
        "These commands use scripted model replies and make no paid calls.\n"
        "See verification.json in the new artifacts/researcher-smoke folder.\n"
        "The complete guide explains live calls, budgets, configuration and analysis.\n"
        f"Source commit: {commit}\n"
    ).encode()
    manifest = {
        "format": "ai-dm-researcher-kit-v1", "sourceCommit": commit,
        "includedSourcePaths": SOURCES, "extras": extras,
        "excluded": ["node_modules", "Git history", "historical docs/runs except three required regression records", "credentials", "owner databases"],
        "files": {name: {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()} for name, data in sorted(contents.items())},
        "note": "Hashes cover every payload file except this manifest. Generated extras are distinguished from committed source.",
    }
    contents["PACKAGE_MANIFEST.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.output, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(contents.items()):
            entry = zipfile.ZipInfo(f"{PREFIX}/{name}", (2026, 11, 28, 0, 0, 0))
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    print(json.dumps({"file": str(args.output.resolve()), "bytes": args.output.stat().st_size, "sourceCommit": commit, "payloadFiles": len(contents)}, indent=2))


if __name__ == "__main__":
    main()
