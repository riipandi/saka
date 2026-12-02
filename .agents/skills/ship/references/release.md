# Release

The rusttp release. rusttp is a `cargo-generate` template, so a release is a changelog section, a tag, and a GitHub Release; there are no binaries to build or publish. `Cargo.toml` and `packages/*/package.json` keep `version = "0.0.0"` on purpose: a generated project starts its own versioning there, so a release never edits them.

## Version

The version lives in `CHANGELOG.md` and the tags (`git tag`, `vX.Y.Z`). The bump comes from `## [Unreleased]`:

| `[Unreleased]` holds | Bump | Example |
| --- | --- | --- |
| Any `### Added`, `### Changed`, `### Removed`, or `### Deprecated` entry | minor | 0.2.0 → 0.3.0 |
| Only `### Fixed` or `### Security` | patch | 0.3.0 → 0.3.1 |
| A breaking change after 1.0 | major | 1.4.2 → 2.0.0 |

Before 1.0 a breaking change is a minor bump, marked `**Breaking (<area>)**:` at the start of its entry. The owner's `patch`, `minor`, or `major` wins. The tag is `vX.Y.Z`.

## No release when

- No commit since the last tag touches a path a generated project receives (anything outside `.agents/`, `.claude/`, `.github/`, `AGENTS.md`, `CLAUDE.md`, and the scoped `AGENTS.md` files).
- The tag `vX.Y.Z` already exists (`git ls-remote --tags origin vX.Y.Z`): the work is already released; report it.
- The owner said `no-release`.

Say which reason applied.

## Steps

1. **Branch.** From the updated default branch: `git switch -c release/vX.Y.Z`.
2. **Changelog.** Under `## [Unreleased]`, insert `## [X.Y.Z] - YYYY-MM-DD` (today, from `date +%F`) with a one-sentence lead that names the release's main changes, and move the entries under it; leave `## [Unreleased]` empty above. At the bottom: `[Unreleased]: https://github.com/riipandi/rusttp/compare/vX.Y.Z...HEAD` and a new `[X.Y.Z]: https://github.com/riipandi/rusttp/compare/v<previous>...vX.Y.Z` line. The section becomes the release notes, so it must read on its own.
3. **Doc comments.** `git grep -n "Since vX.Y.Z"` lists what this release first ships; a feature item without the line gets it now, and a line naming a version that this release skipped is corrected.
4. **Gate and commit.** `just format-check`, then commit `CHANGELOG.md` (and any `Since` fixes) as `chore(release): X.Y.Z` with the trailer.
5. **PR and merge.** Push, open `chore(release): X.Y.Z` with a one-line body naming the PRs it releases, wait for CI, merge with `--merge --delete-branch` (SKILL.md steps 5 to 8).
6. **Tag.** `git switch <default> && git pull --ff-only`, confirm `CHANGELOG.md` has `## [X.Y.Z]`, then `git tag vX.Y.Z && git push origin vX.Y.Z`. Never delete or move a pushed tag without asking the owner.
7. **GitHub Release.** Write the `## [X.Y.Z]` section's body (without its heading) to a file under `/tmp`, then `gh release create vX.Y.Z --title "Rusttp vX.Y.Z" --notes-file <file> --verify-tag`. The title follows the earlier releases (`gh release list`).
8. **Check.** `gh release view vX.Y.Z` shows the tag, the title, and the notes, and is marked Latest; `cargo generate riipandi/rusttp -b main` would now produce the released tree.
