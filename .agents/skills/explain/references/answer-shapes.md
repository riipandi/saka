# Answer shapes

One shape per topic, so the same question gets the same kind of answer. Fill each slot from the files named in the skill; drop a slot that has nothing to say rather than padding it.

## Overview

1. What it is, one sentence: a starter template for a monolith, one Rust binary that serves its own React app.
2. Who it is for, and that it is a personal-use template (`README.md`, the note at the top).
3. The parts: a table of `apps/server`, `crates/`, `packages/webapp`, `packages/uilibs`, `packages/emails`, `packages/e2e`, one line each.
4. How they fit: the release binary embeds the built webapp and serves it beside the API.
5. What works today and what is a stub or planned (skill section 3).
6. The latest release: version, date, and its one-line summary.
7. How to try it: the shortest command sequence from `README.md`.
8. Next: two documents that fit what the person seems to want.

## Why

1. The problem it removes: starting an application from separate pieces that still have to be wired together.
2. Who feels it, from `docs/product.md` "Users".
3. Why one binary, from "Positioning".
4. The principles that settle a trade-off, from "Product Principles".

## Architecture

1. One sentence on the whole.
2. A Mermaid graph of the parts and who may depend on whom; mark a planned part as planned.
3. The path of one request: `/api`, `/rpc`, and every other path.
4. The two or three decisions that shape it most, each with its record's title in `architecture.md`.

## Part

For a crate, a server area, or a frontend package.

| Slot | Source |
| --- | --- |
| What it does | the crate or module comment, or the area doc |
| State | works, stub, or planned, from the source |
| How it works | the main path through the code, with `file:line` |
| Rules to know | the matching section of `backend.md` or `frontend.md`, at most three |
| Used by | a search for its imports |

## Component

1. What it is for, and the look-alike to use instead when there is one (`components.mdx`).
2. Its import path and parts.
3. One short example, taken from its `<name>.mdx`.
4. Keyboard and accessibility behavior, when its page has that section.
5. Where to see it: its page in Storybook (`just storybook`).

## How-to

1. Prerequisites that matter for this task.
2. The exact commands, in order, in one code block. Use the `just` recipe when there is one.
3. What the person should see when it worked.
4. The trap most likely to stop them, when the docs name one.

Give the commands; do not run them.

## Decision

1. The choice, one sentence.
2. The reason, from the record.
3. The alternatives rejected, one line each with why.
4. What it costs or rules out.
5. Whether the code follows it yet.

If no record exists, say that the reason is not written down; `git log` for the file may show when it changed, not why.

## Status

1. One sentence: what works and what is left.
2. A table of the areas asked about: works, stub, or planned, with the evidence path.
3. Live plans, open issues, and roadmap items from `.agents/docs/index.md`.
4. What waits for the owner, if the ledger says so.

## Release

1. Version, date, and summary.
2. What changed for someone using the template, grouped as in the changelog.
3. Breaking changes, if any.

## Ledger entry

1. Its title, status, and date.
2. The problem or goal, in plain words.
3. The outcome, or what it still waits for.
4. The path; say when it is archived.

## Term

The meaning from `glossary.md`, one example from this project, and the file that defines it.

## Document map

A short table of the documents that fit the question: path and what it holds. Human docs first.
