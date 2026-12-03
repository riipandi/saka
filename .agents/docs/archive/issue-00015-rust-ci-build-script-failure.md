---
status: resolved
created: 2026-12-03T22:21:35+07:00
updated: 2026-12-03T22:38:18+07:00
summary: "CI - Rust failed in a build script (fs-err, exit 1, no output) whenever kache saved its store; letting build scripts bypass kache fixed it. 1 item: 1 resolved."
count: 1
---

# Rust CI: a build script exited 1 once under a warm kache store

## fs-err's build script exited 1 with no output

- status: resolved (2026-12-03)
  area: ci
  summary: the first attempt of `CI - Rust` run 47135971962 on `main` (merge of PR #40, 2026-12-03) failed at `cargo clippy` with `failed to run custom build command for fs-err v3.3.2` (`target/debug/build/fs-err/…/build_script_build`, exit status 1, no stderr). It was the first run with `.github/actions/setup-sdk-rust` (kache v2.4.0 store restored from the GitHub cache with a 90 % hit rate, `Swatinem/rust-cache` empty). The rerun of the same commit compiled every crate and failed only on an unrelated order-dependent test (fixed in PR #43); the PR run before it passed. Suspect: a kache-restored build script or its output dir, not the source.
  resolution: it failed again on the next `main` run (47137697717), and a probe pull request (#44) that forced kache's saving on failed the same way. The owner kept kache. Turning off only kache's build-script run cache (`KACHE_BUILD_SCRIPT_CACHE=0`) still failed on a read-only run, so `.github/actions/setup-sdk-rust` now makes build scripts bypass kache (`bypass_crates = ["build_script_build"]`); a read-only run and a probe with saving on both passed (PR #46). The cause inside kache is not known.
  trigger: None — closed. Report upstream to kunobi-ninja/kache before letting build scripts through kache again.
