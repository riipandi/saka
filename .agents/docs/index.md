# Agents Documentation Index

updated: 2027-01-02T14:05:31+07:00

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
- **Human docs** — `README.md`, `docs/product.md`, `docs/design.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/`, and the Storybook pages in `packages/uilibs/.storybook/stories/`: written for people, no internals beyond what a contributor needs.

There is no `llms.txt`; "LLM docs" in an archived plan means agent docs.

## Docs sync

A behavior change and its documentation land in the same commit; `rules.md` ("Where a fact lives") names the file, and this map gets the matching row.

## Project skills (`.agents/skills/`)

| Skill | Use it for |
| --- | --- |
| `agent-docs` | Every ledger or docs change: plans, issues, roadmap, handovers, index, archive, `docs/`. |
| `handoff` | Writing a handover on the owner's request. |
| `explain` | Explaining the project to a person: overview, a part, a decision, status, a term; read-only, and it checks the code before calling a documented feature working. |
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

Live: none.

Archived: `plan-00026-base-ui-1-10-and-dependencies.md` (done 2026-12-25, Password Field, filterable Select, Listbox, instant popups, and every dependency), `plan-00025-security-headers-and-csp.md` (done 2026-12-11, baseline security headers and an enforced CSP; closes `issue-00019`), `plan-00024-slider-size.md` (done 2026-12-08, the Slider `size`), `plan-00023-uilibs-readiness-remediation.md` (done 2026-12-08, fixes `audit-00006`), `plan-00022-touch-focus-zoom-keyboard-and-story-groups.md` (done 2026-12-04, shipped in v0.11.0), `plan-00021-portext-touch-menu-and-ui-leftovers.md` (done 2026-12-04, shipped in v0.10.0), `plan-00020-portext-mobile-layout.md` (done 2026-12-03, shipped in v0.9.0), `plan-00019-zen-shortcut-and-leftovers.md` (done 2026-12-03, shipped in v0.8.0), `plan-00018-portext-writing-options.md` (done 2026-12-03, shipped in v0.7.0), `plan-00017-portext-remediation.md` (done 2026-12-03, shipped in v0.6.0), `plan-00016-portext-editor.md` (done 2026-11-30), `plan-00015-uilibs-storybook-and-ui-polish.md` (done 2026-11-28), `plan-00014-uilibs-implementation-audit-remediation.md` (done 2026-11-27), `plan-00013-uilibs-grid-and-gate-leftovers.md` (done 2026-11-26), `plan-00012-uilibs-data-grid-audit-remediation.md` (done 2026-11-26), `plan-00001-uilibs-improvement.md`, `plan-00002-webapp-forms-formisch.md` (both done, 2026-11-20), `plan-00003-admin-sidebar-followups.md` (done, 2026-11-21), and `plan-00004-ui-audit-remediation.md`, `plan-00005-ui-leftovers-remediation.md`, `plan-00006-webapp-unit-tests.md`, `plan-00007-agent-docs-restructure.md`, `plan-00008-uilibs-stories-by-prop.md` (all done, 2026-11-22) `plan-00009-uilibs-reshaped-props-docs.md` (done 2026-11-24), and `plan-00010-uilibs-playground-controls.md` (done 2026-11-24) are in `.agents/docs/archive/`.

## Issues (`.agents/docs/issues/`)

Findings that outlive a turn. The directory lists only files with `open` or `considering` items.

| File                               | Status                                  | Subject                                                                                                              |
| ---------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `issue-00001-workspace-hygiene.md` | considering (6 resolved, 1 considering) | Workspace hygiene: everything resolved except the location of domain modules (`modules/` vs `apps/server/modules/`). |
| `issue-00020-nightly-ui-library-failures.md` | open (4 resolved, 1 open, 1 considering) | The nightly `CI - UI Library` failures of December 2026: the fixed conversion time limit, two flaky unit tests (one fixed), a Portext story that clicked too early (fixed), an AlertDialog story that measured mid-animation (fixed), four one-off stories. |

## Roadmap (`.agents/docs/roadmap/`)

Parked improvements with a named unlock.

| File | Status | Subject |
| --- | --- | --- |
| `roadmap-00001-parked-verifications.md` | living | Manual checks no code can replace (real screen reader, forced-colors OS mode, physical device), the data grid keyboard differences from the APG (RI-5), the parked items of the uilibs implementation audit (RI-6), the `@dnd-kit` maintenance watch (RI-7), and the community/enterprise edition idea. |

## Handovers (`.agents/docs/handover/`)

Session compactions, `handover-<nnnnn>-<topic>.md`, titled `# Handover: <summary>`. The directory keeps `partial` handovers and the newest one; a `done` handover moves to the archive.

| File | Status | Subject |
| --- | --- | --- |
| `handover-00030-base-ui-1-10-and-dependencies.md` | done | Plan 00026 closed: the new `uilibs` parts, the dependency and toolchain moves, the traps (real-pointer stories under load, Vite's first run, `vp fmt`), and the gate numbers. |

## Audits (`.agents/docs/audit/`)

Point-in-time reviews written by the `deep-audit` or `ui-audit` skill. Live: none. `audit-00006-ui-uilibs-readiness.md` (completed, 2026-12-08: 35 fixed, F-36 resolved by `plan-00025` (`issue-00019`); readiness of `packages/uilibs` before adoption), `audit-00005-ui-portext-mobile.md` (completed, 2026-12-03: 13 fixed, M-10 and M-11 deferred to `issue-00014`), `audit-00004-ui-portext.md` (completed, 2026-12-03: 30 fixed, F-29 and F-31 deferred to the webapp consumer plan), `audit-00001-uilibs.md` (completed, 2026-11-20: 25 findings fixed, F-26 deferred) and `audit-00002-ui-uilibs.md` (completed, 2026-11-25: 14 fixed, F-11 won't fix, F-12 deferred) are in `.agents/docs/archive/`.

## Archive (`.agents/docs/archive/`)

Completed ledger files, moved unchanged (handover titles were rewritten to `# Handover: <summary>` on 2026-11-22): `plan-00001-uilibs-improvement.md`, `plan-00002-webapp-forms-formisch.md`, `plan-00003-admin-sidebar-followups.md`, `plan-00004-ui-audit-remediation.md`, `plan-00005-ui-leftovers-remediation.md`, `plan-00006-webapp-unit-tests.md`, `plan-00007-agent-docs-restructure.md`, `plan-00008-uilibs-stories-by-prop.md`, `plan-00009-uilibs-reshaped-props-docs.md`, `audit-00001-uilibs.md`, `handover-00001-cli-transport-vixum.md`, `handover-00002-uilibs-audit-plan.md`, `handover-00003-uilibs-improvement.md`, `handover-00004-webapp-forms-formisch.md`, `handover-00005-webapp-nav-container-demo.md`, `handover-00006-admin-sidebar-followups.md`, `handover-00007-ui-audit-remediation.md`, `handover-00008-ui-leftovers-remediation.md`, `handover-00009-webapp-unit-tests.md`, `handover-00010-agent-docs-restructure.md`, `handover-00011-uilibs-stories-by-prop.md`, `handover-00012-uilibs-reshaped-props-docs.md`, `plan-00010-uilibs-playground-controls.md`, `issue-00002-stale-e2e-specs.md` (resolved 2026-11-21), `issue-00003-ui-audit-leftovers.md` (resolved 2026-11-22), `issue-00004-data-grid-unread-props.md` (resolved 2026-11-24), `issue-00005-data-grid-unread-layout-flags.md` (resolved 2026-11-24), `issue-00006-description-list-no-controls.md` (resolved 2026-11-24), `issue-00007-stylex-dir-rtl-matches-lang.md` (resolved 2026-11-25), `issue-00008-command-dialog-escape-act-webkit.md` (resolved 2026-11-25), `plan-00011-uilibs-audit-remediation.md` (done 2026-11-25), `audit-00002-ui-uilibs.md` (completed 2026-11-25), `handover-00013-uilibs-playground-controls.md`., `plan-00012-uilibs-data-grid-audit-remediation.md` (done 2026-11-26), `audit-00003-uilibs-data-grid.md` (completed 2026-11-26), `handover-00014-uilibs-audit-remediation.md`, `plan-00013-uilibs-grid-and-gate-leftovers.md` (done 2026-11-26), `issue-00009-uilibs-story-gate-leftovers.md` (resolved 2026-11-26), `handover-00015-uilibs-data-grid-audit.md`, `plan-00014-uilibs-implementation-audit-remediation.md` (done 2026-11-27), `issue-00010-uilibs-audit-remediation-findings.md` (resolved 2026-11-27), `handover-00016-uilibs-leftovers.md`, `plan-00015-uilibs-storybook-and-ui-polish.md` (done 2026-11-28), `handover-00017-uilibs-implementation-audit.md`, `handover-00018-uilibs-storybook-polish.md`, `plan-00016-portext-editor.md` (done 2026-11-30), `handover-00019-portext-editor.md` (its "docs commit does not exist yet" claim is superseded by `cc975381`), `audit-00004-ui-portext.md` (completed 2026-12-03), `plan-00017-portext-remediation.md` (done 2026-12-03), `handover-00020-portext-remediation.md`, `plan-00018-portext-writing-options.md` (done 2026-12-03), `issue-00013-uilibs-typecheck-after-upgrade.md` (resolved 2026-12-03), `issue-00015-rust-ci-build-script-failure.md`, `issue-00016-firefox-story-timing-flakes.md` (resolved 2026-12-03), `handover-00021-portext-writing-options.md`, `audit-00005-ui-portext-mobile.md` (completed 2026-12-03), `handover-00022-zen-shortcut-and-leftovers.md`, `handover-00023-portext-mobile-layout.md`, `issue-00011-uilibs-storybook-polish-leftovers.md` (resolved 2026-12-04), `issue-00012-portext-editor-leftovers.md` (resolved 2026-12-04), `issue-00014-portext-touch-device-checks.md` (resolved 2026-12-04), `handover-00024-portext-touch-menu-and-leftovers.md`, `handover-00025-touch-focus-zoom-keyboard-and-story-groups.md`, `issue-00017-uilibs-selection-leftovers.md` (resolved 2026-12-08), `plan-00023-uilibs-readiness-remediation.md` (done 2026-12-08), `audit-00006-ui-uilibs-readiness.md` (completed 2026-12-08), `handover-00026-uilibs-readiness-paused-after-theme-boot.md`, `handover-00027-uilibs-readiness-remediation-closed.md` (partial: its live content moved to `handover-00027`), `plan-00024-slider-size.md` (done 2026-12-08), `issue-00018-uilibs-readiness-follow-ups.md` (resolved 2026-12-08: the Slider `size` resolved, the light Calendar surface `wontfix`), `handover-00028-slider-size.md` (done), `issue-00019-server-csp-and-security-headers.md` (resolved 2026-12-11), `plan-00025-security-headers-and-csp.md` (done 2026-12-11), `handover-00029-security-headers-and-csp.md` (done) and `plan-00026-base-ui-1-10-and-dependencies.md` (done 2026-12-25).
