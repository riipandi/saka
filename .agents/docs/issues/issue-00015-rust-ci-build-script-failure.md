---
status: considering
created: 2026-12-03T22:21:35+07:00
updated: 2026-12-03T22:21:35+07:00
summary: "One CI - Rust run on main failed in clippy with a silent build script exit for fs-err under a warm kache store; the rerun compiled fine. 1 item: 1 considering."
count: 1
---

# Rust CI: a build script exited 1 once under a warm kache store

## fs-err's build script exited 1 with no output

- status: considering (trigger: a second CI - Rust run that fails in a build script)
  area: ci
  summary: the first attempt of `CI - Rust` run 47135971962 on `main` (merge of PR #40, 2026-12-03) failed at `cargo clippy` with `failed to run custom build command for fs-err v3.3.2` (`target/debug/build/fs-err/…/build_script_build`, exit status 1, no stderr). It was the first run with `.github/actions/setup-sdk-rust` (kache v2.4.0 store restored from the GitHub cache with a 90 % hit rate, `Swatinem/rust-cache` empty). The rerun of the same commit compiled every crate and failed only on an unrelated order-dependent test (fixed in PR #43); the PR run before it passed. Suspect: a kache-restored build script or its output dir, not the source.
  plan: none yet
  trigger: it fails again; then rerun with `KACHE_DISABLED=1` on that job to confirm kache, and report upstream to kunobi-ninja/kache with the run log.
