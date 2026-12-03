---
status: done
created: 2026-12-03T08:01:00+07:00
plan: plan-00017-portext-remediation
---

# Handover: Portext audit fixed, floating toolbar and full page shipped in v0.6.0

## What this session did

Plan 00017 ran phases 1 to 11 on the local branch `portext-remediation`, not pushed. It fixed the 32 findings of `audit-00004-ui-portext.md` (30 fixed, F-29 and F-31 deferred to the webapp consumer plan by D16) and added the owner's four requests: balanced code frames, a reshaped context menu, a floating format toolbar (D19), and a full page writing mode (D20). The last toolbar capture review produced D23 (the full page toolbar is centered in the full-width bar, one row on a desktop window). The records are in `architecture.md` (D2, D4, D19, D20, D23); `frontend.md` carries the traps below; `portext.mdx` and `portext-viewer.mdx` carry the props, the Features table, the keyboard table (F-22 fixed), Accessibility, and Caveats; `CHANGELOG.md` `[Unreleased]` lists the user-visible changes.

The ledger moved: `audit-00004-ui-portext.md` (completed) and `handover-00019-portext-editor.md` (a one-line note says its "docs commit does not exist yet" claim is superseded by `cc975381`) moved to `archive/`; `issue-00012` was rechecked and stays (a line reference moved); `issue-00013-uilibs-typecheck-after-upgrade.md` is untouched. `plan-00017` stays `in-progress`: phase 12 (final validation and ship) is pending, and the plan archives after the ship.

## Commits (this slice)

- `cc8e0c9d` fix(uilibs): type the portext viewer maps and name the dark story project.
- `6287f37c` fix(uilibs): keep portext keys unique and markdown marks intact.
- `e7bb33a9` fix(uilibs): fix portext code block keys and focus.
- `a0f55dcd` feat(uilibs): add portext focus handle, viewer props, and menu announcements.
- `641a1b32` fix(uilibs): align portext styles and balance the code frames.
- `90573e68` feat(uilibs): reshape the portext context menu.
- `5a655cae` feat(uilibs): add the portext floating format toolbar.
- `7dc3ceda`, `c040fc80` feat and fix: the full page writing mode and its first toolbar wrap.
- `7a37f6c1` perf(uilibs): make portext conversion and stats linear.
- `25aaebdb` refactor(uilibs): state portext comment reasons and drop unused exports.
- `1839df1e` fix(uilibs): center the portext full page toolbar on one row.
- The commit titled `docs: record the portext remediation and close audit-00004` (this handover's own; hash in `git log`).

## What stayed open / the trap

- Phase 12 of `plan-00017` closed after this handover was written: six blockers fixed (06d106a2, b44ca998; D24 to D27), `just test-ui` green in Chromium, Firefox, and WebKit, PR #27 merged (df40f803), released as v0.6.0; the plan is archived.
- `issue-00012` (the wrapped toolbar indent, the 30 s timeout in `portext-nodes.test.tsx`) and `issue-00013` (26 type errors outside portext) are open, unchanged in intent.
- F-29 (every viewer table region is named "Table") and F-31 (residual hardening notes) wait for the webapp consumer plan; no webapp page imports Portext yet, so the entry budget did not move.
- A real screen reader pass and a forced-colors OS pass are still `roadmap-00001`; the announcements and the forced-colors branches are tested by reading the DOM and the shipped rules only.

The trap: a Base UI Popover takes `Escape` before a handler on a bubbling ancestor sees it, so the floating toolbar listens on capture, and the first `Escape` in the text only puts the bar away; full page mode relies on the second one reaching the frame. Likewise `runSlashItem` returns false unless a slash menu is open, so the context menu's Insert runs `item.command` directly.

## Next steps

- Run phase 12 on the owner's go-ahead for the push.
- The webapp consumer plan, with `PortextEditor` imported lazily, takes F-29 and F-31.
