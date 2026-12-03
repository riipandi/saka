---
status: resolved
created: 2026-11-28T22:33:15+07:00
updated: 2026-12-04T00:31:00+07:00
summary: "Leftovers of plan 00015: the SPA's unhashed public files were cached a week (resolved 2026-11-29), the reduced-motion stylesheet walk had four copies (resolved by plan 00019), the CI edits were unproven on GitHub (resolved: the `Checks` job is green on PRs #30 to #32), three position stories skipped the 390 px overflow gate (resolved by plan 00021), and the Kanban Keyboard story flaked once in WebKit (resolved as not reproducible). 5 items: 5 resolved."
count: 5
---

# uilibs Storybook polish leftovers

## The SPA's unhashed public files are cached for a week

- status: resolved (2026-11-29)
  area: backend/apps/server
  summary: `apps/server/src/transport/spa.rs` layered `immutable_assets` over `/assets/*` only; every other embedded file (`favicon.*`, `manifest.json`) kept memory-serve 2.4.0's default `max-age=604800, stale-while-revalidate=86400` (`options.rs:43-46`), the same default that served a stale Storybook `index.json`. `backend.md` called it "memory-serve's revalidating default", which is not what the crate sends.
  resolution: the owner asked; `spa.rs` builds the asset router with `.cache_control(CacheControl::NoCache).html_cache_control(CacheControl::NoCache)`, so unhashed files answer `no-cache` and a 304 on a conditional request, while `/assets/*` keeps `public, max-age=31536000, immutable`. The test `unhashed_files_revalidate_and_hashed_assets_are_immutable` failed with `max-age=604800` before the change and passes after; `backend.md` ("Traps") now states what the crate sends and what the server overrides. `routes.json` and `.vite/*` stay 404 (build metadata, unchanged).
  trigger: None — closed.

## The reduced-motion stylesheet walk was copied in four stories

- status: resolved (2026-12-03, plan-00019 phase 3, `9ecfcc67`)
  area: frontend/uilibs
  summary: `mediaRules` in `src/contracts/motion.ts` is the one reader; `toast.stories.tsx:337`, `theme/theme-switcher.stories.tsx:24`, and `data-grid/stories/data-grid-rows.stories.tsx:1177` still carried their own copy of the same walk.
  resolution: `mediaRules` already returns every rule under a query that matches the element, which is what the walks did, so it was not extended; the three stories call it, and so does a fourth identical copy in `tabs.stories.tsx` that a grep for `instanceof CSSMediaRule` found. `just test-ui` passes (271 files, 2609 tests) and the grep over `*.stories.tsx` is empty.
  trigger: None, closed.

## The CI edits of plan 00015 were unproven on GitHub

- status: resolved (2026-12-03, `Checks` job green on PRs #30, #31, and #32)
  area: ci
  summary: `uilibs.yml` now installs Chromium in the `checks` job and runs `check:docs:render` after `storybook:build` (about 35 s locally, job timeout raised from 15 to 20 minutes). `actionlint` is not installed here, so the file was only parsed as YAML.
  resolution: the `Checks` job ran on GitHub and passed on #30 (1m44s), #31 (1m28s), and #32 (1m40s). PRs #28 and #29 reported no `Checks` run (a release branch and a docs-only change). The required-check names in branch protection did not need an update.
  trigger: None, closed.

## Three position stories skip the 390 px overflow gate

- status: resolved (2026-12-04, plan-00021 phase 4, `80cf2712`)
  area: frontend/uilibs
  summary: Tooltip `Sides`, Popover `Placement`, and PreviewCard `Sides` set the `desktop` viewport global, because a 288 px popup flips at 390 px (Base UI measures collision against the viewport, not the stage). The phone-width overflow gate did not cover them; Sheet `Sides` still ran at 390 px.
  resolution: `PlacementStage` (`src/contracts/story-axes.tsx`) is a column (`paddingBlock` 160 px, `rowGap` 80 px) with the `right` cell at the start edge and the `left` cell at the end edge (`:dir(rtl)` swaps them) and `top` and `bottom` centred, so each popup has its room and no Base UI prop changes. The three `desktop` globals are gone. Before the stage change, with the global dropped, Popover `Placement` and PreviewCard `Sides` failed with `the popup is not on the right of its trigger: expected false to be true`; after it Tooltip `Sides`, Popover `Placement`, PreviewCard `Sides`, Sheet `Sides`, and `src/contracts` pass at 390 px in Chromium, WebKit, and Firefox, light and dark (110 tests per engine, the overflow gate included). The decision is in `architecture.md` ("Popup position stories run at phone width").
  trigger: None, closed.

## The Kanban Keyboard story flaked once in WebKit

- status: resolved (2026-12-04, plan-00021 phase 5: not reproducible in 66 WebKit runs)
  area: frontend/uilibs
  summary: In the `uilibs-webkit` run of PR #15 (run 46890605052, `storybook-dark` project), `Extra Components/Kanban › Keyboard` failed at the column step (`packages/uilibs/src/extra/kanban/kanban.stories.tsx:1503`): after `ArrowRight` on the lifted To Do handle, the live region still read `Picked up To Do.` instead of a `moved` announcement. The PR changed no Kanban code; the failed job passed on rerun, and the same job passed on PR #12.
  resolution: the story ran 66 times in WebKit, 33 in light and 33 in dark, with no failure: 30 loops of `vitest run --project storybook --project storybook-dark -t Keyboard` on an idle machine, and 3 runs of the whole `src/extra` and `src/base` story set under load (`Keyboard` 523 to 1345 ms). The WebKit history since PR #15 is clean. No code changed.
  trigger: reopen on a second WebKit failure of the `Keyboard` step; then log the live region text and the lifted state at the `ArrowRight` step and check whether `pressUntil` sends the key before the column drag is ready.
