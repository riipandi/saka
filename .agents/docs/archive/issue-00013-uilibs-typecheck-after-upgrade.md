---
status: resolved
created: 2026-12-03T06:11:42+07:00
updated: 2026-12-03T17:54:37+07:00
summary: "`pnpm --filter uilibs typecheck` reported 26 errors outside portext (stories missing required props, implicit-any callbacks in data-grid and input-phone), so `just typecheck` stopped at uilibs; all 26 fixed in the stories and callbacks in plan 00019. 1 item: 1 resolved."
count: 1
---

# uilibs typecheck is red outside portext

## 26 type errors outside portext block `just typecheck`

- status: resolved (2026-12-03, plan-00019 phase 2, `a4a3e52f`)
  area: frontend/uilibs
  summary: `pnpm --filter uilibs typecheck` (tsrs; `tsc` agrees) reports 26 errors outside `src/portext` on `c6bad2e4`. Stories render roots without a now-required prop (TS2741): `base/meter/meter.stories.tsx:36,74` (`value`), `base/otp-field/otp-field.stories.tsx:68,226,263,320,338,392` (`length`), `base/progress/progress.stories.tsx:43,63` (`value`), `extra/aspect-ratio/aspect-ratio.stories.tsx:54` (`ratio`), `extra/badge/badge-anchor.stories.tsx:67` (`badge`), `extra/file-upload/file-upload.stories.tsx:82,314,366` (`name`), `extra/image/image.stories.tsx:80` (`src`, `alt`), `extra/step-dots/step-dots.stories.tsx:53` (`total`), `theme/theme-scope.stories.tsx:64` (`colorMode`). Implicit-any callbacks (TS7006): `data-grid/data-grid-column.tsx:570`, `data-grid/data-grid-table-body.tsx:641`, `data-grid/data-grid-table-dnd.tsx:383,929,934,941`, `extra/input-phone/input-phone.component.tsx:267`; and `data-grid/stories/_mocks.tsx:179` (TS2322). The 14 portext errors of the same run are `plan-00017-portext-remediation.md` phase 1. The likely cause is the frontend dependency upgrade `d9ae113a` (story arg types and callback inference); unproven.
  plan: none yet (found by `audit-00004-ui-portext.md`, kept out of plan-00017 by its D14)
  resolution: required props are passed from `args` in the 18 story renders, callbacks got the types of the library signatures (`Subscribe` is a union; dnd-kit's `DndContext` does not contextually type), and the flag mock spreads `title` because the flags' props type dropped it. No component type was loosened, no `@ts-expect-error`, no `any`. `pnpm --filter uilibs typecheck` and `just typecheck` exit 0. The earlier "uilibs typecheck 0 errors" claims (plan-00018, handover-00021) ran `tsc -p .`, not the package script.
  trigger: None, closed.
