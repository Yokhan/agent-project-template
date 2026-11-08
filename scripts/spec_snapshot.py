#!/usr/bin/env python3
"""Snapshot PRODUCT/SCOPE/WAVES and track changes between slices.

Usage:
    python scripts/spec_snapshot.py            # save a snapshot, print what changed
    python scripts/spec_snapshot.py --diff     # also print unified diffs
    python scripts/spec_snapshot.py --list     # list snapshots

Snapshots live in docs/product/snapshots/<UTC timestamp>/ with a manifest.
The changelog is docs/product/snapshots/CHANGELOG.md (append-only).
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

DOCS = ("PRODUCT.md", "SCOPE.md", "WAVES.md")


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git_head(root: Path) -> str:
    try:
        out = subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"],
                             capture_output=True, text=True, check=False)
        return out.stdout.strip() or "unknown"
    except OSError:
        return "unknown"


def latest(snapshots: Path) -> Path | None:
    items = sorted(p for p in snapshots.iterdir() if p.is_dir()) if snapshots.exists() else []
    return items[-1] if items else None


def manifest(snap: Path) -> dict:
    path = snap / "manifest.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def make_snapshot(root: Path, verbose: bool) -> int:
    docs = root / "docs" / "product"
    missing = [d for d in DOCS if not (docs / d).exists()]
    if missing:
        print(f"Нет файлов: {', '.join(missing)}", file=sys.stderr)
        return 1
    snapshots = docs / "snapshots"
    snapshots.mkdir(parents=True, exist_ok=True)
    prev = latest(snapshots)
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    snap = snapshots / stamp
    snap.mkdir()
    data = {"timestamp": stamp, "git_head": git_head(root), "files": {}}
    for name in DOCS:
        src = docs / name
        dst = snap / name
        shutil.copy2(src, dst)
        data["files"][name] = {"sha256": sha(src), "bytes": src.stat().st_size}
    (snap / "manifest.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    prev_data = manifest(prev) if prev else {}
    changed = []
    for name in DOCS:
        old = prev_data.get("files", {}).get(name, {}).get("sha256")
        new = data["files"][name]["sha256"]
        if old != new:
            changed.append(name)
    status = "первый срез" if not prev else ("изменения: " + ", ".join(changed) if changed else "без изменений")
    print(f"Срез {stamp}: {status}")
    for name in DOCS:
        print(f"- {name}: {data['files'][name]['sha256'][:12]} ({data['files'][name]['bytes']} байт)")
    if prev:
        print(f"Предыдущий: {prev.name}")
        for name in changed:
            old = prev / name
            new = snap / name
            if old.exists() and verbose:
                diff = subprocess.run(["diff", "-u", str(old), str(new)], capture_output=True, text=True)
                print(diff.stdout[:4000])

    changelog = snapshots / "CHANGELOG.md"
    entry = [f"## {stamp}", "", f"- git: `{data['git_head']}`", f"- статус: {status}"]
    for name in changed:
        entry.append(f"- {name}: `{data['files'][name]['sha256'][:12]}`")
    if not changelog.exists():
        changelog.write_text("# История срезов спецификации\n\n", encoding="utf-8")
    with changelog.open("a", encoding="utf-8") as fh:
        fh.write("\n".join(entry) + "\n\n")
    return 0


def list_snapshots(root: Path) -> int:
    snapshots = root / "docs" / "product" / "snapshots"
    if not snapshots.exists():
        print("Срезов нет.")
        return 0
    for p in sorted(x for x in snapshots.iterdir() if x.is_dir()):
        data = manifest(p)
        print(f"{p.name}  git={data.get('git_head','?')}  files={len(data.get('files',{}))}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--diff", action="store_true")
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    return list_snapshots(root) if args.list else make_snapshot(root, args.diff)


if __name__ == "__main__":
    sys.exit(main())
