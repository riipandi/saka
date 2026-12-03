---
status: considering
created: 2026-11-28T22:33:15+07:00
updated: 2026-12-03T17:54:37+07:00
summary: "Leftovers of plan 00015: the SPA's unhashed public files were cached a week (resolved 2026-11-29), the reduced-motion stylesheet walk had four copies (resolved by plan 00019), the CI edits were unproven on GitHub (resolved: the `Checks` job is green on PRs #30 to #32), three position stories skip the 390 px overflow gate, and the Kanban Keyboard story flaked once in WebKit. 5 items: 3 resolved, 2 considering."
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

- status: considering (trigger: a way to size the popup collision boundary to a stage)
  area: frontend/uilibs
  summary: Tooltip `Sides`, Popover `Placement`, and PreviewCard `Sides` set the `desktop` viewport global, because a 288 px popup flips at 390 px (Base UI measures collision against the viewport, not the stage). The phone-width overflow gate does not cover them; Sheet `Sides` still runs at 390 px.
  trigger: Base UI or the stories can bound collision to the stage, or a phone-width story of the same popups is added beside them.

## The Kanban Keyboard story flaked once in WebKit

- status: considering (trigger: a second WebKit failure of the same step)
  area: frontend/uilibs
  summary: In the `uilibs-webkit` run of PR #15 (run 46890605052, `storybook-dark` project), `Extra Components/Kanban › Keyboard` failed at the column step (`packages/uilibs/src/extra/kanban/kanban.stories.tsx:1503`): after `ArrowRight` on the lifted To Do handle, the live region still read `Picked up To Do.` instead of a `moved` announcement. The PR changed no Kanban code; the failed job passed on rerun, and the same job passed on PR #12.
  plan: none yet
  trigger: the same step fails again in WebKit; then reproduce it locally under WebKit and check whether `pressUntil` sends `ArrowRight` before the column drag is ready.
