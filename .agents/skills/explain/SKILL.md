---
name: explain
description: >-
    Explain the Saka project to a person: what it is, why it is built this way, its architecture, the server, a crate, the
    webapp, a UI component, a past decision, how to run it, where it stands, and what a term means. Use when someone asks
    what this project is, how something in it works, why a choice was made, whether a feature exists yet, where something
    is documented, or runs /explain. Takes an optional topic or question as a hint. Read-only.
argument-hint: "[topic or question, e.g. overview | why | architecture | server | webapp | ui | portext | run | status | decisions | vixum | issue-00001 | 'why no shared AppState?']"
---

# Explain the project

Answer a person's question about this repository from its own files, in the language they write in. This skill says where to look, how deep to go, and how to shape the answer, so that two runs on the same question agree.

It only explains: it never edits files, builds, starts a server, or runs tests. If the person also asks for a change, finish the explanation and point to the skill that does it (`agent-docs`, `triage-issue`, `deep-audit`, `ui-audit`, `write-stories`, `ship`).

## 1. Classify the question

The hint is the text after `/explain`, or the question itself. Map it to one topic; when it fits two, answer the first and offer the second in one line.

| Hint or question | Topic | Answer shape (`references/answer-shapes.md`) |
| --- | --- | --- |
| empty, `overview`, "what is this" | overview | Overview |
| `why`, "who is it for", "why a monolith" | why | Why |
| `architecture`, `structure`, `layout`, "how do the parts fit" | architecture | Architecture |
| `server`, `api`, `cli`, a crate, a route, a command | backend | Part |
| `webapp`, `forms`, `i18n`, `state`, `emails`, `e2e` | frontend | Part |
| `ui`, `uilibs`, `portext`, `tokens`, a component name | ui | Component |
| `run`, `dev`, `build`, `test`, `deploy`, `install` | how-to | How-to |
| `decisions`, "why X and not Y" | decision | Decision |
| `status`, `progress`, `next`, "does X work yet" | status | Status |
| `changelog`, a version, "what changed" | release | Release |
| an `issue-`, `plan-`, `audit-`, `handover-`, or `roadmap-` number | ledger | Ledger entry |
| a term ("vixum", "ledger", "gate") | term | Term (`references/glossary.md`) |
| `docs`, "where is X documented" | docs | Document map |

A bare number (`#12`) is a GitHub issue, not a ledger entry: point to `triage-issue`.

## 2. Read only what the topic needs

| Topic | Read, in this order |
| --- | --- |
| overview | `README.md`, `docs/product.md`, then the `[Unreleased]` and newest release sections of `CHANGELOG.md` |
| why | `docs/product.md` ("Users", "Product Purpose", "Positioning", "Product Principles") |
| architecture | `.agents/docs/shape.md` ("Layout"), `.agents/docs/backend.md` ("Layout", "Dependency direction"), `.agents/docs/frontend.md` ("Layout") |
| backend | the matching section of `.agents/docs/backend.md`, then the source in `apps/server/src/` or `crates/<name>/src/`; `docs/commandline.md` for a command |
| frontend | the matching section of `.agents/docs/frontend.md`, then the source in `packages/<name>/` |
| ui | `packages/uilibs/.storybook/stories/components.mdx` (the catalog), the component's own `<name>.mdx`, `design-system.mdx` or `docs/design.md` for the look |
| how-to | `README.md` ("Quick Start"), `CONTRIBUTING.md`, `.agents/docs/shape.md` ("Commands"); `docs/deployment.md` for deployment |
| decision | the matching record in `.agents/docs/architecture.md` |
| status | `.agents/docs/index.md` (live plans, issues, roadmap), `docs/product.md` ("Capabilities and Constraints", "Roadmap"), `git log --oneline -15`, then the code of the feature asked about |
| release | the version's section of `CHANGELOG.md` |
| ledger | the file, found by its number in `.agents/docs/` (finished ones are in `archive/`) |
| docs | `docs/index.md` for people, `.agents/docs/index.md` for agents |

`architecture.md` and `frontend.md` are over 100 KB. List their headings (`grep -n '^##' <file>`), then read only the section that matches; never read either whole.

## 3. Check that it exists

The docs describe contracts ahead of the code, so a documented feature may be a stub or absent. Before saying that something works:

1. Open its source. A file holding only a module comment is a stub.
2. For a CLI command, read its dispatch in `apps/server/src/cmd/`; an unfinished one returns `is not implemented yet`.
3. For a library, check that `Cargo.toml` or the package's `package.json` lists it.

Then use one of three words: **works** (the code is there), **stub** (declared, no behavior), **planned** (only in the docs). When two documents disagree, or a document disagrees with the code, the code wins; say that they differ.

## 4. Shape the answer

Use the matching shape in [references/answer-shapes.md](references/answer-shapes.md). Common to all of them:

1. **Lead with the direct answer** in one or two sentences.
2. **Support it** with the few facts that carry it: a table for a comparison, a short list otherwise, a small Mermaid diagram only for a flow or a dependency graph.
3. **Cite** each claim with its file and section or line, e.g. "`docs/product.md`, Positioning" or "`apps/server/src/cmd/mod.rs:123`".
4. **Point onward** to one or two files. Prefer human docs (`README.md`, `docs/`, Storybook); name a file in `.agents/docs/` when it is the only source.

Length: 3 to 10 lines for a direct question, about 40 at most for the overview or the architecture. Explain a term at its first use when the person may not know it ([references/glossary.md](references/glossary.md)), not one they already used correctly.

## 5. When the files do not answer

Say so, name the files you checked, and stop. General knowledge about a library (axum, StyleX, Base UI) may help; give it in a separate sentence marked as not from this repository. Never invent a number, a decision, a reason, or a status.

Never open a `.env` file or quote a secret, even when the question is about configuration: explain it from `.env.example` and `docs/commandline.md`, naming variables without their values.

## 6. Check before sending

- The answer is in the person's language; paths, commands, and identifiers stay as in the repository.
- Each claim has its source, and nothing planned or stubbed is described as working.
- No file was changed.
