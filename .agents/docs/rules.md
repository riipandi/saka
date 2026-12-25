# Rules

updated: 2026-12-02T21:00:00+07:00

The cross-area rules behind `AGENTS.md`. Area rules: `backend.md` (Rust: `apps/`, `crates/`, `modules/`, `api/`) and `frontend.md` (`packages/`). Reasoning: `architecture.md`. Read the section a change touches before touching it.

## Where a fact lives

| A change that lands… | updates |
| --- | --- |
| A contract or trap of one area | `backend.md` or `frontend.md` |
| A contract or trap across areas | this file |
| A decision and its rejected alternatives | `architecture.md` |
| A path, tool, or command | `shape.md` |
| A `uilibs` component added, removed, renamed | `packages/uilibs/.storybook/stories/components.mdx` (the catalog) and its own `<name>.mdx` |
| A shipped endpoint | `api/specs/<area>/*.hurl` (and `api/connect/*.proto` for RPC) and `docs/` |
| A user-visible behavior | `docs/` |
| A new or moved agent document | `index.md` |
| A token value, a recipe, or a design rule | `packages/uilibs/.storybook/stories/design-system.mdx` and `docs/design.md` |
| A component's look | `docs/design.md` ("Components") and the component's `<name>.mdx` |
| A user-visible change | the `[Unreleased]` section of `CHANGELOG.md` (Keep a Changelog), and `README.md` when the front page changes |
| Product purpose, users, principles | `docs/product.md` |
| Setup or contribution steps | `CONTRIBUTING.md` |

## Dependencies

- A new dependency needs the owner's approval. Rust: declared once in `[workspace.dependencies]` (`backend.md`, "Rust code"). JavaScript: a version used by more than one package is a `catalog:` entry in `pnpm-workspace.yaml`.
- No backward compatibility (early-stage project): a replaced name, shape, or stored value is removed, not aliased or migrated.
- Supply chain: `pnpm-workspace.yaml` leaves `minimumReleaseAge` unset, so pnpm's own default (one day) applies at install, and `pnpm install --frozen-lockfile` also fails on a lockfile entry younger than that; a lockfile written from a release published within the day cannot be installed until it ages. `.github/dependabot.yml` opens one weekly pull request per ecosystem (npm, cargo, GitHub Actions) for minor and patch updates and a pull request for each major, after a three day cooldown. `pnpm audit --prod` is the manual check before a release.

## Comments and names

- A comment carries what the code cannot: a why, a contract, a trap. It never restates the next line.
- A comment in code or config (Rust, TypeScript, `Cargo.toml`, workflows, `justfile`, scripts) never cites a plan, a roadmap entry, a decision ID, or a doc file (`plan-00016 D2`, `architecture.md`); it states the reason itself. The trail lives in the ledger and the commit message. Only files under `.agents/docs/` carry plan numbers.
- Names say what a thing does, never which plan made it: branches, tests, functions, files, scripts, CI workflows, jobs, and steps, release and PR titles. `ci (uilibs light)`, never `plan-00015 build`.
- The doc comment (`///` in Rust, `/** */` in TypeScript) of each item a feature adds (a module, a public type or function, a component, a hook, a config key, a CLI command, an endpoint handler) ends with `Since v<x.y.z>.`: the release that will first ship it, the next version after the last `CHANGELOG.md` release by the `ship` skill's bump rule. A change to an existing item and a fix add none.

## Licenses

- saka is `MIT OR Apache-2.0` (`LICENSE-MIT`, `LICENSE-APACHE`, `Cargo.toml` `license`).
- Allo (`allo-font`), Reddit Mono (`@fontsource-variable/reddit-mono`), and Noto Sans Arabic (`@fontsource-variable/noto-sans-arabic`) are SIL Open Font License 1.1; Keyline Icons are MIT. They and Reshaped (the token structure) are credited in `design-system.mdx` ("Attribution") and `docs/design.md`.

## Sample data

Every made-up value (test fixtures, seed rows, email `previewProps`, stories, mock responses, placeholder copy and labels) names people, places, and things from Dan Brown's novels (Robert Langdon, Sophie Neveu, Leigh Teabing, Katherine Solomon, Vittoria Vetra, the Louvre, CERN) or Harry Potter (Hermione Granger, Harry Potter, Albus Dumbledore, Minerva McGonagall, Hogwarts, Gringotts, Diagon Alley). Never `John Doe`, `Jane`, `Alice`/`Bob`, `foo`/`bar`, `test@`, `dummy`, or lorem ipsum. New copy follows this in every language.

- Addresses and hosts keep reserved names: `<first>.<last>@example.com`, `smtp.example.com`, `*.test`; never a real domain (`hogwarts.edu`).
- IPs come from the documentation ranges (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `2001:db8::/32`).
- Codes and tokens may borrow spells (`EXPECTO-PATRONUM`, `SANGREAL`), never something resembling a real secret.
- In `packages/webapp`, sample values live in `app/fixtures/*.ts`, one file per kind (`profile`, `loans`, `notifications`). Components, routes, and stores import the fixture and never write a sample value inline. A fixture's type is the `<Name>Response` of its schema (`UserResponse`, `LoanResponse`, `SummaryItemResponse`, `NotificationResponse`), so a real source replaces the fixture import and the types stay. Navigation items are structure and stay beside their layout.

## Secrets and development credentials

- Never print a secret; never rewrite a `.env` file without consent.
- The credentials in `container/` and `.env.example` (`PB_SUPERUSER_PASSWORD`, `PB_ENCRYPTION_KEY`, `ENCRYPTION_KEY`, the Postgres and MinIO passwords) are development-only defaults, deliberately committed by the owner. They are configuration, not sample data, and keep neutral names. An audit does not report them, nothing moves them into a secret store, and nothing outside local dev reuses them.

## Build and dev loop

- The release binary embeds `apps/server/frontend` and `apps/server/storybook` at compile time: `just build` runs the email, Storybook (`storybook:build` writes straight into `apps/server/storybook`), and SPA builds before `cargo build --release`; `vite build` never builds Rust. `/storybook` is served unless `APP_MODE=production` (the default; `backend.md`, "Traps"). `STORYBOOK=false just build` (or `docker build --build-arg STORYBOOK=false`) skips the Storybook build and leaves it out of the binary; default `true`.
- After `pnpm --filter webapp build`, rebuild the server (`cargo build -p saka-server`) before pointing E2E at it with `E2E_BASE_URL`: an older binary names asset hashes no longer on disk, and every spec times out.
- `just dev` opens the server's port (`:3000`), not Vite's: `plugins/rust-server` starts the debug server with `VITE_DEV_SERVER`, and vixum proxies everything but navigations and the HMR socket (which connects to `127.0.0.1:5173` directly) to Vite. A Rust change (`.rs`, `.toml`, `.sql`, the `stub/` shell) rebuilds, starts the new server beside the old one (debug builds bind with `SO_REUSEPORT`, `transport/server.rs`), and retires the old one with SIGINT once the new one logs `listening` (the plugin forces that target to `info`). A failed build or start leaves the old server running. Without `SO_REUSEPORT` (Windows) the plugin stops the old one first, accepting a short gap.
- `deploy/Dockerfile` stages: `base` (the stable Rust image, Node.js and pnpm through Vite+ at the `ARG` versions, tini), `builder` (rustup installs `RUST_VERSION`, which must match `rust-toolchain.toml`, a file `.dockerignore` keeps out of the build; then frozen install, email, Storybook, and SPA builds, stripped release build), `pruner` (`/srv` and `/srv/storage`), and the runner `gcr.io/distroless/cc-debian13:nonroot` with tini as PID 1 (no shell, uid `nonroot`). `.dockerignore` keeps host `node_modules`, `apps/server/frontend`, and `apps/server/storybook` out. No `HEALTHCHECK` until `saka-server health` lands; `just docker-shell` builds the `debug-nonroot` variant with busybox at `/busybox/sh`.
