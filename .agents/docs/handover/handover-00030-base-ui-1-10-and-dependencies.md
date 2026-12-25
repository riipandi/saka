---
status: done
created: 2026-12-25T08:14:19+07:00
plan: plan-00026-base-ui-1-10-and-dependencies
---

# Handover: Base UI 1.10 adopted and every dependency updated, plan 00026 closed

## What this session did

The owner asked on 2026-12-25 to replace `InputPassword` with Base UI's Password Field, to adopt the rest of Base UI 1.10.0, and to update every JavaScript and Rust dependency; the Rust toolchain was added mid-run. Work ran on `feat/base-ui-1-10`, one commit per phase, nothing pushed. `uilibs` now has `base/password-field` and `base/listbox`, `Select` filters through `SelectFilterProvider` and `SelectInput`, and popups obey `data-instant`.

Ledger moves: `plan-00026` and `handover-00029` archived, `architecture.md` has the record (D1 to D9), `frontend.md` has the preview rule, the filter slots, and `data-instant`.

## Commits (this slice)

- `ed9809dd` Rust dependencies, `0ccfc1f2` toolchain 1.101, `e8bf988f` JavaScript dependencies.
- `1574fa61` PasswordField, `dd960fac` filterable Select, `35f6f96a` Listbox, `6bc71ff3` instant popups.

## What stayed open / the trap

- Closed later on 2026-12-25: the image build failed on `main`, because `.dockerignore` keeps `rust-toolchain.toml` out and Rust 1.100 rejects `rust-version = "1.101"`. The `builder` stage now installs `RUST_VERSION` (1.101.0) with rustup, so it does not wait for a Docker Hub tag.
- Open: `Listbox` has no consumer.
- Trap: a story that moves the real pointer (`vitest/browser`) can time out at 30 s when two browser projects share the machine. Calendar `Motion` and the data grid `Sticky header` each failed once that way in dark, and the dark project alone passed 822 of 822.
- Trap: the first run after a new Base UI entry point is imported fails with "Failed to import test file" while Vite optimizes it; the second run passes.
- Trap: format with `pnpm format` only. `vp fmt` ignores the repository's oxfmt setup and rewrites Markdown lists.

## Final gate numbers

`just verify` green (38 Rust tests); `just typecheck`, `pnpm lint`, `just check-ui-docs` clean (79 pages, 114 story files); docs render 86 of 86; `just test-web` 75 passed; stories 822 light, 822 dark, 1153 unit; the 44 new and changed stories pass in Firefox and WebKit; `just e2e-test` 614 passed, 394 skipped by design, against the release binary; `just size` entry 468.4 KB (limit 480), 147.7 KB gzip (152), CSS 67.8 KB (74.4), fonts 415.9 KB (457). `security-review` of the PasswordField commit found nothing.
