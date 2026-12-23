# 033 — Load the reading italic when needed

## Problem and outcome

The first view has less than 0.1 KiB of headroom. Instrument Sans italic is only needed for rich emphasis. Keep all four original font files, font declarations, display behaviour and scene quality. Amend ADR 006 and spec 023 D-3 for preload policy alone.

## Scope

Keep preloading Instrument Sans upright and both Newsreader styles. On the app pages also preload Instrument Sans italic when either selected build document contains emphasis (em or i, including attributes and mixed case). Keep methodology independent. CSS must serve the exact same font on later edits or fallback. Count every preload including conditional ones and guard against a missing required file. Retain both byte ceilings and the environment texture. No changes to authored content, rendering, metrics or limits.

## Acceptance and validation

Compare the owner and example builds, including actual browser traffic with empty caches. Verify no unnecessary reading italic download on unstyled content and real italic on rich content. Exercise both locales and all six faces, console, layout, interaction and canvas density. Check budget, tests, lint, privacy and docs. Run the performance suite with the existing idle checks. Document incomplete results without changing thresholds. No deployment.

Keep four preloads on methodology. Require all four assets in both builds. Suppress example emphasis styling only while the initial stage is hidden if the browser requests that file early. Verify the example independently of locally copied owner JSON.
