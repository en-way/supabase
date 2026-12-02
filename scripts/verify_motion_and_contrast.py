#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
scripts/verify_motion_and_contrast.py

Automated WCAG 2.1 contrast & motion-safety gate for the multi-theme vivid design system:
1. Parses all 5 theme colors (violet / emerald / ocean / rose / amber) across Light and Dark
   modes (10 full variants) from app/globals.css, and asserts >= 4.5:1 WCAG AA contrast for
   every foreground/background token pair AND every --grad-brand gradient endpoint.
2. Verifies 3-level motion overrides ([data-motion="off"], [data-motion="lite"] .decor-loop),
   @media (prefers-reduced-motion: reduce), and @media print hiding of .decor-loop / .orb.
3. Verifies every custom @keyframes in tailwind.config.ts is referenced by an animation
   and that the inline enwayAnimatePlugin registers animate-in utilities.
"""

import io
import pathlib
import re
import sys

if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
GLOBALS_CSS = REPO_ROOT / "app" / "globals.css"
TAILWIND_CFG = REPO_ROOT / "tailwind.config.ts"


def srgb_to_linear(channel: int) -> float:
    c = channel / 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def relative_luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = (srgb_to_linear(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_ratio(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> float:
    l1 = relative_luminance(c1)
    l2 = relative_luminance(c2)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def extract_block(css: str, selector: str) -> str:
    pat = re.compile(r"(?:^|\n)" + re.escape(selector) + r"\s*\{([\s\S]*?)\n\}")
    m = pat.search(css)
    if not m:
        raise AssertionError(f"Could not locate CSS block for {selector}")
    return m.group(1)


def parse_rgb_vars(block: str) -> dict[str, tuple[int, int, int]]:
    out: dict[str, tuple[int, int, int]] = {}
    for m in re.finditer(r"--([a-z0-9-]+)\s*:\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s*;", block):
        out[m.group(1)] = (int(m.group(2)), int(m.group(3)), int(m.group(4)))
    return out


def parse_grad_brand_stops(block: str) -> list[tuple[int, int, int]]:
    grad_m = re.search(r"--grad-brand\s*:\s*linear-gradient\(([^;]+)\);", block)
    if not grad_m:
        return []
    return [
        (int(r), int(g), int(b))
        for r, g, b in re.findall(r"rgb\(\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s*\)", grad_m.group(1))
    ]


CONTRAST_PAIRS = [
    ("fg", "surface", 4.5),
    ("fg", "bg", 4.5),
    ("fg-muted", "surface", 4.5),
    ("fg-subtle", "surface", 4.5),
    ("fg-subtle", "surface-2", 4.5),
    ("primary-fg", "primary", 4.5),
    ("primary-soft-fg", "primary-soft", 4.5),
    ("primary-soft-fg", "surface", 4.5),
    ("accent-violet-strong", "surface", 4.5),
    ("accent-coral-strong", "surface", 4.5),
    ("accent-lime-strong", "surface", 4.5),
    ("accent-sky-strong", "surface", 4.5),
    ("success", "surface", 4.5),
    ("danger", "surface", 4.5),
    ("warning", "surface", 4.5),
    ("info", "surface", 4.5),
]

THEME_COLORS = ("violet", "emerald", "ocean", "rose", "amber")


def verify_contrast(css: str) -> None:
    base_light_block = extract_block(css, ":root")
    base_dark_block = extract_block(css, ".dark")
    base_light_tokens = parse_rgb_vars(base_light_block)
    base_dark_tokens = parse_rgb_vars(base_dark_block)

    total_pairs_checked = 0
    total_stops_checked = 0
    failures: list[str] = []

    for color in THEME_COLORS:
        for mode in ("light", "dark"):
            tokens = dict(base_light_tokens if mode == "light" else base_dark_tokens)
            active_block = base_light_block if mode == "light" else base_dark_block
            if color != "violet":
                sel = (
                    f'[data-theme-color="{color}"]'
                    if mode == "light"
                    else f'.dark[data-theme-color="{color}"]'
                )
                override_block = extract_block(css, sel)
                tokens.update(parse_rgb_vars(override_block))
                active_block = override_block

            label = f"{color}/{mode}"
            for fg_key, bg_key, min_ratio in CONTRAST_PAIRS:
                total_pairs_checked += 1
                if fg_key not in tokens or bg_key not in tokens:
                    failures.append(f"[{label}] missing token: {fg_key} or {bg_key}")
                    continue
                ratio = contrast_ratio(tokens[fg_key], tokens[bg_key])
                if ratio < min_ratio:
                    failures.append(
                        f"[{label}] {fg_key} on {bg_key} = {ratio:.2f}:1 (< {min_ratio}:1)"
                    )

            stops = parse_grad_brand_stops(active_block)
            if not stops:
                failures.append(f"[{label}] missing --grad-brand stops")
            elif "primary-fg" in tokens:
                for idx, stop_rgb in enumerate(stops):
                    total_stops_checked += 1
                    ratio = contrast_ratio(tokens["primary-fg"], stop_rgb)
                    if ratio < 4.5:
                        failures.append(
                            f"[{label}] primary-fg on --grad-brand stop #{idx} {stop_rgb} = {ratio:.2f}:1 (< 4.5:1)"
                        )

    if failures:
        raise AssertionError("WCAG AA contrast failures:\n  " + "\n  ".join(failures))

    print(
        f"✅ WCAG AA Contrast: {len(THEME_COLORS)} themes × light/dark "
        f"({total_pairs_checked} token pairs + {total_stops_checked} brand gradient stops) >= 4.5:1"
    )


def verify_motion_guards(css: str) -> None:
    required_snippets = [
        '[data-motion="off"] *',
        '[data-motion="lite"] .decor-loop',
        "@media (prefers-reduced-motion: reduce)",
        "@media print",
    ]
    for snippet in required_snippets:
        if snippet not in css:
            raise AssertionError(f"Missing required motion/print guard in globals.css: {snippet}")

    print_block = css.split("@media print", 1)[1]
    if ".decor-loop" not in print_block or ".orb" not in print_block:
        raise AssertionError("@media print must hide .decor-loop and .orb")
    print("✅ Motion & Print Guards: data-motion=off/lite, prefers-reduced-motion, and @media print verified")


def verify_tailwind_keyframes(cfg: str) -> None:
    if '".animate-in"' not in cfg or "enwayAnimatePlugin" not in cfg:
        raise AssertionError("tailwind.config.ts must register enwayAnimatePlugin for .animate-in utilities")

    kf_match = re.search(r"keyframes:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*animation:", cfg)
    anim_match = re.search(r"animation:\s*\{([\s\S]*?)\n\s*\},", cfg)
    if not kf_match or not anim_match:
        raise AssertionError("Could not parse keyframes/animation sections in tailwind.config.ts")

    kf_names = re.findall(r'^\s*"?([a-z0-9-]+)"?\s*:\s*\{', kf_match.group(1), re.M)
    anim_body = anim_match.group(1)
    unused = [name for name in kf_names if name not in anim_body]
    if unused:
        raise AssertionError(f"Unreferenced keyframes in tailwind.config.ts: {unused}")
    print(f"✅ Tailwind Motion Tokens: {len(kf_names)} keyframes all referenced + animate-in plugin active")


def main() -> int:
    css = GLOBALS_CSS.read_text(encoding="utf-8")
    cfg = TAILWIND_CFG.read_text(encoding="utf-8")
    verify_contrast(css)
    verify_motion_guards(css)
    verify_tailwind_keyframes(cfg)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
