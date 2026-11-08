#!/usr/bin/env python3
"""Check PRODUCT.md / SCOPE.md / WAVES.md against the project standard.

Usage:
    python scripts/spec_check.py [--json path] [--strict]

Exit code 0 when there are no errors, 1 otherwise. Warnings do not fail
unless --strict is passed.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

DOCS = ("PRODUCT.md", "SCOPE.md", "WAVES.md")
DEAD = ("yokhanfitness.ru", "buffit.fit", "calls.yokhan.xyz", "app.yokhan.xyz")
PLACEHOLDER = re.compile(r"\b(TBD|FIXME)\b|\bTODO\b(?!\.md)|здесь будет|заглушк", re.I)
SECTIONS = {
    "PRODUCT.md": ("для кого", "не наш", "альтернатив", "обещан", "доступ", "канал", "конкурент", "свойств"),
    "SCOPE.md": ("цель", "подцел", "сценарий", "платформ", "входит", "не входит", "приёмк", "запрет"),
    "WAVES.md": ("волна", "результат", "критерий", "свойств"),
}
SOURCE_HINT = re.compile(r"неизвестно|по словам владельца|путь:|файл|коммит|источник|readme|tasks/|docs/|head", re.I)


def read(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def wave_blocks(text: str):
    """Return [(title, body)] for headings that mention a wave number."""
    lines = text.splitlines()
    blocks, title, body = [], None, []
    for line in lines:
        if re.match(r"^#{2,4}\s+", line):
            if title is not None:
                blocks.append((title, "\n".join(body)))
            title = line
            body = []
        else:
            body.append(line)
    if title is not None:
        blocks.append((title, "\n".join(body)))
    return [(t, b) for t, b in blocks if re.search(r"(?i)волна\s+\d", t)]


def check(root: Path) -> dict:
    report = {"root": str(root), "files": {}, "errors": [], "warnings": [], "waves": []}
    texts = {}
    for name in DOCS:
        path = root / "docs" / "product" / name
        text = read(path)
        report["files"][name] = bool(text)
        if text is None:
            report["errors"].append(f"{name}: файл не найден")
            continue
        texts[name] = text
        if len(text) < 1200:
            report["errors"].append(f"{name}: слишком короткий ({len(text)} символов)")
        low = text.lower()
        missing = [s for s in SECTIONS[name] if s not in low]
        if missing:
            report["errors"].append(f"{name}: нет разделов: {', '.join(missing)}")
        if PLACEHOLDER.search(text):
            report["errors"].append(f"{name}: заглушка или TBD")
        for line in text.splitlines():
            l = line.lower()
            if any(d in l for d in DEAD) and not any(w in l for w in ("истори", "прежн", "стар", "не целевой", "прошл")):
                report["errors"].append(f"{name}: мёртвый домен в строке: {line.strip()[:80]}")
                break
        if len(re.findall(r"[А-Яа-яЁё]", text)) < 200:
            report["errors"].append(f"{name}: мало кириллицы")
    if "SCOPE.md" in texts:
        s = texts["SCOPE.md"].lower()
        if "подцел" not in s:
            report["errors"].append("SCOPE.md: нет подцелей по направлениям")
        if not SOURCE_HINT.search(s):
            report["warnings"].append("SCOPE.md: нет источников или пометок «неизвестно»")
    if "PRODUCT.md" in texts and "WAVES.md" in texts:
        props = set(re.findall(r"\bС\d+\b", texts["PRODUCT.md"]))
        used = set(re.findall(r"\bС\d+\b", texts["WAVES.md"]))
        if props and not (props & used):
            report["errors"].append("WAVES.md: не ссылается на свойства PRODUCT.md")
    if "WAVES.md" in texts:
        blocks = wave_blocks(texts["WAVES.md"])
        if not 3 <= len(blocks) <= 6:
            report["errors"].append(f"WAVES.md: волн {len(blocks)}, нужно 3–5")
        for title, body in blocks:
            checked = len(re.findall(r"^\s*- \[[xX]\]", body, re.M))
            open_items = len(re.findall(r"^\s*- \[ \]", body, re.M))
            if open_items and not checked:
                status = "не начата"
            elif open_items:
                status = "в работе"
            elif checked:
                status = "готово"
            else:
                status = "нет критериев"
            report["waves"].append({"title": title.lstrip("# ").strip(), "checked": checked, "open": open_items, "status": status})
    return report


def print_markdown(report: dict) -> None:
    print(f"# Состояние спецификации: {report['root']}")
    print()
    for name, ok in report["files"].items():
        print(f"- {name}: {'есть' if ok else 'НЕТ'}")
    print()
    if report["waves"]:
        print("| Волна | Готово | Осталось | Статус |")
        print("|---|---:|---:|---|")
        for w in report["waves"]:
            print(f"| {w['title']} | {w['checked']} | {w['open']} | {w['status']} |")
        print()
    if report["errors"]:
        print("## Ошибки")
        for e in report["errors"]:
            print(f"- {e}")
    if report["warnings"]:
        print("## Предупреждения")
        for w in report["warnings"]:
            print(f"- {w}")
    if not report["errors"] and not report["warnings"]:
        print("Ошибок и предупреждений нет.")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--json", default="")
    ap.add_argument("--strict", action="store_true")
    args = ap.parse_args()
    report = check(Path(args.root).resolve())
    print_markdown(report)
    if args.json:
        Path(args.json).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    failed = bool(report["errors"]) or (args.strict and bool(report["warnings"]))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
