---
status: open
created: 2026-12-03T06:11:42+07:00
updated: 2026-12-03T06:11:42+07:00
summary: "`pnpm --filter uilibs typecheck` reports 26 errors outside portext (stories missing required props, implicit-any callbacks in data-grid and input-phone), so `just typecheck` stops at uilibs. 1 item: 1 open."
count: 1
---

# uilibs typecheck is red outside portext

## 26 type errors outside portext block `just typecheck`

- status: open
  area: frontend/uilibs
  summary: `pnpm --filter uilibs typecheck` (tsrs; `tsc` agrees) reports 26 errors outside `src/portext` on `c6bad2e4`. Stories render roots without a now-required prop (TS2741): `base/meter/meter.stories.tsx:36,74` (`value`), `base/otp-field/otp-field.stories.tsx:68,226,263,320,338,392` (`length`), `base/progress/progress.stories.tsx:43,63` (`value`), `extra/aspect-ratio/aspect-ratio.stories.tsx:54` (`ratio`), `extra/badge/badge-anchor.stories.tsx:67` (`badge`), `extra/file-upload/file-upload.stories.tsx:82,314,366` (`name`), `extra/image/image.stories.tsx:80` (`src`, `alt`), `extra/step-dots/step-dots.stories.tsx:53` (`total`), `theme/theme-scope.stories.tsx:64` (`colorMode`). Implicit-any callbacks (TS7006): `data-grid/data-grid-column.tsx:570`, `data-grid/data-grid-table-body.tsx:641`, `data-grid/data-grid-table-dnd.tsx:383,929,934,941`, `extra/input-phone/input-phone.component.tsx:267`; and `data-grid/stories/_mocks.tsx:179` (TS2322). The 14 portext errors of the same run are `plan-00017-portext-remediation.md` phase 1. The likely cause is the frontend dependency upgrade `d9ae113a` (story arg types and callback inference); unproven.
  plan: none yet (found by `audit-00004-ui-portext.md`, kept out of plan-00017 by its D14)
  trigger: now; `just typecheck` cannot check webapp, e2e, or emails until uilibs is clean.
