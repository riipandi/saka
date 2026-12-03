# Agents Documentation Index

updated: 2026-12-03T22:26:04+07:00

Agent-only documentation. Start at the repo root `AGENTS.md` (workflow rules), then the core documents below. Everything else is reference, history, or contract — navigate from here.

## Core documents

| Path | Read it for |
| --- | --- |
| `/AGENTS.md` | Always-on rules: ambiguity protocol, workflow, git, the skill map. Scoped `AGENTS.md` files in `apps/`, `crates/`, `packages/webapp/`, `packages/uilibs/` add the area's must-knows. |
| `.agents/docs/index.md` | This map. |
| `.agents/docs/shape.md` | Layout, toolchain, commands and gates, compose stacks. |
| `.agents/docs/rules.md` | Cross-area rules: where a fact lives, dependencies, sample data, secrets and dev credentials, the build and dev loop. |
| `.agents/docs/backend.md` | Rust contracts and traps: dependency direction, modules, data and migrations, errors and transport, the SPA document, Rust code, CLI, tests. |
| `.agents/docs/frontend.md` | `packages/` contracts and traps: layout, UI library, webapp forms, state, i18n, accessibility, shortcuts, bundle, tests. |
| `.agents/docs/architecture.md` | Module anatomy, lifecycle, and the decision records with rejected alternatives. |
| `packages/uilibs/.storybook/stories/components.mdx` | The `packages/uilibs` catalog, shown in Storybook as "Components": conventions, look-alikes, every component with a link to its page. Read it before building or changing any UI. |
| `.agents/docs/stylex-authoring.md` | How to write StyleX styles and the control recipes. Read before touching any `*.stylex.ts`. |
| `.agents/docs/stylex-installation.md` | StyleX build setup. Read when changing the compiler pipeline. |

## Terms

- **Agent docs** — `.agents/docs/` (this ledger and the core documents), `AGENTS.md` (root and scoped), and the project skills in `.agents/skills/`: written for agents, English, with `file:line` evidence.
- **Human docs** — `README.md`, `PRODUCT.md`, `DESIGN.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/`, and the Storybook pages in `packages/uilibs/.storybook/stories/`: written for people, no internals beyond what a contributor needs.

There is no `llms.txt`; "LLM docs" in an archived plan means agent docs.

## Docs sync

A behavior change and its documentation land in the same commit; `rules.md` ("Where a fact lives") names the file, and this map gets the matching row.

## Project skills (`.agents/skills/`)

| Skill | Use it for |
| --- | --- |
| `agent-docs` | Every ledger or docs change: plans, issues, roadmap, handovers, index, archive, `docs/`. |
| `handoff` | Writing a handover on the owner's request. |
| `deep-audit` | Evidence-based audit of a feature or the system (backend side); report in `audit/`. |
| `ui-audit` | Audit of `packages/webapp` and `packages/uilibs`: a11y, StyleX tokens, i18n, entry budget, screens per state and width; same report shape as `deep-audit`. |
| `component-docs` | Looking up a `uilibs` component's props and examples through Storybook before reusing it (Storybook's own skill; the catalog and `<name>.mdx` still come first). |
| `write-stories`, `test-stories`, `ui-review` | Writing, running (`storybook tools test run`), and reviewing stories; Storybook's own skills, bounded by the story rules in `frontend.md`. `storybook-init`, `storybook-setup`, and `storybook-upgrade` are the setup and upgrade skills. |
| `rust-verify-harden` | Rust quality gates and the leak, deadlock, race, and boundary pass. |
| `rebase` | Syncing the current branch onto the default branch without a stash. |
| `ship` | Commit, push, PR, CI, merge, and the release when one is due (`references/release.md`). |

## Subagents (`.claude/agents/`)

`committer`, `scout`, and `tester` run on Haiku; `executor`, `researcher`, and `painter` on Sonnet. `AGENTS.md` ("Subagents") says which takes what.

The Storybook skills are copies installed by `storybook automigrate skills` or `storybook upgrade`, pinned in `skills-lock.json` (committed) and git-ignored (`.agents/skills/.gitignore`); a fresh clone runs `pnpm --filter uilibs exec storybook automigrate skills` to get them. The other entries in `.agents/skills/` are links to skills shipped by pnpm packages (TanStack), git-ignored and owned upstream.

## Plans (`.agents/docs/plans/`)

A plan is a contract: frontmatter `status`, decisions with rejected alternatives, phases with commits. Never start, resume, or continue one without the owner's explicit instruction. Completed plans archive flat to `.agents/docs/archive/`.

Live: `plan-00021-portext-touch-menu-and-ui-leftovers.md` (in progress): a tap opens the Portext context menu on touch, toolbar separators without an indent, the default test timeout, position stories at phone width, the Kanban flake, full page above the iOS keyboard, and a device check.

Archived: `plan-00020-portext-mobile-layout.md` (done 2026-12-03, shipped in v0.9.0), `plan-00019-zen-shortcut-and-leftovers.md` (done 2026-12-03, shipped in v0.8.0), `plan-00018-portext-writing-options.md` (done 2026-12-03, shipped in v0.7.0), `plan-00017-portext-remediation.md` (done 2026-12-03, shipped in v0.6.0), `plan-00016-portext-editor.md` (done 2026-11-30), `plan-00015-uilibs-storybook-and-ui-polish.md` (done 2026-11-28), `plan-00014-uilibs-implementation-audit-remediation.md` (done 2026-11-27), `plan-00013-uilibs-grid-and-gate-leftovers.md` (done 2026-11-26), `plan-00012-uilibs-data-grid-audit-remediation.md` (done 2026-11-26), `plan-00001-uilibs-improvement.md`, `plan-00002-webapp-forms-formisch.md` (both done, 2026-11-20), `plan-00003-admin-sidebar-followups.md` (done, 2026-11-21), and `plan-00004-ui-audit-remediation.md`, `plan-00005-ui-leftovers-remediation.md`, `plan-00006-webapp-unit-tests.md`, `plan-00007-agent-docs-restructure.md`, `plan-00008-uilibs-stories-by-prop.md` (all done, 2026-11-22) `plan-00009-uilibs-reshaped-props-docs.md` (done 2026-11-24), and `plan-00010-uilibs-playground-controls.md` (done 2026-11-24) are in `.agents/docs/archive/`.

## Issues (`.agents/docs/issues/`)

Findings that outlive a turn. The directory lists only files with `open` or `considering` items.

| File                               | Status                                  | Subject                                                                                                              |
| ---------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `issue-00001-workspace-hygiene.md` | considering (6 resolved, 1 considering) | Workspace hygiene: everything resolved except the location of domain modules (`modules/` vs `apps/server/modules/`). |
| `issue-00011-uilibs-storybook-polish-leftovers.md` | considering (3 resolved, 2 considering) | Plan 00015 leftovers: the SPA's unhashed public files (resolved), the reduced-motion stylesheet walk (resolved, plan 00019), the CI edits (resolved, `Checks` green on PRs #30 to #32), three position stories skip the 390 px gate, and the Kanban Keyboard story flaked once in WebKit. |
| `issue-00012-portext-editor-leftovers.md` | considering (2 considering) | Plan 00016 leftovers: a wrapped toolbar keeps an indent at a line break, and `portext-nodes.test.tsx` needs a 30 s test timeout. |
| `issue-00014-portext-touch-device-checks.md` | considering (3 considering) | Plan 00020 leftovers that only a real iPhone or iPad can prove: moving a block without a keyboard, the iOS focus zoom, and full page under the iOS keyboard. |

## Roadmap (`.agents/docs/roadmap/`)

Parked improvements with a named unlock.

| File | Status | Subject |
| --- | --- | --- |
| `roadmap-00001-parked-verifications.md` | living | Manual checks no code can replace (real screen reader, forced-colors OS mode, physical device), the data grid keyboard differences from the APG (RI-5), the parked items of the uilibs implementation audit (RI-6), and the community/enterprise edition idea. |

## Handovers (`.agents/docs/handover/`)

Session compactions, `handover-<nnnnn>-<topic>.md`, titled `# Handover: <summary>`. The directory keeps `partial` handovers and the newest one; a `done` handover moves to the archive.

| File | Status | Subject |
| --- | --- | --- |
| `handover-00023-portext-mobile-layout.md` | partial | Plan 00020 phases 1 to 8 done: the editor lays out by its own width, `contentWidth` is `full` by default, the full page bar fits a phone, tables scroll in place, touch sizing, the tablet gate and its helpers, the ledger closed; phase 9 (ship 0.9.0) pending. |

## Audits (`.agents/docs/audit/`)

Point-in-time reviews written by the `deep-audit` or `ui-audit` skill. None is live. `audit-00005-ui-portext-mobile.md` (completed, 2026-12-03: 13 fixed, M-10 and M-11 deferred to `issue-00014`), `audit-00004-ui-portext.md` (completed, 2026-12-03: 30 fixed, F-29 and F-31 deferred to the webapp consumer plan), `audit-00001-uilibs.md` (completed, 2026-11-20: 25 findings fixed, F-26 deferred) and `audit-00002-ui-uilibs.md` (completed, 2026-11-25: 14 fixed, F-11 won't fix, F-12 deferred) are in `.agents/docs/archive/`.

## Archive (`.agents/docs/archive/`)

Completed ledger files, moved unchanged (handover titles were rewritten to `# Handover: <summary>` on 2026-11-22): `plan-00001-uilibs-improvement.md`, `plan-00002-webapp-forms-formisch.md`, `plan-00003-admin-sidebar-followups.md`, `plan-00004-ui-audit-remediation.md`, `plan-00005-ui-leftovers-remediation.md`, `plan-00006-webapp-unit-tests.md`, `plan-00007-agent-docs-restructure.md`, `plan-00008-uilibs-stories-by-prop.md`, `plan-00009-uilibs-reshaped-props-docs.md`, `audit-00001-uilibs.md`, `handover-00001-cli-transport-vixum.md`, `handover-00002-uilibs-audit-plan.md`, `handover-00003-uilibs-improvement.md`, `handover-00004-webapp-forms-formisch.md`, `handover-00005-webapp-nav-container-demo.md`, `handover-00006-admin-sidebar-followups.md`, `handover-00007-ui-audit-remediation.md`, `handover-00008-ui-leftovers-remediation.md`, `handover-00009-webapp-unit-tests.md`, `handover-00010-agent-docs-restructure.md`, `handover-00011-uilibs-stories-by-prop.md`, `handover-00012-uilibs-reshaped-props-docs.md`, `plan-00010-uilibs-playground-controls.md`, `issue-00002-stale-e2e-specs.md` (resolved 2026-11-21), `issue-00003-ui-audit-leftovers.md` (resolved 2026-11-22), `issue-00004-data-grid-unread-props.md` (resolved 2026-11-24), `issue-00005-data-grid-unread-layout-flags.md` (resolved 2026-11-24), `issue-00006-description-list-no-controls.md` (resolved 2026-11-24), `issue-00007-stylex-dir-rtl-matches-lang.md` (resolved 2026-11-25), `issue-00008-command-dialog-escape-act-webkit.md` (resolved 2026-11-25), `plan-00011-uilibs-audit-remediation.md` (done 2026-11-25), `audit-00002-ui-uilibs.md` (completed 2026-11-25), `handover-00013-uilibs-playground-controls.md`., `plan-00012-uilibs-data-grid-audit-remediation.md` (done 2026-11-26), `audit-00003-uilibs-data-grid.md` (completed 2026-11-26), `handover-00014-uilibs-audit-remediation.md`, `plan-00013-uilibs-grid-and-gate-leftovers.md` (done 2026-11-26), `issue-00009-uilibs-story-gate-leftovers.md` (resolved 2026-11-26), `handover-00015-uilibs-data-grid-audit.md`, `plan-00014-uilibs-implementation-audit-remediation.md` (done 2026-11-27), `issue-00010-uilibs-audit-remediation-findings.md` (resolved 2026-11-27), `handover-00016-uilibs-leftovers.md`, `plan-00015-uilibs-storybook-and-ui-polish.md` (done 2026-11-28), `handover-00017-uilibs-implementation-audit.md`, `handover-00018-uilibs-storybook-polish.md`, `plan-00016-portext-editor.md` (done 2026-11-30), `handover-00019-portext-editor.md` (its "docs commit does not exist yet" claim is superseded by `cc975381`), `audit-00004-ui-portext.md` (completed 2026-12-03), `plan-00017-portext-remediation.md` (done 2026-12-03), `handover-00020-portext-remediation.md`, `plan-00018-portext-writing-options.md` (done 2026-12-03), `issue-00013-uilibs-typecheck-after-upgrade.md` (resolved 2026-12-03), `issue-00015-rust-ci-build-script-failure.md` (resolved 2026-12-03), `handover-00021-portext-writing-options.md`, `audit-00005-ui-portext-mobile.md` (completed 2026-12-03), `handover-00022-zen-shortcut-and-leftovers.md`.
