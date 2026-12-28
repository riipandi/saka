# Architecture

updated: 2026-12-28T18:59:00+07:00

The architecture and the reasoning behind it. The layout lives in `shape.md`; the binding rules derived from these decisions live in `rules.md`, `backend.md`, and `frontend.md`; this file keeps the why, so a settled decision is not re-litigated.

## Module anatomy

```text
modules/<name>/
  src/lib.rs      # pub use module::<Name>Module; pub mod api;
  src/api.rs      # public contract: traits, DTOs, typed IDs, events
  src/domain/     # pure logic, no IO
  src/store.rs    # sqlx queries against the module's own Postgres schema
  src/http.rs     # thin axum handlers
  src/module.rs   # impl kernel::Module
```

Kernel contract:

```rust
pub trait Module: Send + Sync + 'static {
    fn name(&self) -> &'static str;
    fn routes(&self) -> Router { Router::new() }
    fn readiness(&self) -> Option<Arc<dyn HealthCheck>> { None }
    fn spawn(&self, _rt: &Runtime) {}
}
```

Lifecycle: build every module (fallible) → run migration sets → `spawn` background work on a shared `TaskTracker` + `CancellationToken` → serve → on signal stop accepting, cancel, and wait for tasks within a timeout. `spawn` is synchronous because an `async fn` in a trait is not object-safe.

## Decision records

### Modules are crates, plugged in and out with Cargo features

Context: the owner wants to add or remove modules easily, by flag or annotation (2026-11-19).

Decision: one crate per module under `modules/`; the app crate declares each module as an optional dependency behind a feature and registers it in one file with `#[cfg(feature = "...")]`. A module that depends on another expresses it in the feature list (`billing = ["dep:mod-billing", "identity"]`).

Consequences:

- (positive) Cargo enforces boundaries and rejects dependency cycles at compile time; an unplugged module drops its routes, code, and dependencies from the binary; crates compile in parallel and cache independently.
- (negative) one registration line per module; every feature combination must compile, so CI needs `cargo hack --each-feature`; `cfg` sprawl is a risk, contained by allowing it only at declaration level.

Alternatives considered:

- `mod` per module inside the app crate — rejected: `pub(crate)` spans the whole app so boundaries are discipline only, cycles go undetected, one module change recompiles everything.
- Self-registration with `linkme` / `inventory` — rejected: an unreferenced crate is not linked, so each module still needs a `use mod_x as _;` line; ordering is undefined; adds linker-level magic for no saved line.
- Runtime toggle only (`MODULES=...`) — rejected as the primary mechanism: code and dependencies stay in the binary and dependency errors surface at startup instead of compile time. Still allowed later as an addition.
- Dynamic plugins (dylib/WASM) — rejected: Rust has no stable ABI.

### No shared AppState and no DI container

Context: a shared state struct couples every module to every other, and a runtime DI container turns wiring mistakes into startup errors.

Decision: each module owns its state and returns a fully bound `Router`; module-to-module dependencies are passed explicitly in `apps/<app>` (`billing::new(&ctx, identity.api())`).

Consequences:

- (positive) wiring is compile-checked and works with `#[cfg]`; a module can be read and tested alone.
- (negative) the composition root grows a line per dependency edge.

Alternatives considered:

- One global `AppState` — rejected: every module sees every dependency, which recreates the coupling the crate split removes.
- Runtime DI container or type map — rejected: missing registrations become runtime errors; the compiler already does this job.

### One Postgres schema per module, no cross-module joins or foreign keys

Context: modules must be removable and, eventually, extractable without untangling the database.

Decision: each module's tables live in its own Postgres schema; other modules are referenced by typed ID only; no transaction spans two modules; cross-module side effects travel as domain events through a transactional outbox (built when the first real cross-module side effect appears).

Consequences:

- (positive) ownership is visible in SQL; unplugging or extracting a module does not break another module's queries.
- (negative) no referential integrity across modules; consistency across modules is eventual and handlers must be idempotent.

Alternatives considered:

- In-memory event bus — rejected: events are lost when the process dies.
- Shared tables with foreign keys — rejected: couples modules at the storage layer, which Cargo cannot police.

### The schema belongs to the application; framework crates register migration sets

Context: the owner wants migrations owned per application, with `crates/` as pure reusable libraries; framework crates such as audit, queue, and scheduler still need tables (2026-11-19).

Decision: domain modules ship no DDL; their tables live in `apps/<app>/migrations/`, file names prefixed with the module. A framework crate that needs tables embeds its own migrations and exposes a `MigrationSet`; the app registers the sets it uses, framework sets first. Each set gets its own Postgres schema and version table (`<set>._migrations`).

Consequences:

- (positive) one place decides what a deployment's schema is; framework DDL travels with the code that queries it, so a crate upgrade brings its migrations automatically; sets never share a history.
- (negative) an unplugged domain module still leaves its tables (harmless, unused); module tests run against the app's migrations path; a set can never be renamed.

Alternatives considered:

- Migrations per domain module — rejected by the owner: the schema is an application decision.
- Copying ("publishing") framework SQL into the app — rejected: the app could edit DDL the framework's queries depend on, and a forgotten republish leaves code and schema out of step.

### sqlx's built-in migrator

Context: candidates compared on 2026-11-19 from source and README: sqlx-core 0.9.1, refinery 0.10.0, geni 1.3.3.

Decision: use `sqlx::migrate!` with `Migrator::create_schema` and `Migrator::dangerous_set_table_name` (both present in sqlx-core 0.9.1 `src/migrate/migrator.rs`) to give each set its own schema and version table.

Consequences:

- (positive) no extra dependency or second Postgres driver; migrations are embedded in the binary; checksums, advisory locking, `.down.sql` reversal, and `#[sqlx::test]` integration come with it.
- (negative) the table-name setter is labelled `dangerous_` (safe only because set names never change); `Migrator` fields are semver-exempt, so only its methods are used; migrations are SQL only.

Alternatives considered:

- refinery — rejected: needs `postgres`/`tokio-postgres` beside sqlx (its sqlx support was removed, issue #311), so two drivers and two TLS paths; no down migrations; timestamp versions need `int8-versions` from day one.
- geni — rejected: CLI-first; the library API reads migrations from a folder at runtime (no embedding); pulls its own sqlx 0.8 plus libsql and turso unconditionally.

Unverified: the behaviour of `create_schema` + `dangerous_set_table_name` against a live Postgres, and sqlx's advisory-lock scope across sets. Both are the first tests to write in the database crate.

### Connect as the primary protocol, REST beside it, the SPA embedded

Context: the SPA needs typed calls with one contract shared by server and client, while OAuth/OIDC providers, webhooks, and other external callers expect plain REST. In development the SPA runs on Vite's dev server; in production the server must ship as one binary.

Decision (2026-11-19, owner): one axum router in `apps/server/src/transport/` serves Connect RPC (`connectrpc`) on `/rpc/<package.Service>/<Method>`, REST on `/api` (versioned under `/api/v1`), and the SPA on every other path. The server owns the SPA document for SEO (2026-11-19, owner): `vixum` renders the whole document: the app's shell (`apps/server/stub/head.html`, `body.html`), each page's head and status, and the entry's tags, which come from Vite's build manifest (the build's input is `app/main.tsx`; there is no `index.html`); `memory-serve` embeds `apps/server/frontend` (the gitignored `vite build` output) and serves the assets. A route table taken from TanStack Router's generated tree makes an unknown path answer 404 while the SPA still renders its not-found page. The browser opens the server's port in development as in production: a Vite plugin (`packages/plugins/src/rust-server.ts`) builds and runs the debug server, which runs each document through Vite's `transformIndexHtml` (the `vixum` plugin's `/__vixum/transform`, so the HMR client, the React preamble, and other plugins' tags stay Vite's) and proxies modules and assets to Vite, while the HMR socket connects to Vite directly; on a Rust change the plugin rebuilds first and starts the new server beside the old one (`SO_REUSEPORT`, debug builds only) before retiring it. Errors under `/api` and `/rpc` are JSON (`application/problem+json` for REST, the Connect error body for RPC); every other path answers the document (status from the page resolver) or a static HTML page.

Consequences:

- (positive) one origin in development and production, so session cookies stay first-party and no CORS is needed; one binary to deploy; Connect speaks JSON as well as protobuf, so a browser or `curl` can call it.
- (negative) a release build embeds whatever `apps/server/frontend` holds at compile time: build the SPA first, or the binary ships the stub page `build.rs` writes; the same holds for `apps/server/storybook`, which every release binary now carries (about 19 MB raw, compressed in the binary) although `APP_MODE=production` never serves it (2026-11-26, owner: always embed, guard at runtime; a Cargo feature that drops it from production images was offered and declined; the owner then added a build-time switch instead: `STORYBOOK=false` skips the Storybook build and the embed, default `true`); connectrpc is pre-1.0, so a minor bump may change its API.
- (2026-12-28, owner) `vixum` and its Vite plugin moved to one repository of their own, `riipandi/vixum` (MIT, TanStack Router only), so other projects can use them; Saka uses the registry releases, `vixum` on crates.io and `vite-plugin-vixum` on npm. The cost: a change that spans the document and the server takes two repositories.

Alternatives considered:

- `axum-connect` — rejected: thinner protocol coverage and less active than `connectrpc`, which passes the Connect conformance suite.
- Connect at the root (`/<package.Service>/<Method>`) — rejected: it shares the namespace with SPA routes and needs a proxy entry per package.
- Porting vite-rs — rejected: it serves `index.html` as built (one head for every page; templating is out of its scope, its README says), and it runs Vite as a child of the Rust process, so every Rust restart restarts Vite. Its dev proxy is the one part kept, in vixum.
- Keeping Vite's `index.html` and writing the page head into it — replaced (2026-11-19, owner): the document's static parts belonged to the frontend package while the server owned the rest; the shell now lives with the server, and dev keeps Vite's tags through `transformIndexHtml` instead of hand-written HMR and preamble tags.
- Vite in front with a proxy to the server — rejected: two ports between dev and production, and the head stays static.
- `rust-embed` — rejected: cache headers, precompression, and the SPA fallback would be hand-written; `tower-http` `ServeDir` — rejected: the binary would need `dist/` beside it at runtime.
- watchexec restarting `cargo run` (with `systemfd`/`listenfd` holding the socket) — rejected: the server is down for the whole compile and stays down when the build fails; the plugin keeps the old server answering in both cases, with one process to run.
- vite-rs (Vite managed from Rust) — rejected after research: the Vite-first proxy gives the same single origin with less machinery.

### The UI library composes through one control scale, shared recipes, and a failing a11y gate

Context: `audit-00001-uilibs` found controls that did not compose (a `large` Button above a 36 px Input), wrappers that rejected `ref`, controls that were not Field controls, token-level contrast failures, and 81 stories with real axe violations that a `todo` gate never failed.

Decision (2026-11-20, `plan-00001-uilibs-improvement`):

- One `ControlSize` scale, `small` 32 / `medium` 36 / `large` 40, default `medium`, on Button, every text control, Toggle, ToggleGroup, Tabs, and Menubar; `xsmall` 28 exists only on Button, Toggle, and Tabs (`DenseControlSize`). Slider takes `size` (`small | medium | large`, default `medium`) but not the control-height scale, because it has no box of that height: `size` sets the track thickness and the thumb together (2 and 10 px, 4 and 12 px, 6 and 16 px; the 10 px thumb is `unit.x1_5 + unit.x1`, since `unit` has no 10 px step), and the `::after` pointer target is `max(24px, thumb)` at every size, placed by insets so it stays centered (plan-00024 D1 to D3; rejected: `xsmall`, a numeric size, a new `unit.x2_5` token, a 12 px small thumb). The recipes are StyleX in `styles/control.stylex.ts`: `controlSizes`, `controlBase` (text entry, with `within` for wrappers that hold the real input), and `controlPress` (press targets). Components compose them before their own style, as `popupFx` is composed.
- Two focus languages by kind: text entry takes the primary border and a 2px inset outline, press targets a 2px outside ring (an inset ring clips a short label, an outside ring collides with a field's neighbours). Disabled is one recipe, the disabled color tokens and the not-allowed cursor (plan-00011 Q15 replaced `opacity: 0.5`, which stacked).
- `borderControl`, a token at 3:1 or more on the page, on `backgroundNeutral` (including its hover surface), and on elevation surfaces in both themes (light L 0.58, dark L 0.64 since plan 00005), is the edge of text controls, Checkbox, Radio, and the off Switch; dividers and cards keep `borderNeutralFaded`. Contrast is measured with browser-style sRGB blending.
- Wrappers are typed `React.ComponentProps<…>` (React 19 `ref` as a prop); no `forwardRef`. Built-in strings are per-component `labels` props with English defaults; no locale context.
- Alert, Badge, and Toast take `color` (`neutral | primary | positive | warning | critical`); `destructive` variants became `color='critical'`. Alert has no role unless `announce` opts into `role='status'` (plan-00011 Q29).
- Color and fill are separate props (plan-00008 D7, 2026-11-22): `tone` was renamed `color` (Reshaped's word for the role) and `variant` became the fill only, `solid | faded | outline | ghost` on Button and Badge (`primary` is `solid` with `color='primary'`, `secondary` is `faded` with `color='neutral'`). Defaults keep today's look: a bare Button or Badge is the solid primary one. Button became a full fill × color matrix (`primary | neutral | critical`, then `positive | warning` too, D10), which added looks (solid neutral, faded primary, faded critical, outline primary, ghost primary, and the two new colors) built from existing color tokens. The first draft folded `tone` into one `variant` axis and was rejected because it dropped critical `outline` and `ghost` and the colored faded and outlined Badge. Reshaped's neutral default and its size names (`small | medium | large | xlarge`) were not adopted.
- The Reshaped props the library adopted (plan-00008 D10 to D15, 2026-11-22), each default reproducing the look it had before: Button `rounded`, `fullWidth`, `icon`, `endIcon`, `raised`; Badge `size`, `rounded` (default `true`, the reverse of Reshaped's, since a Badge was already a pill), `icon`, `onDismiss` with `labels.dismiss`; text-entry `variant` `outline | faded | ghost | headless` (default `outline`, so the 3:1 `borderControl` edge rule applies to `outline` only); Checkbox, Radio, Switch `size`; Tabs `pills | bordered | borderless` (the old `default` and `line`) and Toggle `ghost | outline | solid` with `selectedColor`; Avatar `color`, `variant`, `squared`; Progress, Meter, Spinner `color` and `size`; Tooltip `color` `neutral | inverted`; Separator `color` and `inset`; Breadcrumb `color`; Card `selected` and `raised`; Popover `elevation`; Item `variant` `ghost | outline | faded`; Icon `color` `neutral-faded`. Not adopted: Reshaped's neutral default and size names, `pills-raised`, `selectedVariant`, Tooltip `dark`, `media` and `inherit` Button colors. Kept because they name a shape or a content kind, not a fill or role: `ItemMedia` and `EmptyMedia` `variant`, the Resizable handle `variant`, `FieldLegend` `variant`, Kanban's overlay `variant`, Card and AlertDialog `size`, the data grid's `tableLayout` flags.
- Stories are grouped by prop axis and the canvas is fluid (plan-00008 D1, D2, D5, D6, D9): one story per axis drawn with `Axis`, one `States` story per component, `Sizes` replacing the per-component `ControlSizes` (the cross-component contract story stays), and no per-file `minWidth`, so a 390 px layout is visible. Rejected: one story per value, one matrix story crossing every prop, per-file decorators.
- Links take `render` (`<a href>` or a router `<Link to>`), so the library does not depend on the router: `Link` (`extra/link`) is the text link and `Button render={<a />}` is the link that looks like a button, both through `useRender` so the rendered anchor keeps its `link` role (plan-00011 D3 and Q38; `LinkButton` is removed and its role override with it). A loading Button is disabled but focusable and reports `aria-busy`.
- Glyphs are `@keyline-icons/react` components used directly (`size`, `strokeWidth`); the `Icon` wrapper stays in `extra`, so `base` parts do not import it. `ContextMenu` items are the DropdownMenu's: Base UI 1.9 exports the same Menu parts under both names.
- The a11y gate fails by default (`.storybook/preview.tsx`); `STORYBOOK_A11Y_GATE=todo|off` relaxes it locally. The one allowlist entry is Base UI's focus guard (`[data-base-ui-focus-guard]`).

Consequences:

- (positive) one place changes every control's height, focus, invalid, and disabled behavior; a mixed row is correct by construction and the composition story asserts equal heights; every story passes axe in light and dark; no dependency was added.
- (negative) the defaults grew where the scale moved them (Toggle `medium` 32 to 36, Menubar 32 to 36, OTP slot 32 to 36, the `large` text controls take 16 px type); there is no backward compatibility, so a renamed prop was renamed in the webapp too; Base UI behavior the library works around (OTP's first-slot label, the Toast close button's `aria-hidden`, no accordion arrow keys) is pinned by stories, not by types.

Alternatives considered:

- Drop Button `xsmall` and `large` instead of scaling the controls — rejected: breaks toolbars and the webapp's `large` buttons.
- `xsmall` on every control — rejected: a 28 px text field is a cramped target.
- A `--control-height` variable or a `<Control>` wrapper component — rejected: the first hides the size from the type system, the second cannot wrap Base UI parts that each render their own element.
- Raising `borderNeutral` globally — rejected: heavier cards, tables, and separators everywhere.
- `forwardRef` wrappers — rejected: deprecated in React 19 and a second code path.
- A locale context — rejected: one English consumer, and it breaks the one-folder-per-component anatomy.
- Positive and warning Button variants — rejected: nothing in the repo needs them.
- Committing the axe sweep script — rejected: it needs `axe-core` as a declared dependency.

### Webapp forms are Formisch and Valibot

Context: the webapp's forms ran on TanStack Form with zod through a `createFormHook` layer (`useAppForm`, a context module, `messageOf`, a `submitWith` wrapper, and a `querySelector` focus hack). None of it made Base UI's `Field` fit better, since neither library has a Base UI adapter, and the owner wanted a form library with a tighter fit.

Decision (2026-11-20, owner, `plan-00002-webapp-forms-formisch`):

- Formisch with Valibot replaces both. The schema is the single source of the form's types, rules, and shape; `field.errors` arrives as strings and `handleSubmit` validates and focuses.
- The forms keep the `uilibs` `Form` and `Field`; field components take the Formisch field store and are rendered by Formisch's `Field` (`frontend.md`, "Webapp forms").
- zod and TanStack Form are removed outright, with no compatibility layer. zod remains in the lockfile only as a build-time dependency of `@tanstack/router-generator`; it does not reach the shipped SPA.

Consequences:

- (positive) the glue modules and the issue-to-string mapping are gone; cross-field rules need no wiring; Formisch reads signals per property, so a field re-renders alone.
- (negative) the form layer depends on Valibot alone (no Standard Schema choice) and on a library that reached v1 on 2026-08-20 with one core maintainer; composite controls (Checkbox, OTP) are wired by hand; Formisch has no `canSubmit` flag, no debounce option, and no `createFormHook` equivalent (the field components fill that role).

Alternatives considered:

- TanStack Form with Valibot — rejected: keeps every piece of glue and gains nothing toward Base UI.
- Base UI `Form` alone with `safeParse` in `onFormSubmit` — rejected: submitted values are untyped and every rule runs by hand.
- Formisch's own `Form` component — rejected: a plain `<form>` with no StyleX `style` and no Base UI Form context.

### Webapp i18n is Paraglide, in localStorage, with no locale in the URL

Context: every string in `packages/webapp` was English and written in the component. The app is a client-rendered SPA behind a Rust server, the account menus already persist preferences in `localStorage`, and the owner wanted two languages (English, Indonesian) without a locale in the paths.

Decision (2026-11-21, owner):

- Paraglide JS v3 (`@inlang/paraglide-js`, with `@inlang/plugin-message-format`), compiled to typed `m.*` functions in `app/paraglide/`; catalogs are `app/locales/{locale}.json`, one flat file per locale, with semantic area-prefixed keys.
- Strategy `localStorage` then `preferredLanguage` then `baseLocale`; no `url` strategy, so no routes are localized and the server's document stays English.
- A change re-renders through TanStack Store: `libraries/locale.store.ts` holds the locale and `setLocale(locale, { reload: false })` only persists. Amended 2026-11-22 (owner): the first design keyed the `<Outlet>` on the locale (a remount). It now re-renders in place: `libraries/messages.ts` `useMessages()` subscribes to the store and returns one object per locale, `getMessages()` serves `staticData`, and `libraries/format.ts` `useFormat()` does the same for `Intl`.
- Page titles are functions (`staticData.pageTitle: m.page_…`); the `vixum` Vite plugin calls them once, in English, for the server's `<title>`.
- `uilibs` imports no i18n: the webapp feeds its `labels` props (`ThemeSwitcher` gained one, English by default). Account menus carry a "Language" submenu beside Theme; the landing and auth pages have a preferences menu (theme and language) instead of the theme button.

Consequences:

- (positive) typed keys and parameters, unused messages tree-shaken, one catalog edit adds a language, and (since the 2026-11-22 amendment) a language change keeps typed input, an open popover, and focus.
- (negative) every component that shows a message calls `useMessages()`, and a message is passed as a function of it, never read at module load; the server renders no localized HTML or titles (SEO and first paint are English); every locale file must carry every key; an error already in a form is written again by validating it (`useRevalidateOnLocale`).

Alternatives considered:

- Paraglide's default `setLocale()` (full reload) — rejected by the owner for the flash and lost state.
- Routes with a locale prefix or TanStack Router `rewrite` — rejected by the owner: the language is a per-browser setting.
- A `useLocale()` hook in every consumer, with nothing to enforce it — rejected: easy to miss, and a memoized component would keep its old text. Reopened 2026-11-22 (owner), because the remount lost typed input and moved focus to `body`: it now stands as `useMessages()`, which returns a different object for each language (so the React Compiler re-renders the caller) and is enforced by an oxlint `no-restricted-imports` rule that bans `#/paraglide/messages` outside `libraries/messages.ts` and `schemas/`, so a missed consumer is a lint error, not a stale label.
- Keeping the remount and moving focus to `main` with a live-region announcement — rejected 2026-11-22 (owner): typed input is still lost.
- Random human-readable keys (Paraglide's recommendation) — rejected for readable review; semantic keys are stable once used.
- Namespaced catalog files per area — rejected: the editor integration writes the merge into every file.

### Webapp accessibility is held by an axe sweep, not by component stories

Context (2026-11-22): the UI audit found defects every existing gate passed: a six-slot code wider than a 390px column, a table a keyboard could not scroll, controls whose name left out their visible text, a 404 with no `h1`. Storybook's axe gate checks one component in isolation; the E2E suite checks flows. Neither looks at a whole page at a phone width.

Decision (2026-11-22, owner): `packages/e2e/screens/a11y/a11y.spec.ts` visits every route at 390px and 1440px, light and dark, runs axe, and asserts the page is no wider than its window. It injects `axe-core` through `utils/axe.ts` (a catalog entry and an e2e devDependency, already locked as a transitive package); it runs on Chromium only, about 30 seconds for 124 runs.

Consequences:

- (positive) the class of defect is caught where it appears, and a new route joins `allRoutes` to be covered. With the audited OTP column and 404 title put back, the sweep failed on `/two-factor`, `/device`, and the 404 page.
- (negative) a longer E2E run, and axe's rules decide: a control's name must contain its visible text (the sidebar search trigger carries its shortcut in the name); the sweep says nothing about screen-reader speech or forced colors.

Alternatives considered:

- `@axe-core/playwright` — rejected: a second dependency for one script injection and one call.
- A test per defect only — rejected: it would pin the three audited bugs and miss the next one of the same kind.
- Extending the Storybook gate to full pages — rejected: stories render components, and the defects live in the composition of layout and components.

### The webapp's entry load has a budget, and the admin layout mounts one chrome

Context (2026-11-22): plan 00004 left `issue-00003-ui-audit-leftovers`: the entry chunk grew from 303 to 363 KB and the cause was blamed on `useMessages`. Building the commits in between and summing the entry with its static imports showed 422 KB, then 457 KB (`useMessages`, about 35 KB), then 547 KB: the larger step (89 KB, 31 KB gzip) was `TooltipProvider` moved to the root, which pulled Base UI's tooltip into every page. The same audit parked a double-mounted admin chrome, two contrast gaps, and a 2.4k-line data grid.

Decision (2026-11-22, owner, `plan-00005-ui-leftovers-remediation`):

- The entry load is budgeted: `pnpm --filter webapp size` fails over 480 KB raw or 152 KB gzip (the measured 458 KB / 146 KB plus about 5%). `TooltipProvider` moves into the admin and customer layouts.
- The admin layout renders the sidebar or the top bar by `useCompact()`, not both with a CSS hide. This reverses plan 00004 D12 (both stayed mounted for a clean tab order and two cheap subscriptions).
- Chart series take the `foreground*` tokens and `borderControl` changes value (light L 0.58, dark L 0.64). This lifts plan 00004 D1 (tokens frozen) for those two cases; no token was added.
- The data grid splits by responsibility, code moved unchanged: the cell controller into ops, editor, and controller; the table into head, body, and utils, with one-way dependencies and an identical public surface. This reverses plan 00004 D11 (structure kept, F-26 deferred).
- A lazy per-language message catalog was built and measured, then dropped: Paraglide's `locale-modules` output still imports every language from its index, so the split had to live in `libraries/messages.ts` (an async language change, a top-level await in `main.tsx`); one language is 19.2 KB raw and 6.0 KB gzip, the entry went from 458.1 KB / 145.9 KB gzip to 442.8 KB / 146.6 KB, and the build gained chunks.

Consequences:

- (positive) a size regression fails a command instead of waiting for someone to look; the landing and auth pages no longer load Base UI's tooltip; one bell and one account menu are live per viewport; control edges and chart series pass 3:1 on neutral surfaces; no data-grid source file passes about 1250 lines.
- (negative) a route outside the two layouts that shows a tooltip adds its own provider or gets Base UI's 600 ms delay; crossing 767px closes an open popover; control edges look stronger on the page (4.28 and 5.77 against 3.36 and 3.84); `git blame` on the grid goes through the move commits.

Alternatives considered:

- A lazy per-locale catalog — built and rejected on the numbers above; the route-group partition (a key partition by area, shared keys loaded twice, a loader per route) would save more but costs the most, and is reopened only if messages breach the budget.
- Keeping the root provider and lazy-loading Base UI inside it — rejected: the provider is the import.
- A size-limit dependency — rejected: 50 lines of Node read the manifest.
- Keeping both chromes mounted — rejected: two live subscriptions are the reason the item existed; a shared popover host would add a layer for a swap this small.
- New `chart*` tokens, labeling the weak series only, or lifting `backgroundNeutral` — rejected: more surface for the same effect, the status quo, and a change to every neutral surface.
- Splitting `DataGridCellSelection` into hooks — rejected: a behavior refactor with no defect behind it.

### The webapp's unit tests run in a real browser, with one Vitest version

Context (2026-11-22): `packages/webapp` had no unit test runner (`issue-00003` item 5); a store change (the same array when nothing changes) had been checked with a scratch script and deleted. `uilibs` already ran Vitest 5 in Chromium with its versions written inline.

Decision (2026-11-22, owner, `plan-00006-webapp-unit-tests`):

- Vitest 5 in browser mode on Chromium, with `vitest-browser-react`, `@vitest/ui`, and `@vitest/coverage-v8`; every Vitest package is a workspace catalog entry and `uilibs` moves onto it.
- Tests sit beside their source; coverage is v8 with no threshold; `just test-web*` recipes exist and `just verify` is unchanged.
- The webapp has its own `vitest.config.ts` with Paraglide and the React Compiler on, not `vite.config.ts`.

Consequences:

- (positive) the stores, hooks, and schemas run against a real `localStorage`, `matchMedia`, and DOM; a hook test sees the compiled memoization, which is where the language-change trap lives.
- (negative) a run starts Chromium (a second or two); browser mode cannot reset modules, so tests reset singletons by hand; the webapp tests are one more command outside `verify`.

Alternatives considered:

- jsdom or happy-dom with `@testing-library/react` — rejected: an imitation DOM and two more dependencies outside the `uilibs` pattern.
- The `node` environment only — rejected: the locale store and the hooks touch `window`.
- `@vitest/coverage-istanbul` — rejected: it instruments code and fights the React Compiler and StyleX pipeline.
- A coverage threshold now — rejected: the figure would be arbitrary before a baseline exists.
- Vitest versions inline in the packages that use them — rejected: two sources of one version.

### The UI library takes the safe Reshaped props, and each component has a props page

Context (2026-11-23): after `plan-00008` the props followed Reshaped's `color` and `variant` model, but props Reshaped has were still missing. The owner had them curated against Base UI and asked for a props reference beside each component.

Decision (`plan-00009-uilibs-reshaped-props-docs`):

- D1: every prop judged safe is implemented, 29 in all; a prop is safe when it changes only the look (a StyleX style, an attribute Base UI already emits, an `aria-hidden` glyph) and touches none of Base UI's state, focus, keyboard handling, ARIA roles, portal, or positioning. The rest are left out: Button `loadingAriaLabel`, Badge `hidden` and `Badge.Container`, Switch `reversed`, Separator `contentPosition` and `blank`, `startSlot`/`endSlot`/`prefix`/`suffix` on Input and Select, menu item `selected` and `highlighted`, and the responsive `{ s, m, l }` values.
- D2: `padding` and `bleed` take Reshaped's number, counted in `unit` steps (`UnitStep`, `0` to `20`). A map of static styles on the `unit` tokens (Popover `padding`) or, for a value known only at run time or given as a CSS length, one dynamic style fed by `unitLength` (Skeleton, Table cells, Alert `bleed`). No token was added.
- D3: `media` (Button) and `dark` (Tooltip) read the constants `colors.white` and `colors.black` and `color-mix`, so they look the same in both themes. Axe checks them on a black backdrop.
- D4: a visual-only prop emits no new data attribute. `highlighted` holds the hover fill through StyleX and sets no `data-highlighted`, which Base UI menu items own.
- D5: every default renders as before, proven per phase by a computed-style comparison of the touched components before and after (96, 86, 174, and 72 elements; the only difference was a Skeleton animation frame).
- D6: value sets Reshaped does not fix: Toggle `selectedColor` adds `positive` and `warning` (not `media` or `inherit`, a pressed state must stay distinguishable); Toggle `selectedVariant` is `ghost | outline | solid`, unset follows `variant` with `outline` pressing to the `ghost` tint; Dialog `size` is `small | medium` (`large` needs a container token, left to the owner); `blurredOverlay` blurs by `unit.x1`; Button `inherit` has no cut-out `solid` (a tint instead).
- D7 and D8: each component folder has `<name>.mdx`, a docs page (import, anatomy, examples through `Canvas`, API reference with props, data attributes, and caveats; two-column tables, because the owner found wide tables hard to read), attached to the stories with `<Meta of={Stories} />`; a prop change updates it in the same commit. The shape is in `frontend.md` ("UI library"). The name is `<name>.mdx`: Storybook 10 cannot index `<name>.stories.mdx` (addon-docs excludes it, `preset.js:865`), found in Phase 5.
- Along the way the data grid's declared-but-unread props were settled (`issue-00004`): `DataGridContainer` `border` and `DataGridTableHeadRow` `rowId` (as `data-header-row-id`, because the cell logic reads `data-row-id`) were wired and covered by stories, and `sizesInfo`, `sizesLabel`, `sizesDescription`, `more`, and `pinnable` were removed.

Consequences:

- (positive) the look the owner asked for is one prop away, the Base UI behavior is untouched, and a reader finds a component's added props in Storybook without reading its source; the Storybook MCP addon serves the same pages to agents.
- (negative) 65 pages to keep in step with their components, by convention only (no script checks them); a Toggle pressed look is set through variables, which is harder to read than a flat map.

Alternatives considered:

- Implementing Reshaped's full prop set — rejected: it would break Base UI's state and ARIA model.
- Named steps (`small | medium | large`) or free pixel values for `padding` and `bleed` — rejected: the first is further from Reshaped, the second escapes the token scale.
- `<ArgTypes>`/`<Controls>` for the props page — rejected: react-docgen lists every inherited Base UI and DOM prop and buries the ones this library adds.
- A usage section on each page — rejected: it repeats the stories.
- `<name>.docs.mdx` — rejected: it needs the same glob change and gains nothing over `<name>.mdx`.
- A new token for a media or dark surface — rejected: the constants already carry it.

### The Command input draws no focus ring

Context (2026-11-25): `audit-00002` F-11 found that the Command input shows no ring, only a comment in `command.stylex.ts` said why, and the audit asked for the decision to be recorded.

Decision (owner, `plan-00011-uilibs-audit-remediation` Q35): the input keeps no ring. The field holds focus the whole time its palette is open, it is the only field in it, and its caret is the focus indicator; a ring on a control that can never lose focus kept drawing the eye (WCAG 2.4.7 accepts a visible caret for a text field). The options inside the list are different: a highlighted option must show a 3:1 indicator, which is plan-00011 phase 10 (X-01).

Consequences:

- (positive) the palette stays quiet; the decision is findable in one place, and a reader of the stylesheet is not tempted to add a ring.
- (negative) `contracts/focus-visible.stories.tsx` cannot assert a ring on this input; the story asserts that it has focus, not how it looks.

Alternatives considered:

- A 2px ring like the other text controls — rejected: it is on from the moment the palette opens, so it never marks a change.

### Names, roles, and targets: interactive means one Tab stop, one name, one 24 px target

Context (2026-11-25): `audit-00002` found a chart that took a Tab stop and showed no ring, a scroll wrapper that was always a region, drag handles every item shared one name for, and controls under 24 px.

Decision (owner, `plan-00011-uilibs-audit-remediation` Q31 to Q34, wave 3):

- Q31: a chart is a Tab stop only when it is interactive (it has a `tooltip`) and then draws the focus ring on its host; a static chart takes none.
- Q32: `ChartContainer` takes `description` (the svg `<desc>`), and the docs page recommends the same rows in a `Table` with a `TableCaption` as the data alternative.
- Q33: the Kanban board is a `role='region'` named by `labels.board` with no tab stop of its own; Sortable and Kanban handle names are functions of the item or column name (`labels.handle`, `labels.columnHandle`).
- Q34: the board's padding is kept.
- A control under 24 px reaches it through an `::after` hit area (`contracts/hit-area.ts`), not a larger box; a scroll wrapper is a focusable region only while it overflows.

Consequences:

- (positive) a keyboard user meets no stop without a ring or a name; the rules are asserted by plays, not only documented.
- (negative) `labels` shapes changed (no backward compatibility), and a caller that nests a chart in its own focus order must add the `tooltip` or a wrapper.

Alternatives considered:

- Always a Tab stop for charts, with the ring — rejected: a static chart has nothing to operate.
- Growing the stepper, tab, and dismiss boxes to 24 px — rejected: it changes the look of every dense row.

### The uilibs audit remediation: one vocabulary, a gate in CI, and the decisions behind it

Context (2026-11-24): the uilibs audit report (R-01 to R-39) found a gate that nothing ran, tokens that meant different things in different files, defects in keyboard highlight, focus, and form errors, and no docs for keyboard use. The owner asked for every recommendation, and `plan-00011-uilibs-audit-remediation` did it in 59 phases and 8 waves, answering a 69-question questionnaire (an unanswered question meant the recommendation applied, Q00).

Decision (D1 to D9 of the plan, with the answers that changed a recommendation):

- D1: every recommendation runs; a "No" answer drops the work it names. D2: no backward compatibility, so a replaced name (`breakpoints.small`, Button `icon-*` sizes, Popover `elevation` values, Pagination `isActive`, DataGrid `i18n`, `LinkButton`, unused color tokens) disappeared in the phase that replaced it, with its webapp callers.
- D3: `Link` is a `useRender` component, not a router wrapper, and Button takes `render` for a link that looks like a button (Q38 done differently: `LinkButton` removed). `Stack`, `Container`, `Hidden`, `Image`, `BadgeAnchor`, `ThemeScope`, and an animated `ThemeSwitcher` were added; `Carousel` and `StepDots` were the two optional "Yes" answers (Q51, Q52).
- D4 to D7: waves and tracks ran in one checkout on disjoint file sets, with the tokens and shared styles changing serially first; the catalog and agent docs synced at wave close; validation was scoped per phase and full per wave.
- D9 (owner): every size name is spelled out (`xsmall` to `xxlarge`), also the breakpoints and `Text`'s responsive keys.
- Owner answers that differ from the recommendation: breakpoint names stay `small`-family (Q08); `fontLetterSpacing` stays and the typography roles read it (Q16); the unused color tokens were removed after a Reshaped check (Q14); the branch stayed `ui-polish` (Q05); Q61, Q49 to Q50, and Q53 to Q59 stayed "No" (no large Dialog, no Breadcrumb collapse, no controlled Pagination, no headless layer or responsive control props, which would reverse plan-00009 D1).
- The gate: `just test-ui` (Chromium, light and dark, plus the `unit` project), Firefox and WebKit on every uilibs change in `.github/workflows/ci-ui-library.yml`, the 390 px overflow gate, and `just check-ui-docs`; the Menubar stories carry `skip-webkit` (F-12, upstream).

Consequences:

- (positive) a regression in the a11y, focus, contrast, overflow, or docs contract fails a run; one scale of tokens and shared types replaces per-file restatements; every component has a docs page with keyboard behavior proved by a play.
- (negative) the library has two documented places that restate the breakpoints (`text`, `stack`, `hidden` stylesheet mirrors and the numbers in `hooks/use-media-query.ts`, one test since plan 00014) because a StyleX media const resolves only from its own file; the webapp's `useCompact()` restates its own 767px; the data grid has an open audit (`audit-00003`).

Alternatives considered:

- One plan per priority (P0, P1, P2) — rejected: the owner asked for all of it, and the token work gates most of the rest.
- Worktrees or orbs for the parallel tracks — rejected by the owner (limited storage); tracks shared one tree with a commit protocol.
- TanStack `createLink` for `Link` — rejected: it ties the library to one router.
- Per-phase edits to the shared docs — rejected: concurrent edits to one file in one tree overwrite each other.
- Porting Reshaped's HSLuv code for the rebrand script — rejected: a small OKLCH script needs no dependency and no licence notice.

### The data grid is named, announced, and keyboard-operable

Context (2026-11-25): `audit-00003` found 15 problems in the data grid, two of them medium (a column could be resized only with a pointer, and an `onRowClick` row could be reached only with one), plus two open questions (row labels as functions of the row, and a table name prop). Plan 00012 fixed all 15 in 19 phases on `fix/data-grid-audit`: wave 1 (styles, unit tests, stories) and wave 2 (semantics, announcements, keyboard) in order, because wave 2 shares the labels and the docs page; the owner accepted every questionnaire recommendation.

Decision:

- D1: all 15 findings ran; F-14 closed as a false positive (the 2.5.8 spacing exception covers the 19 to 20 px story links). D2: no backward compatibility (`selectRow` and its five siblings became functions, `labels.dragToReorder` was replaced, the table name became required). D5: an unverified finding was reproduced by a failing play before its fix (F-06 and F-07 reproduced, F-09 reproduced).
- Q24 to Q26 (audit question 2): the table name is a prop (`aria-label` or `aria-labelledby`) on the part that renders the `<table>`, required by type, never a `labels` entry, because a name belongs to one grid and `labels` is one set of strings per language.
- Q27 and Q28 (audit question 1): rows are named by `getRowLabel` on `DataGrid`, with `labels.rowNumber(position)` as the fallback, so the control names are always functions. Column grips follow (Q29).
- Q22 B and Q23 A: clickable rows are one roving Tab stop (the grid pattern's row-focus form), and in a `cellSelection` grid Enter on a cell opens its row, so the same prop works from the keyboard in both modes.
- Q20 A and Q21 A: column resizing is a focusable separator (the window splitter pattern); deviation from Q21: the widening arrow follows the drag's own `columnResizeDirection` rule, not the document `dir`, since the grid never derives that option from `dir`. (Superseded by plan 00013, D7: the grid now reads the computed `direction` of the handle, and the option is not read.)
- Q34 A: the decorative opacities stay (no new token); the sizes and blur moved to tokens. Q32 B: only the page buttons are the `nav`.
- The WAI-ARIA grid and window splitter pages could not be re-read (web access was out of credits), so phases 15 and 16 follow the patterns from memory and are proved by plays, not checked against the pages. (Compared against the pages in plan 00013, below.)

Consequences:

- (positive) a grid is no longer an anonymous table, ten rows are ten names, drags and loading are spoken, and both medium gaps have a keyboard path proved in three engines.
- (negative) every resizable column adds one Tab stop; a consumer must name each grid and may supply `getRowLabel`; the keyboard direction depended on the consumer setting `columnResizeDirection` in a right-to-left grid, as the drag did (fixed by plan 00013, D7).

Alternatives considered:

- Header-menu items for resizing (Q20 B) — rejected: the menu exists only on headers with controls, so some resizable columns would stay unreachable.
- A Tab stop on every clickable row (Q22 A) — rejected: a 25-row page would add 25 stops.
- A `labels.table` default (Q24 B) — rejected: it would give every grid the same name, which is the defect.
- A library-wide `opacity` token scale (Q34 B) — rejected for this plan: a design-token change needs the owner's decision and its own plan.

### Six leftovers closed: a verified test viewport, one name per component, a font token, and an APG-checked data grid

Context (2026-11-26): after plan 00012 the owner listed six leftovers: the `RightToLeft` story flake and the removed `viewport.defaultViewport` parameter (`issue-00009`), the data grid's row and resize keys that were never compared with the WAI-ARIA Authoring Practices, two components named `ProgressIndicator`, a body font hard-coded in `globals.css`, and an unverified grid focus ring. Plan 00013 closed them on `fix/uilibs-leftovers` in 11 phases.

Decision (D1 to D10 of the plan):

- D1: the test window is `initialGlobals.viewport = { value: 'phone', isRotated: false }`, set only under test so the Storybook UI stays fluid; a story that needs room sets a `desktop` object global. The addon reads `globals.viewport.value`, so the string form the removal warning suggests leaves the window at 1200 px and the overflow gate passes without measuring; the preview's `afterEach` fails a story whose `window.innerWidth` is not the width its global names. Rejected: keeping `defaultViewport`, an unconditional global (it would shrink the UI canvas), the string form.
- D2: the `RightToLeft` story keeps asserting the end state with a 10 s wait, and its two `findAllByRole` calls do too; one full WebKit run failed it at 2 s once and the cause is a hypothesis.
- D3: the dots component is `StepDots`; `ProgressIndicator` is the Base UI part only. Rejected: renaming the Base UI part (it breaks the part naming), `DotIndicator`, `ProgressDots`.
- D4: the page font is read through a defined custom property name: a `defineVars` key that starts with `--` sets its own name, so `fontFamilyName` (`--font-body`) lets `globals.css` read the token with one CSS rule and no JavaScript (`pageColorName` joined it in plan-00023 phase 11 for the body colors). Rejected: `ThemeProvider` or `ThemeScript` (entry JavaScript, after first paint), a `--` key inside `fontFamily` itself.
- D5: three differences from the APG are kept: Enter on a separator resets the width instead of collapsing the pane, Space activates a clickable row, and clickable rows are `row`s in a plain `table` without a grid role.
- D6: a grid focused with no active cell draws the library ring through CSS; the cell's 1 px edge stays the indicator once a cell is active. Rejected: focusing the first cell on entry (it fires `onCellSelectionChange` on a bare Tab), a thicker cell ring.
- D7: the resize direction is the computed `direction` of the handle; the table option is not read. D9: no backward compatibility. D10: a finding is reproduced by a failing play before its fix.

The APG comparison (2026-11-26; `read_web_page` was out of credits, so the pages came from `w3.org` and the `w3c/aria-practices` sources by `curl`):

- Window splitter: arrows, Home, End, and the role and `aria-valuenow`, `aria-valuemin` match; `aria-valuemax` was omitted for an unbounded column (ARIA 1.2 reads that as 100, below the value), `aria-controls` was absent, and a px width needs `aria-valuetext`: all three fixed. Enter differs (D5). The page itself is a draft (issues 129 and 130).
- Row focus (the treegrid page, the closest published authority): one Tab stop, Up, Down, Home, End, and Enter match; PageUp and PageDown were missing (fixed); Space and the missing grid role are D5.
- Observed and parked (`roadmap-00001`, RI-5): Tab moves between cells of a cell-selection grid instead of leaving it, `Shift + Space` and `Control + Space` are not bound, the first cell is not focused on entry.

Consequences:

- (positive) the 390 px gate cannot go vacuous silently, the grid has a visible focus indicator in every state, the separator is valid ARIA 1.2, and the resize direction needs no matching option.
- (negative) a `StepDots` consumer imports a new path; `columnResizeDirection` on a grid's table does nothing; a story that opts into desktop carries a global object.

Alternatives considered:

- A grid role for clickable rows — rejected: it makes every cell a focus target and changes the whole keyboard model (parked, RI-5).

### The uilibs implementation audit remediation, wave 1: waits as configuration, one StyleX plugin default, and CI that keeps its evidence

Context (2026-11-27): the `uilibs implementation audit` (commit `05ccbe1`, 81 findings, merged into 26 recommendations) found that the 10 s wait rule of `frontend.md` was a convention that 40 waits and about 10 `pressUntil` calls did not follow, that "Invalid empty selector" was the dev-time media-const race and not a Storybook-plus-Vitest clash, and that CI kept no failure evidence. The owner approved `plan-00014-uilibs-implementation-audit-remediation` with every recommended decision; wave 1 is phases 1 to 16 (tracks A, B, C).

Decision (D1 to D5, D15 of the plan):

- D1: a defect found only by reading starts with a failing test; a test that cannot fail closes its finding as a false positive.
- D2: the story wait is `configure({ asyncUtilTimeout: 10_000 })` in the preview's `beforeAll`; a probe showed it reaches the instrumented `waitFor` and `findBy*` (red at the default, green after), so the wrapper fallback was not needed. Rejected: per-call literals (22 existed, 40 waits were missed) and a lint rule (with the default a missing timeout is safe).
- D3: `pressUntil` defaults to 10 s and the story projects' `testTimeout` is 30 s, because Vitest's browser default of 15 s cut a play with two failing waits into "Test timed out" (reproduced).
- D4: the shared `stylexPlugin` sets `errorRecovery` outside production and `minify` in production, once for every package; the webapp's own branch is gone. The cold-server script was the red evidence (the first CSS collect threw); a cold Vitest story run never reproduced it in four tries, and five story runs beside a live `storybook dev` showed none, so the advice not to run both together is dropped. The webapp CSS fell from 92.3 KB to 69.3 KB (gzip 19.7 to 18.3 KB), `:dir()` kept, and `just size` now counts the entry CSS.
- D5: no `retry` in the nightly engines: with 10 s waits and uploaded failure screenshots, a red nightly is read and not rerun. Trigger to revisit: a second nightly failure the screenshots do not explain.
- D15: `actions/upload-artifact` and `actions/cache`, first-party, are approved (pinned by SHA then; by major tag since 2026-12-03, see "One UI library workflow runs the stories in three engines" D6); `include-hidden-files` is needed because `.vitest` is a dot directory.
- Also in the wave: the per-story stylesheet fetch is replaced by a once-per-page match (measured 19% of story time over three files, above the plan's 10% bar); the static Storybook build leaves out the component manifests (18 MB to 16 MB, no builder paths in the binary), while `storybook dev` keeps serving `/mcp`; `expectDisabledLook` names the marks it checks; the viewport frame follows the dev sheet; story latency and failure rates are args.

Consequences:

- (positive) a slow WebKit runner no longer turns a settling popup into a flake by default, a CI failure leaves screenshots, the dev media-const error is gone for `uilibs`, and the CSS is no longer the one render-blocking asset the budget ignores.
- (negative) a story that really fails takes up to 10 s to say so; the CI check names changed (`Checks`, `Tests (storybook)`, `Tests (storybook-dark)`, `Tests (unit)`), so required checks in GitHub must be re-pointed, and `Stories (webkit)` from the pull request workflow must not be required. (Superseded 2026-12-03: one workflow runs all three engines; see "One UI library workflow runs the stories in three engines".)

Alternatives considered:

- A second, `uilibs`-only recovery option — rejected: a copy of the shared default.
- Excluding `uilibs` from the React Compiler — not part of this wave; plan D8 keeps it on.

### The uilibs implementation audit remediation, wave 2: tested data grid, one popup shell, a responsive cut, and fixed colors

Context (2026-11-27): wave 2 of `plan-00014` (phases 17 to 52, tracks D to G) fixed the data grid, Base UI, breakpoint, and token findings of the audit. Decisions (the plan's numbering):

- D7: `Text` `weight` and `align` and `Stack` `align` and `justify` take plain values; only `Text` `variant`, `Stack` `direction` and `gap`, and `Hidden` stay responsive. Nothing in the webapp passed a responsive object. A shared `styles/responsive.stylex.ts` (phase 45) was reverted: bisecting the webapp entry showed it added 3.1 KB raw and 0.9 KB gzip of JS (472.3 / 150.7 after the cut, 475.4 / 151.6 with it) because Stack's and Hidden's sets rode along with every importer of Text, and the entry budget (152 KB gzip) is the scarcer resource than a mirror's upkeep. The three mirrors stay, with one test. The entry CSS limit is 68.9 KB raw and 18.6 KB gzip (measured 65.6 and 17.7, plus about 5%).
- D9: `backgroundPageFaded` is removed; `black`, `white`, and the four `onBackground*` colors are `fixedColors` constants. No generator for `lightColors`: the drift test guards it.
- D17: data grid geometry is dynamic styles in the same `stylex.props` call. D18: the column drag keeps its animation (`transition: style.transition`). D19: the `*Portal` aliases are deleted, and `PopupShell` owns the portal container. D20: `PreviewCard` centers by default. D24: the Base UI scrollbar replaced the 250-line overlay; `data-overflow-vertical` is gone (Base UI's `data-has-overflow-y` is the hook), and the overlay's 6 px thumb and the plain scrollbar's 2 px thumb stay two looks (unifying them is a design call).
- D1 found more than the audit listed, each fixed with a red test first: the auto-size floor never applied (TanStack resolves every `minSize` to 20), draggable-row and draggable-column grids drew no row separators (a visible change), an end-pinned column got width 0 in drag grids, and a disabled `data-invalid` Switch and the quiet-edge variants painted the critical edge. The audit's native-input case did not reproduce (`:disabled` outranks the attribute) and stays as a regression row; the row half of X-01 (the border variable) was the missing separator rule, not a lost style.
- Left open at the wave 2 close and fixed in wave 3 (phases 61b and 61c, each with a failing test first): `isBreakpoint` accepted `'toString'` (`value in BREAKPOINTS`), and `autoResize` left a bordered Textarea 2 px short of its content; both are resolved in `issue-00010`.

Consequences:

- (positive) the data grid's write path, ids, and auto size are tested on a real table, a tall dialog scrolls, one place owns popup portals and Positioner props.
- (negative) `getDataGridTreeIndentStyle` is now `getDataGridTreeIndent` (a px number), `getPinningStyles` returns nulls, `columns` and the `*Portal` names changed (no backward compatibility); draggable grids look different (separators).

### The uilibs implementation audit remediation, wave 3: static recipes, shared part types, and a leaner Storybook config

Context (2026-11-27): wave 3 of `plan-00014` (phases 54 to 69, tracks H and I) cleaned the style recipes, the part types, the stories, and the Storybook and Vite configuration. Decisions:

- `ring` is a static recipe per elevation (`ring.outline|raised|overlay|page`), not a function with an inline `--x-boxShadow`; `PopupShell` indexes it by elevation. Shared recipes replaced the copies: `popupFx.presence`, `popupFx.scrim`, `popupList`, `descriptionText`, and the chart legend swatch is a static map. The plan expected fewer rules; the compile counted 1710 to 1718 (one dynamic rule became three or eight static ones), and the gain is no inline style and no `@property`. The webapp sheet moved 65614 to 65719 B at phase 54 and ended at 63.8 KB.
- The scroll area fade keeps an ltr and an rtl rule (four 4-stop layers) rather than one custom property, because StyleX emits a conditional custom property's default rule unlayered.
- `PartProps` and `WithoutStyling` (`styles/types.ts`) replace 219 repeated `Omit` forms; `StyleProp` replaces every spelled-out `style?: StyleXStyles`; a guard test fails on either. Types are unchanged (mutual-assignability check on 386 exported props).
- Stories use `screen`; the Storybook theme key is one file; the `#/` alias, the color matcher, two default settings, `addon-links`, the performance panel addon, and the static preview script are removed; one `browserProject` helper in `plugins/vitest` replaces four copies of the Playwright block (`plugins` lists `@vitest/browser-playwright` as a devDependency through the existing catalog entry).
- The React Compiler leg is opt-in (`STORYBOOK_COMPILER=1`) and nightly only: it makes the compiler report what it skips, fails only on a failing story, and found one story bug (`TreeGrid`'s memo missed its table holder). Superseded 2026-12-04 (owner): the nightly job is removed as no longer relevant; the opt-in stays for local runs.

Consequences:

- (positive) a popup edge no longer writes an inline style, part types are one definition with a guard, the Storybook dev load has no deprecation, color-control, or loaded-twice warnings, and the compiler's skips are listed each night.
- (negative) more static rules than before; `plugins` gained a dev dependency edge; the compiler leg lists seven skipped files (`toggle`, `data-grid`, `data-grid-cell-editor`, `data-grid-table-pager`, `data-grid-table-virtual`, `button-group`, `carousel`) that are not fixed.

### The Storybook defects and the uilibs polish: never-stale static docs, a docs guard, and motion by rule

Context (2026-11-28): the owner's 13 items (`plan-00015`) were inspected in the tree and in a running Storybook. The Docs `of` error was not in the tree: the static Storybook was served with memory-serve's defaults, so an unhashed `index.json` outlived a rebuild by a week while the hashed chunks were new. The docs theme bug did reproduce, as a code defect: Storybook reloads the preview with a URL that never carries the default `system`.

Decisions:

- D1: `/storybook` is served `no-cache` for every file (a 304 through the ETag); rejected: `no-cache` for a list of unhashed files (a list to maintain), `enable_hashed_routes` (the original route keeps its headers).
- D2: a Node script, `check:docs:render`, opens every docs entry of a built Storybook; rejected: a story (docs entries are not tests) and the story gate (it never opens a docs page, which is how the error shipped). It first imports every index entry, stories included, through the preview's `StoryStore`, so an index that names a file the bundle lacks fails the gate (`FJ[e] is not a function`) even on a story no docs entry embeds; it cannot see a browser's cache, which is the server's `no-cache` (backend.md, "Errors and transport").
- D4, D5: the `UIProvider` story moved to `Contracts` as `ProviderDirection` rather than disappearing (its play is the only proof that `direction` reaches Base UI); the docs container reads the theme from the preview store, not the iframe URL (D5 expected no code change and the reproduction overturned it).
- D6, D7, D8: `Toaster` takes `position`; a status shows in edge, tint, title, and glyph; a loading toast shows the library `Spinner` in the glyph slot. Toast now imports `Spinner` from `extra`, the second exception to the `base`/`extra` rule.
- D9: Tabs get one sliding `Tabs.Indicator` and a panel entrance, no new prop.
- D10, D11: a text child splits a `ButtonGroup` into runs (a contract change); the library did not change for the mixed-size story, the demo did.
- D12, D13: corners are concentric by token (Toolbar 12, Toggle 8); the Resizable rail is quiet at rest, but the `line` handle keeps `borderControl`, because `borderNeutral` measured 1.32:1 against the 3:1 floor (the D13 fallback fired).
- D14, D15, D16: Calendar is `fit-content`; Arabic has a second `@font-face` of the same family (no token change); a grid in a Card is `CardContent flush` plus one exported edge style.
- D17: position stories use `PlacementStage` and assert the side; the anchored ones first ran at the desktop viewport, because a 288 px popup flips at 390 px (rejected: a scrolling stage, since collision is measured against the viewport). Superseded: they run at 390 px now (see "Popup position stories run at phone width").
- D18: motion only where a state change jumps, from tokens, with a reduced-motion branch, proved by reading the shipped CSS (`contracts/motion.ts`). Meter was listed and needed nothing (it shares Progress's transition).
- D19: parallel tracks wrote their docs debt to scratch files and the shared agent docs changed once, in one commit.

Consequences:

- (positive) a rebuild cannot serve a stale index, a broken docs page fails CI, the docs theme follows the toolbar, and every defect the owner screenshotted has an assertion; the entry JS is unchanged (472.6 KB) and the entry CSS grew 0.6 KB (64.1 to 64.7 KB measured at the wave closes, within its 68.9 limit).
- (negative) every revalidating request costs a 304 on a dev tool; three position stories no longer run the 390 px overflow gate; a standalone Toggle went from 10 to 8 px; the stylesheet walk behind the reduced-motion assertions is still copied in three older stories (`toast`, `theme-switcher`, `data-grid-rows`).

### The Portext editor is ProseMirror over Portable Text, one node per block

Context (2026-11-29): riipandi asked for a rich text editor that stores Portable Text, reaches EmDash's feature set, and runs minimal (GitHub, GitLab), compact (Slack), or full.

Decision (plan-00016 D1, D5, D7, 2026-11-29):

- ProseMirror directly, without Tiptap; the UI is `uilibs` components. The slash menu, bubble menu, drag handle, and table UI are written in-house.
- One ProseMirror node per Portable Text block. Lists are flat: a list item is a `textblock` with `listItem` and `level`, and the list commands are in-house.
- Markdown goes through `@portabletext/markdown`; the in-house converter maps Portable Text to ProseMirror. The source view, markdown paste, preview, and export share that one path.

Consequences:

- (positive) the stored value is the schema, and `docToPt(ptToDoc(x))` returns `x` for every fixture; there is one markdown path.
- (negative) list, slash, bubble, drag, and table behavior is ours to test; markdown cannot hold `textAlign`, sub and superscript, or a mention id, so export reports the loss.

Alternatives considered:

- Tiptap — rejected: its schema is spread across extensions.
- Portable Text Editor — rejected: its engine is a Slate fork we do not control.
- Plate — rejected: its model is not Portable Text, its UI is Tailwind and Radix, and its engine is mid-migration.
- Lexical — rejected: its non-React bindings lag.
- `prosemirror-flat-list` as a dependency — rejected: its indentation is still a list inside a list.
- Nested lists — rejected: conversion would group and ungroup items.
- `prosemirror-markdown` — rejected: a second path to keep in sync. A hand-written parser — rejected.

### Portext core is plain TypeScript; the React layer sits beside it

Context (2026-11-29): a Solid app or the server may need the schema and converter without React.

Decision (plan-00016 D2, D9, 2026-11-29):

- `src/portext/core/` holds the schema, converter, markdown, paste, commands, and plugins with no `react`, `react-dom`, or StyleX import. `core/_tests_/core-boundary.test.ts` fails on one.
- Node views (code block, snippet, image, embed, callout, table) are React components rendered through `@prosemirror-adapter/react`, which renders through portals.

Consequences:

- (positive) core can serve a Solid app or the server later without a rewrite, and the boundary is a test, not a convention.
- (negative) node views render outside the component's tree, so they read React state through an env store above the adapter (`react/node-views/env.tsx`).

Alternatives considered:

- A flat folder — rejected: core would be tied to React.
- A hand-written portal renderer — rejected. Plain DOM node views — rejected.

### Portext has three presets over one feature set

Context (2026-11-29): GitHub's comment box, Slack's composer, and EmDash's editor need different chrome, and one component per use would duplicate the API.

Decision (plan-00016 D18, D19, 2026-11-29):

- `minimal` (GitHub, GitLab): a short toolbar, Write and Preview tabs, and a way to the markdown. `compact` (Slack): a toolbar the Aa button hides, the writing area, and an action bar with Send; Enter sends. `full` (EmDash): everything.
- One `PortextEditor` takes `preset`, and `features` overrides one feature at a time (`core/presets.ts`).

Consequences:

- (positive) one component and one API; moving a feature between presets is one line.
- (negative) Enter sends in `compact` only, so one key has two meanings across presets.

Alternatives considered:

- The action bar in `minimal` — rejected: two patterns in one preset.
- A separate `PortextComposer` — rejected: it duplicates the API.
- Mod+Enter only, or a `submitOn` prop — rejected (D19).

### A mention is an inline object with an id, not an annotation

Context (2026-11-30): @mentions are optional and must keep their identity when the label changes.

Decision (plan-00016 D25, 2026-11-30):

- Portable Text inline object `mention` with `id` (required), `label` (required), and `kind` (optional). In ProseMirror it is an atom node carrying the same fields.
- `features.mentions` is off in every preset and needs `onMentionSearch`; the suggestion plugin serves `/` and `@` alike.

Consequences:

- (positive) a mention is one token, never half-edited or partly bold, and it keeps its `id` when its label is renamed.
- (negative) markdown has no id: export writes `@label` and reports `mention-to-text`, and import never makes a mention.

Alternatives considered:

- A Portable Text annotation (a mark on text) — rejected: a mark can be split or partly bolded, and it has no identity of its own.

### Table column widths are one stored number per column

Context (2026-11-30): riipandi asked for resizable tables, which reverses phase 5's choice to leave `columnResizing` out.

Decision (plan-00016 D28, 2026-11-30):

- `table.columnWidths` is optional: one entry per column, a whole number of CSS pixels or `null`. The field is absent when no column has a width, so earlier tables keep equal columns.
- A table whose `columnWidths` has the wrong length, or a value that is neither a positive integer nor `null`, is malformed and stays `unknown`. `columnResizing` runs only with `features.tables`.

Consequences:

- (positive) widths survive a round trip, and existing values are unchanged.
- (negative) markdown drops the widths and reports `table-width-dropped`; dragging is pointer-only, and the keyboard path is "Reset column widths".

Alternatives considered:

- Leaving `columnResizing` out, the phase 5 choice — reversed by D28.

### Snippets run in a sandboxed frame or as sanitized HTML

Context (2026-11-30): EmDash's HTML block lets an author write HTML, CSS, and JavaScript inside a page.

Decision (plan-00016 D31, 2026-11-30):

- Portable Text block `snippet` with `html`, `css`, `js`, and `mode` (`isolated`, the default, or `inline`). Only the `full` preset offers it, and it starts off.
- `isolated`: `<iframe sandbox='allow-scripts' srcdoc>`, never `allow-same-origin`, under `default-src 'none'`: no script fetch, with images and fonts allowed only over `https:` or `data:`. Its height comes from a message accepted only from its own `contentWindow`, clamped to 2000 px.
- `inline`: HTML only, through an allowlist sanitizer (`core/sanitize.ts`) that keeps text and block tags, safe links and images, and an `iframe` only for a YouTube or Vimeo player.
- Markdown carries the snippet in the `json:object` fence, which round-trips it, so no fallback is needed.

Consequences:

- (positive) an isolated snippet cannot reach the page's cookies or storage; an inline one takes the page's styles.
- (negative) an isolated snippet runs its JavaScript for anyone who opens a page that shows it, so a consumer applies its own policy. Embeds are the exception: a provider's frame keeps `allow-same-origin`, because its player needs its own origin.

Alternatives considered:

- DOMPurify — rejected: a new dependency, and the allowlist is narrow on purpose.
- `allow-same-origin` on the snippet frame — rejected: the code would reach the page's cookies and storage.
- A markdown `html` fence as the fallback — not built: the carrier round-trips.

### Keys come from an injectable generator, and stored keys are never rewritten

Context (2026-11-30): a consumer's database assigns ids, which a fixed random key cannot match, and changing the generator must not rewrite a stored document.

Decision (plan-00016 D33, amends D17, 2026-11-30):

- `PortextEditor` takes `keyGenerator?: () => string`; core takes the same option as `PortextKeyOptions`, the name the `@portabletext` packages use.
- `createKey` asks again for an empty, non-string, or taken answer, up to 100 tries, then throws. Keys already in a value are kept; only missing or duplicate keys are generated.
- The default stays `randomKey(12)` (D17).

Consequences:

- (positive) a consumer can key blocks by a stable id, and a stored document keeps its keys.
- (negative) a generator that repeats fails loudly after 100 tries instead of writing a duplicate.

Alternatives considered:

- Keeping D17's fixed generator alone — kept as the default; the prop is optional.
- Rebuilding the plugins when the generator changes — avoided: the generator is read through a ref.

### An isolated snippet is drawn on a fixed light canvas

Context (2026-12-03): the audit of Portext found a snippet's text black on a dark page. The frame has an opaque origin, so it cannot read the page's tokens, and the author's HTML usually names no colors.

Decision (plan-00017 D2, 2026-12-03):

- The snippet iframe's background is `fixedColors.white`, and `buildSnippetSrcdoc` writes `color-scheme: light` before the author's CSS (`core/sanitize.ts`). An `inline` snippet follows the page.

Consequences:

- (positive) HTML that sets no colors is readable in both themes, and the rule is one line in `srcdoc`.
- (negative) a snippet is a light box on a dark page; author CSS can still set its own background and `color-scheme`.

Alternatives considered:

- Following the theme — rejected: the frame cannot read tokens, so author CSS would have to handle both schemes.
- Keeping the frame transparent — rejected: black text on a dark viewer (the defect).

### The slash and mention menus announce through a live region, not a combobox

Context (2026-12-03): the textbox keeps focus while a menu is open, and a screen reader does not reliably announce a popup's opening, its result count, or its active option over a multiline `contenteditable`.

Decision (plan-00017 D4, 2026-12-03):

- A visually hidden polite live region (`data-portext="announce-menu"`) says the result count when the menu opens or its query changes, then the active option and its place (`Heading 2, 2 of 3`) when an arrow moves it (`react/menus/use-menu-announcement.ts`; `labels.slashResults`, `labels.mentionResults`, `labels.menuOption`). A second one (`announce-move`) says where a keyboard block move went. The textbox stays `role=textbox`.

Consequences:

- (positive) the menus are spoken without changing the textbox's role or its focus.
- (negative) the editor holds more than one `role=status` node, so a host that looks for a status in or around it narrows its query; there is no real screen reader pass yet (`roadmap-00001`).

Alternatives considered:

- `role=combobox` with `aria-expanded` on the textbox — rejected: `aria-expanded` is not allowed on a textbox, and a multiline `contenteditable` combobox has poor screen reader support.
- No change — rejected: the menus were silent.

### A floating format toolbar takes no focus and the top toolbar stays

Context (2026-12-03): the owner asked for a formatting popup on a text selection, with Bear notes as the reference.

Decision (plan-00017 D19, 2026-12-03):

- `features.floatingToolbar` (`full` on; `minimal` and `compact` off) shows a small `Toolbar` in a Popover above a non-empty text selection: the text style menu, Bold, Italic, Underline, Strikethrough, Code, and Link, each running the top toolbar's command. It hides while the pointer is still selecting, while a menu or dialog is open, and in a code editor.
- It takes no focus when it appears. `Alt+F10` moves the focus into it (into the top toolbar when nothing is selected) and `Escape` returns it to the text. The link bubble leaves a link under a selection to the bar.

Consequences:

- (positive) formatting is at hand on the selection, and typing over a selection still types.
- (negative) a keyboard user needs `Alt+F10` to reach the bar; the Popover's own Escape handling needed a capture listener to run first.

Alternatives considered:

- Replacing the top toolbar with it — rejected: inserts and lists need a fixed home.
- Taking focus when it appears — rejected: typing over a selection would go to the toolbar.

### Full page writing restyles the editor in place, with a toolbar centered across the page

Context (2026-12-03): the owner asked for a focused writing mode like Bear's. The first capture then showed the toolbar, constrained to the text column, wrapping to two rows at 1440 px.

Decision (plan-00017 D20, D23, 2026-12-03):

- `fullPage`, `defaultFullPage`, `onFullPageChange`, and `features.fullPage` (`full` on). On, the editor root is `position: fixed` at `zIndex.modal`, the text is a centered column at `body1`, 44rem wide by default (`contentWidth` sets it), the page behind stops scrolling, and the frame is a `region` named by `labels.fullPageRegion`. Nothing remounts, so the selection, the history, and the focus stay. Exit is the toolbar's button, or `Escape` when no menu, dialog, or floating toolbar answers it.
- The toolbar is a full-width bar with its buttons centered and the exit button at the inline end of the bar; it wraps only when the window is too narrow (one row at 1200 px and above).
- (plan-00020 D4, 2026-12-03) The bar's side paddings are longhands, because the end one that `toolbarHasEnd` sets would otherwise win and the last buttons of a row ran under the exit group from 660 to about 1100 px; under 660 px of frame width the bar is the inline toolbar's single scrolling row with the end group sticky, not four wrapped rows.

Consequences:

- (positive) the same ProseMirror view serves both modes, and menus and popups render above the page.
- (negative) a host layer with a higher z-index can sit over it, and an ancestor with a `transform` becomes its containing block (documented in Caveats); the first toolbar button no longer stands over the first letter of the text.

Alternatives considered:

- The Fullscreen API — rejected: popovers portal to `body`, outside the fullscreen element, so every menu would be invisible, and it needs a user gesture each time.
- Moving the editor into a `Dialog` — rejected: a new parent remounts the ProseMirror view and loses selection and history.
- Constraining the toolbar to the column (two rows on desktop, not Bear-like) — rejected (D23).
- Widening the column (longer lines hurt reading) — rejected (D23).
- A `measure` token for the column width — rejected (D21): a token is the owner's call and one use does not justify it.

### The Output view shows a focus ring only for the keyboard

Context (2026-12-03): a click in the read-only JSON of the Output view drew a thick primary ring around the whole panel.

Decision (plan-00018 D3, 2026-12-03):

- The Output frame records the last input in `data-input` (`react/output-view.tsx`): `pointer` after a `pointerdown`, `keyboard` after a key or when the focus leaves the frame, `keyboard` by default. `outputStyles.frame` (`react/node-views/node-views.stylex.ts`) draws nothing for `pointer` and, for `keyboard`, a `stroke.ring2` ring inset in `colors.borderControl` instead of the primary ring. Contrast against `backgroundNeutral`, from the resolved lightness: 3.59:1 in light and 3.77:1 in dark, both above 3:1.
- The default is `keyboard` because the Tab that moves the focus in is a keydown on the element it leaves, so no event on the frame says how the focus arrived. The code block and the snippet keep the primary ring: they are editable and sit in prose, where the ring marks the active block.

Consequences:

- (positive) a click to select JSON shows only the caret and the selection, and a keyboard user still sees where the focus is (WCAG 2.4.7).
- (negative) one more piece of state in the view; a key pressed while the focus is on the copy button also shows the ring (`focus-within`), as it did before.

Alternatives considered:

- `:focus-visible` — rejected: a `contenteditable` matches it on every focus, so a click would still draw the ring.
- No indicator at all — rejected: a keyboard user would not see where the focus is.
- The primary ring, thinner — rejected: the complaint was a ring around the whole panel, not its width.

### Zen mode is a flag over full page, not a mode of its own

Context (2026-12-03): the owner asked for a zen mode. Full page already restyles the editor in place and keeps the view, the selection, and the history.

Decision (plan-00018 D4, D7 to D9, 2026-12-03):

- `zen`, `defaultZen`, `onZenChange`, and `features.zenMode` (`full` on). In `portext-editor.tsx` the layout flag is `fullPage = fullPageOn || zen`, and zen writes neither the stored full page value nor the view state, so leaving returns to the state it came from (inline or full page). Zen hides the view tabs, the top toolbar, the stats footer, and the drag handle; the floating toolbar, the slash and mention menus, the context menu, and every key stay. The column follows `contentWidth`.
- The exit button is faded and comes up when the pointer is within `zenZone` (96 px) of the top and while it has the focus (`:focus`, not `:focus-visible`), and it is always drawn without hover (`@media (hover: none)`), so a touch screen can leave. `Escape` leaves zen (and only zen, when it was entered from full page) when no menu, dialog, or floating toolbar answers it; from a code block or snippet editor it works the same, except that CodeMirror collapses a selection with the first `Escape`.
- Zen shows the Write view whatever view the editor is in; the view state is untouched, so leaving restores it and `onViewChange` is never called for it.
- The key is a prop, `zenShortcut?: string | false`, in ProseMirror key notation, default `Mod-Shift-Enter` (plan-00019 D1, 2026-12-03). It toggles zen, works only where zen does (`features.zenMode`, not disabled), and `false` turns it off. It is a native `keydown` listener on the editor frame, matched with `prosemirror-keymap`'s `keydownHandler`, not an entry of the text keymap and not React's `onKeyDown`: a code block's CodeMirror editor is rendered in a portal outside the component's React tree, so React never bubbles its keys to the frame, while the DOM does. The zen toolbar button's tooltip and `aria-keyshortcuts` show the configured key. Why this chord: no browser binds it in page content (Chrome, Edge, Firefox, Safari; macOS, Windows, Linux), it uses neither `Ctrl+Alt` (AltGr) nor an `Option` letter (types a character) nor a function key (`F11` is browser full screen); `Mod-Enter` is the compact preset's send, and the compact preset has no zen.

Consequences:

- (positive) one ProseMirror view serves inline, full page, and zen; the scroll lock, the z-index, and the containing-block caveats are full page's.
- (negative) controlled `zen` while Preview, Source, or Output is in front shows Write; the toolbar's end group holds two buttons, so `fullPageBar` reserves `unit.x16` on each side.

Alternatives considered:

- Dimming every block but the current one (focus mode) — rejected: faded text fails contrast for anyone reading back; it can come later as its own option.
- A separate overlay or `Dialog` — rejected: it remounts the view (see the full page record).
- Showing the exit button on pointer movement and keyboard focus only — rejected: a touch screen has neither.
- Calling `onViewChange` on enter — rejected: a host would store a view the user never chose.
- `Mod-Shift-F` (Chrome on macOS: always show toolbar in full screen), `Mod-Shift-Z` (redo), `Mod-Alt-Z` (AltGr), `F11` (browser full screen) as the default key — rejected. A generic `shortcuts` map for every command — rejected: no host asked, and the prop can widen later.

### Portext content width defaults to the whole editor, and the layout follows the editor and the pointer

Context (2026-12-03): the owner asked for `contentWidth` to default to `full` after an audit of the editor on phones and tablets (audit-00005, plan-00020). The audit found the layout reading the window instead of the editor, a full page bar that covered its own buttons, and nothing in the story gate that could see either.

Decision (plan-00020 D1 to D8, D10, D13, D18 to D21, 2026-12-03):

- `contentWidth` is `full` unless set, and it means the same in inline, full page, and zen: no cap on the text column. A host that wants a reading column sets `narrow` (44rem) or `wide` (64rem), and gets it in all three modes. There is no separate default for full page or zen.
- The layout switches follow the editor's width, not the window's (plan-00020 D2, D3). The frame has `containerType: 'inline-size'`; the toolbar's wrap-or-scroll mode and the plain text button's label are `@container (min-width: 660px)` rules (`containers.medium` in `react/portext-editor.stylex.ts`, the same step as `breakpoints.medium`, compared in `styles/_tests_/breakpoints.test.ts`). The label is always rendered and hidden by the container rule; the button keeps its `aria-label`. The header's tab list has `minWidth: 0` and scrolls sideways; the button never shrinks.
- Full page and zen: the bar's side paddings are longhands (`toolbarHasEnd` sets the end one, and a shorthand loses to a longhand whatever the order), reserving `unit.x16` each side from 660 px of frame width; under it the bar is the inline toolbar's single scrolling row with the end group sticky (`fullPageEnd` restates `toolbarEnd`).
- A scrolling toolbar fades instead of cutting. The end group is an opaque fill with a `unit.x4` gap that fades in from the row (a gradient of `backgroundPage`, mirrored for RTL); a row with no end group masks its last `unit.x4` and keeps that much end padding (`toolbarFade`). The trap: a mask covers the border box, so a bare mask also faded the row's bottom divider; the mask has a second, solid layer over the border strip. A hairline edge on the end group was tried first and rejected: it was drawn through the half-covered glyph. Wrapped from 660 px both are `none`.
- A table wider than the column scrolls in its own wrapper (`prose.tableWrapper`), with `tabIndex = 0` set in `ProseTableView`: axe's `scrollable-region-focusable` found no focusable content in it, because a cell's editable text does not count.
- On a coarse pointer (plan-00020 D6, D7, D8) the text a keyboard types into is 16 px (prose sizes small and medium, code content, the language search, and base `Input` small and medium), so iOS does not zoom on focus and leave the page zoomed; the dense controls (toolbar, tabs, floating toolbar, link bubble, table bar, Send) are 36 px; on `(hover: none)` the drag handle is not drawn and its gutter is the size's own padding. The desktop scale is unchanged.
- The gate sees containers and tablets: the preview has a `tablet` viewport (768 px), `expectInsideFrame` fails on a part drawn past the frame's inline edges outside any box that scrolls or clips, and `expectToolbarReachable` checks the scrolling row itself (the sticky end group inside the frame, the last button whole and clear at the scroll end). A play cannot turn `(pointer: coarse)` or `(hover: none)` on, so `contracts/media-values.ts` reads the shipped rule and resolves its value.

Consequences:

- (positive) the inline editor fills its host, and one rule covers the three modes.
- (positive) an editor in a card, a sidebar, or a dialog of a wide window gets the phone layout instead of a label and a wrapped toolbar sticking out of its frame; a phone gets a one-row bar in full page and sizes a finger can hit.
- (negative) in full page and zen the line length follows the window, about 120 characters at 1024 px and 170 at 1440 px at the 16 px size, until the host sets a cap; the frame is an inline-size container, so its width cannot come from its contents (it is `width: 100%` already).
- (negative) base `Input` and the shared prose sizes change on touch for every consumer; `PortextViewer` is 16 px on touch too.
- (negative) the iOS zoom and the iOS keyboard over full page are not proved by Chromium emulation; `issue-00014-portext-touch-device-checks.md` held them with a device as the trigger, and both resolved on the 2026-12-04 device run (see the record on 16 px text on touch; moving a block without a keyboard is the More actions button, see the touch menu record).

Alternatives considered:

- A default of `narrow` for full page and zen only, or `wide` there — rejected by the owner: one rule is easier to state and to override.
- A `ResizeObserver` with state for the switch — rejected: a re-render per resize and the layout loop issue-00012 records. Keeping the window query — rejected: it is the defect.
- Wrapping the tabs onto a second line in a narrow editor — rejected: a taller header for one tab.
- `size='large'` on touch in Portext only — rejected: the base `Input` would still zoom elsewhere. 44 px controls — rejected: a toolbar row taller than the text it formats. Keeping 28 px — rejected: it passes the 24 px minimum and still mis-taps on a phone.
- A hairline edge on the sticky end group — rejected: it slices a half-covered glyph. A mask on the bordered toolbar alone — rejected: it fades the divider.
- A native checkbox with padding for the 24 px target — rejected: a checkbox ignores padding, and `::after` on an input is not drawn in every engine; the editor wraps the box in a 24 px square instead.
- Replacing `100vh` with `100dvh` for full page — nothing used `vh`; the frame is `position: fixed; inset: 0`.

### On touch the menu opens by a button, the long press is the platform's, and full page follows the visual viewport

Context (2026-12-03): on a real iPhone (iOS 27) a long press in the Portext writing area showed the native Copy and Paste callout together with the context menu, and no menu item could be chosen. Emulation did not reproduce it (iPhone 15 WebKit and Pixel 7 Chromium opened the menu on a 700 ms hold and ran its items), so the fault is in what emulation does not model: the iOS selection callout on editable text, and the Android `contextmenu` arriving after Base UI's own timer had already opened the menu. The same device run left the way to move a block without a keyboard and full page under the on-screen keyboard open (`issue-00014-portext-touch-device-checks.md`).

Decision (plan-00021 D1, D2, D3, D8, 2026-12-03):

- A More actions button (`MoreHorizontal`, `labels.moreActions`) opens the context menu at the caret through the `openContextAtCaret` that `Shift+F10` and `ContextMenu` also call. It is the last group of the full and minimal toolbars and sits in the compact action bar, shown by CSS only under `(hover: none)` (the server render matches, and desktop does not change), and it is not in zen, which has no toolbar. It works whatever the device's long press does, and it is the touch path to Move up, Move down, Duplicate, and Delete.
- In the writing area the long press belongs to the platform. The trigger's `onTouchStart` calls `preventBaseUIHandler()` (confirmed against the locked `mergeProps`: the element's own handler runs first and Base UI's is skipped), so Base UI's 500 ms timer never runs there. iOS keeps the native selection and callout; Android's `contextmenu` opens the menu once. The base `ContextMenu` is unchanged: its trigger is `userSelect: 'none'`, there is no text callout to fight, and the same touch probe passed on it.
- The key hints of the Portext menu are `display: none` under `(hover: none)`; base `DropdownMenuShortcut` is unchanged, because an iPad with a keyboard and no trackpad is `hover: none` and uses hints in other menus.
- Full page and zen read `window.visualViewport`: `useVisualViewport` writes `--portext-viewport-height` and `--portext-viewport-top` on the frame on `resize` and `scroll`, and `fullPageFrame` uses them with `100%` and `0` as fallbacks. On desktop the two viewports are equal, so nothing moves; where the keyboard shrinks the visual viewport (iOS, Chrome on Android) the toolbar and the end of the text stay above it. It was built before a device run because the behaviour is the platform's documented one and the fallback is the old layout.

Consequences:

- (positive) a person on a phone can reach every block action with a tap, and the platform's own text selection works again.
- (negative) the long press in the text opens the menu on Android only; on iOS the button is the only way in. `context-menu-touch.test.tsx` proves the hold opens nothing through Base UI, because a story cannot sleep and emulation cannot send the native events.
- (negative) full page under the keyboard is proved on a stubbed `visualViewport` and on desktop, not on a device: `issue-00014` kept it, and the iOS focus zoom, until the owner's device run on 2026-12-04, which passed (see the record on 16 px text on touch).

Alternatives considered:

- Block moves in the slash menu — rejected: the slash menu inserts, and a second home for the same command drifts.
- A floating block button beside the caret — rejected: another layer under the iOS callout.
- Suppressing the native selection while the menu is open — rejected: it breaks text selection, the main job of the area. Keeping both paths and hoping the trace explains the clash — rejected.
- A global rule hiding `DropdownMenuShortcut` hints on touch — rejected: it changes menus whose users have keyboards.
- `dvh` for full page — rejected: it ignores the keyboard. Documenting `interactive-widget=resizes-content` alone — rejected: Chromium on Android only.

### Toolbar separators take no room of their own

Context (2026-11-30, closed 2026-12-04): a wrapped toolbar started a line a little in from the edge, because a separator at a line break was hidden but kept its room; giving the room back made React's layout loop (plan-00016 D34).

Decision (plan-00021 D4, 2026-12-03): the separator is the first child of the group it precedes, `position: absolute` in the toolbar's `columnGap` (half of the room plus half the hairline from the group's start edge), and the group is `position: relative`. The `columnGap` is the room the separator and its margins used to take (`unit.x4` plus `stroke.ring1`, 17 px). A group that starts a line hides its separator (`opacity: 0`, `aria-hidden`); `useSeparatorEdges` measures whether the group shares a line with the one before it. That toggles paint only, so the measure cannot move a group and loop, and the scrolling row under 660 px looks the same.

Consequences:

- (positive) a wrapped line starts flush at every width the `Wrapping` story samples, including 670 and 800 px, where the separator and its group landed together at a line start and the old story boxes (600, 680, 760, 860) never broke there.
- (negative) the toolbar's gap is one number for every pair of groups; a group that wants a different gap needs its own margin.

Alternatives considered:

- `display: none` at an edge — rejected: the layout loop above. A zero-width separator — rejected: the flex gap after it still indents the line by one gap. Group borders — rejected: they are drawn at a line start too.

### Popup position stories run at phone width

Context (2026-12-03): Tooltip `Sides`, Popover `Placement`, and PreviewCard `Sides` ran under the `desktop` viewport global, because Base UI 1.9.0 flips a popup that does not fit between its trigger and the viewport edge (`collisionBoundary` defaults to `'clipping-ancestors'`, `collisionAvoidance` to `{ fallbackAxisSide: 'end' }`; mui/base-ui#6167), and a 288 px Popover has no room on either side of a trigger at 390 px. The 390 px overflow gate did not cover them.

Decision (plan-00021 D6, 2026-12-03): `PlacementStage` is a column with `paddingBlock` 160 px and `rowGap` 80 px; the `right` cell sits at the start edge and the `left` cell at the end edge, `:dir(rtl)` swapping them (the sides are physical, so a logical `alignSelf` alone would put an RTL trigger on the wrong edge), and `top` and `bottom` are centred. The three `desktop` globals are gone, and `expectPlacedOn` still fails on a flip. No Base UI prop changes. The four stories (those three and Sheet `Sides`) pass at 390 px in Chromium, WebKit, and Firefox, light and dark.

Consequences:

- (positive) every story of the library runs under the overflow gate; the gate's one exception class is gone.
- (negative) the stage is tall (a column of four cells), and an RTL stage has no story of its own (a temporary `dir=rtl` run passed).

Alternatives considered:

- `collisionAvoidance` `side: 'none'` — rejected: the popup leaves the page. `side: 'shift'` — rejected: the popup lands on the trigger. A `collisionBoundary` — rejected: it only changes what flip measures, and there is no room to gain inside 390 px. Narrower popups — rejected: they shrink what the story shows. A separate phone story — rejected: it leaves the three skipped.

### Storybook 11 and the headless CLI replace the MCP addon

Context (2026-12-02): the owner upgraded every frontend dependency and asked for Storybook 11 (`storybook` and `@storybook/*` 11.0.1, was 10.6.8) with the official agent skills.

Decisions:

- D1: `@storybook/addon-mcp` is removed; agents use the headless CLI that Storybook 11 ships (`storybook tools docs list|show`, `test run`), exposed as `just storybook-tools`. The MCP server needed a running dev server and a WebSocket-facing endpoint; the CLI reads the component manifests locally. `main.ts` keeps `features.componentsManifest` on for `storybook dev` and off for the build.
- D2: the official skills are installed as copies in `.agents/skills/`, pinned in `skills-lock.json`, and the generated `storybook-skills` section of `AGENTS.md` stays so `storybook upgrade` maintains it. Since 2026-12-03 (owner) the copies are git-ignored like the TanStack links: they are upstream's files, `storybook automigrate skills` restores them from the lock, and committing them added churn on every Storybook upgrade. Rejected at first: ignoring them, because no package restores them; the CLI does.
- D3: `typescript` is `npm:@typescript/typescript6@^6.0.2` in the catalog and a `uilibs` devDependency, because Storybook 11's server-side docgen needs `typescript` 5.9 or 6.x and rejects TypeScript 7. Type-checking stays with `tsrs`.
- D4: the story order moved to `storySorts` in `main.ts` (`story-sort-to-main`); the manager's `layout` and `sidebar` keys were already nested, so `set-config-layout` had nothing to move. The Interactions toolbar workaround reads `renderOptions.autoplay` and `currentRender`, both unchanged in 11.0.1.
- D5: `@vitejs/plugin-react` 6.3 accepts `oxc-transform-react` `>=0.152 <0.157`, so the catalog pinned `^0.156.0` (superseded by "Every webapp and uilibs dependency moves to its latest release" below). oxlint 1.96's `typescript/consistent-return` stays on: the eight sites it flagged (the `return setError(...)` and `return resolve()` early-return idiom) were rewritten as a call and a bare `return`, with no disable comment; its three other new findings carry a disable at the site.
- D6: every story file is CSF 4 (`preview.meta()` and `meta.story()`, `definePreview` with the a11y and docs addons, `defineMain`), converted by Storybook's `csf-factories` codemod with relative imports (subpath imports would add an `imports` map and a second alias beside the banned `#/`), then reformatted by oxfmt; `type Story` and the `Meta` and `StoryObj` imports are gone, and `check-docs.ts` reads the `.story(` call. Rejected: a staged migration with CSF 3 and 4 side by side, which two story shapes in one tree would make permanent. Hand fixes: `CategoryBar` is a plain function with its own story, `FileUpload`'s consumer-handler story keeps its second mock at module scope, the table `Playground` needed `Table` to omit the native `align` attribute, as it already omits `border`, because the story-only `align` of the cells clashed with it.

Consequences:

- (positive) agents read component docs and run the stories that a change affects without a dev server or an open port.
- (negative) the Storybook skills are advice written for generic projects; where they differ from `frontend.md` the rules win, and a `storybook upgrade` may rewrite the generated `AGENTS.md` section.

### One UI library workflow runs the stories in three engines

Context (2026-12-03): Firefox ran only nightly, so a Gecko difference reached `main` before CI saw it (the v0.9.0 container queries and two-layer masks were checked in Firefox by hand). WebKit ran on pull requests from a second workflow, `uilibs-webkit.yml`, that fired only when a story, a contract, or the Storybook config changed, so a style change in a component file skipped it. The owner asked for one workflow with steps for Chromium, WebKit, and Gecko, fast and efficient, with informative names.

Decisions:

- D1: `.github/workflows/ci-ui-library.yml` (workflow `CI - UI Library`) is the only uilibs workflow; `uilibs-webkit.yml` is removed. Workflow and job names stay short (owner, 2026-12-03) and every step carries a descriptive name: jobs `Static checks`, `Stories (<engine>, <theme>)` (Chromium, Firefox, WebKit by light and dark, one runner each), and `Unit tests (<engine>)` (the nightly `Stories (React Compiler)` job was removed 2026-12-04).
- D2: every engine runs the stories on every uilibs change, pull request or `main`. Six runners in parallel keep the wall time at the slowest engine (Firefox about 5.5 minutes and WebKit about 4.5 on PR #38's first run), not the sum; Chromium jobs take two to three minutes. Chaining the stories behind the unit job was considered and rejected: it adds the unit job's 1.5 minutes to every green run to save free public-repo minutes on rare red ones.
- D3: `unit` runs in Chromium on pull requests and `main` and in all three engines nightly, through a `fromJSON` matrix on the event (an `include` entry that matches no combination adds a job, so `include` cannot narrow it).
- D4: browsers are cached per engine and Playwright version; Firefox and WebKit run `playwright install-deps` on a cache hit, because the cache holds the browser, not its system libraries. Setup steps are YAML anchors, so the engine steps are written once. Node.js and pnpm come from Vite+ (`voidzero-dev/setup-vp`) through the local composite action `.github/actions/setup-sdk-node` (Node.js 26, pnpm from `packageManager`, the pnpm store cached by the lockfile), replacing `actions/setup-node` and `pnpm/action-setup` (owner, 2026-12-03), as the sibling Go template does.
- D5: the workflow files are named by what they gate, `ci-ui-library.yml` and `ci-rust.yml` (owner, 2026-12-03; were `ci-ui-library.yml` and `ci-rust.yml`); the README badges point at the new names, and earlier runs stay listed under the old workflow entries in the Actions tab.

Consequences:

- (positive) a Gecko or WebKit difference fails the pull request that causes it, whatever file it touches.
- (negative) about twice the runner minutes per uilibs pull request (six story runners instead of two, plus WebKit's apt step); the wall time does not grow.
- (negative) a path-filtered job cannot be a required check, because a check that never starts blocks the merge. (Settled 2026-12-25: the ruleset of `main` requires only `All checks passed` from `.github/workflows/ci-gate.yml`, which always runs and fails when another CI run of the commit did not pass.)
- D6 (owner, 2026-12-03): actions are referenced by major tag (`actions/checkout@v7`, `actions/cache@v6`, `actions/upload-artifact@v7`, `voidzero-dev/setup-vp@v1`, `Swatinem/rust-cache@v2`, `kunobi-ninja/kache-action@v1`, `rvben/rumdl@v0`), each checked against its latest release, instead of a commit SHA. Trade-off: a moved tag runs new code without a diff here; GitHub's first-party tags and the pnpm and kache maintainers are trusted for that.
- D7: the Rust workflow (`CI - Rust`, job `Lint and test`) drops the separate `cargo check` (clippy compiles every target) and sets `CARGO_INCREMENTAL=0`.
- D8 (2026-12-03): setup lives in two local composite actions, `.github/actions/setup-sdk-node` and `.github/actions/setup-sdk-rust`, not one `setup-sdk` with switches. No job needs both stacks today, so a combined action would only add `if:` branches and inputs to turn half of it off; two single-purpose actions read plainly, each triggers only its own workflow through the path filters, and a future job that needs both calls both. `setup-sdk-rust` installs the pinned toolchain (not cached: about half a minute, against close to a gigabyte of cache for the toolchain with its pinned components), restores downloaded crates with `Swatinem/rust-cache@v2` (`cache-targets: false`, so `target/` stays with kache and nothing is stored twice), and sets up kache; both caches save only on the default branch (`save-cache` input). `setup-sdk-node` keeps the pnpm store cache from Vite+ and does not cache `node_modules`, which in a pnpm workspace is links into the store.
- D9 (2026-12-03, owner keeps kache): kache stays the CI compiler cache, and build scripts bypass it (`bypass_crates = ["build_script_build"]` in a kache config the action writes and points `KACHE_CONFIG` at). With saving on (every `main` run), a build script kache had handled (`fs-err`'s) exited 1 without output; a probe with saving forced on failed the same way, and turning off only kache's build-script run cache (`KACHE_BUILD_SCRIPT_CACHE=0`) still failed on a read-only run. With build scripts bypassed, a read-only run passed (94.3 % hit rate) and so did a probe with saving on. A bypassed script compiles and runs as plain Cargo does, which costs seconds. A short-lived switch to `Swatinem/rust-cache` with targets (PR #45) was reverted at the owner's request.
- D11 (2026-12-03, owner): kache's store is S3 when the job carries `KACHE_S3_BUCKET` (from the repository variable or secret, with `KACHE_S3_ACCESS_KEY` and `KACHE_S3_SECRET_KEY` secrets and optional `KACHE_S3_REGION`, `KACHE_S3_ENDPOINT`, `KACHE_S3_PREFIX`), and the GitHub Actions cache otherwise. `setup-sdk-rust` detects it, names the store in the job summary, warns on a bucket without keys, and passes the values to `kache-action`'s `s3-*` inputs (an empty bucket keeps the GitHub cache). The variables are mapped on the setup step only, not the whole job; pull requests from forks get no secrets and fall back to the GitHub cache.
- D10 (2026-12-03): Markdown and MDX get their own workflow, `CI - Markdown` (`ci-markdown.yml`, job `Lint and format check`), with `rvben/rumdl@v0`: `rumdl check` with annotations, then `rumdl fmt --check`, on the same `.rumdl.toml` as `just format-check`. rumdl is pinned to the version the tree is formatted with (0.3.10 since 2026-12-03; the bump reformatted lists in 5 files for MD076), and a bump is its own change: install the version locally, `rumdl fmt .`, then the pin. Storybook docs pages ignore MD051, because their `?path=/docs/…#heading` links point at other pages, and the ship skill's conflict example ignores MD092. Zed (the `rumdl` extension, `rvben/zed-rumdl`, set as the Markdown language server and formatter in `.zed/settings.json`; the extension covers Markdown only, so MDX keeps format on save off) and VS Code (`rvben.rumdl`, installed with `rumdl vscode`, for `[markdown]` and `[mdx]`) format Markdown with rumdl on save; a `rumdl` on `PATH` wins over the Zed extension's own download, so both editors use the pinned version.
- D12 (2026-12-03): a `Cleanup` workflow (`cleanup.yml`, job `Delete stale caches`) deletes Actions caches unused for 14 days every Sunday, and on a manual run takes another threshold or deletes every cache. It throttles to the token's rate limit and retries a rate-limited call; an optional `GH_PAT` secret raises the limit. Workflow runs are not pruned by it.

Rejected:

- Keeping the path-filtered WebKit workflow and adding a Firefox one — rejected: three files, and a component style change still skips the other engines.
- One runner per engine running both themes back to back — rejected: it doubles the wall time of the slowest engine.
- The Playwright container image with every browser preinstalled — rejected: its tag must track the locked Playwright version by hand, and the image pull costs about what the cached install does.

### Every text field holds 16 px on touch, the caret follows the keyboard, and the story groups are flat

Context (2026-12-04): the owner's iPhone run of plan-00021 left two checks open in `issue-00014-portext-touch-device-checks.md`: iOS Safari zooms the page when a focused field computes under 16 px, and full page under the on-screen keyboard. Plan-00020 had set 16 px under `(pointer: coarse)` on the Portext text, the code content, the language search, and base `Input` only; the other text-entry parts were not checked, and nothing would catch the next one. The owner also asked to drop the Data Grid subfolder in Data Components and to rename the Rich Editor group.

Decision (plan-00022 D1, D2, D4, 2026-12-04):

- A global story gate, beside the overflow gate. `focusZoomOffenders` (`src/contracts/focus-zoom.ts`) lists the visible text fields of a story whose size on a touch screen is under 16 px (the `font-size` of a `(pointer: coarse)` rule, else the computed size; a hidden part is skipped), and the preview's `afterEach` fails the story on any (`assertNoFocusZoom`, opt-out `parameters: { focusZoom: 'allowed' }`). The first run flagged 134 stories (67 in each theme), so every part that takes typed text now composes `inputSizes` (moved to `src/styles/control.stylex.ts`) or carries the coarse pair in its own size style: OTPField slots, NumberField, Autocomplete, Combobox and its chips, Textarea, Command's search input, InputPhone. Desktop sizes do not change.
- `useVisualViewport` takes an optional `onResize(height, previous)`, called after it writes the two properties when the height changed (not on the first read or a scroll alone). `PortextEditorBody` passes a callback that dispatches `tr.scrollIntoView()` when the height shrank and the editor has focus, so ProseMirror brings the caret into the frame the keyboard left. The frame sizing is unchanged.
- Data Components lists, flat and in this order: `Data Grid` (the docs page), `DataGrid Playground`, `Basics`, `Columns`, `Editing`, `Footers`, `Infinite`, `Rows`, `States`, `Table`; the Portext group is `Rich Text Editor`. Titles, `storySorts`, `collapsedRoots`, and every `?path=` link follow; story files stay where they were. The docs page kept its title, so its id and the links to it did not change.
- Device run (the owner's iPhone 16, iOS 27, Safari, Storybook served on the Mac's LAN address, 2026-12-04): no zoom on focus in the editor, link field, image dialog, language search, Input, Textarea, Combobox, NumberField, or the data grid cell editor; a long press in the text shows only the native callout; More actions opens the menu, hides the key hints, and Move up moves the block and closes it; in full page opened as a top-level document the tabs and toolbar stay at the top and the caret line and stats footer stay above the keyboard.

Consequences:

- (positive) a new field under 16 px on touch fails its story instead of reaching a phone; a component that must differ says so in the story.
- (negative) the gate reads the stylesheet's coarse rules, not a touch engine, and an own size equal to its parent's counts as inherited (a false pass, never a false failure). The check that a real touch context computes 16 px was done by hand with Playwright's `hasTouch` and `isMobile`.
- (negative) an editor inside an iframe follows that iframe's `visualViewport`, which the keyboard does not shrink: iOS pans the top page instead, so Storybook's manager (every story is an iframe) moves its whole page and the toolbar leaves the screen while the caret stays visible. The hook does what it can in its own document; the host page's panning is the host's. Check full page on a phone from `/iframe.html?...&viewMode=story`.
- (negative) story ids changed (`data-components-data-grid-basics--…` to `data-components-datagrid-basics--…`, `rich-editor-…` to `rich-text-editor-…`); an external bookmark of one breaks.

Alternatives considered:

- A gate over Portext fields only — rejected: a base field in a host zooms the same way. A device run only, without a gate — rejected: the next field regresses silently. `maximum-scale=1` in the viewport meta — rejected: it blocks pinch zoom, an accessibility failure.
- Verifying the keyboard case without a change — rejected: the frame fits, but the line being typed can still sit on its bottom edge. Adjusting the sticky toolbar outside full page — rejected: wider than the issue, and the page scroll already brings the caret up there.
- A manual iOS Simulator run — rejected: a simulated keyboard is weaker evidence than the phone. Automated touch through `idb` or `cua-driver` — rejected: a tool the owner did not approve.

### Every webapp and uilibs dependency moves to its latest release

Context (2026-12-08): the owner asked for every dependency of `packages/webapp` and `packages/uilibs` at its latest release, majors and 0.x minors included, before the uilibs readiness fixes land, so each fix targets the updated APIs (plan-00023 D14).

Decisions:

- D1: the `pnpm-workspace.yaml` catalog and the two `package.json` files move together (`pnpm up --latest --filter webapp --filter uilibs`), with the lockfile. `pnpm outdated --filter webapp --filter uilibs` prints nothing. Notable moves: `@tanstack/react-hotkeys` 0.29.6 to 0.35.0, `@inlang/paraglide-js` 3.2.2 to 3.5.0, `valibot` 1.5.0 to 1.6.0, `@tanstack/react-router` 1.170.46 to 1.171.0, Storybook 11.0.1 to 11.0.3, `oxc-transform-react` 0.156.0 to 0.158.0, `tsrs` 7.1.0-beta.tsrs8 to 7.1.0-rc.1.
- D2: `@tanstack/hotkeys` 0.47 rejects `Shift` with a symbol key, so `help.shortcuts` is `Mod+Shift+[Slash]` and `settings.open` is `Mod+Shift+[Comma]`: the same physical keys the library fell back to before, so the keys users press do not change. An app hotkey's binding may now be a per-platform object; `Shortcut`, `ariaKeyShortcuts`, and `useShortcutText` resolve it with `resolvePlatformHotkey`.
- D3: `oxc-transform-react` 0.158.0 is outside `@vitejs/plugin-react` 6.3.1's optional peer range (`>=0.152.0 <0.157.0`), and 6.3.1 is its latest release, so `pnpm peers check` reports one unmet peer. The webapp build with the React Compiler, the story run in Chromium (both with and without `STORYBOOK_COMPILER=1`), and the E2E run pass on 0.158.0. Move back to `^0.156.0` if a plugin release or a Compiler fault says the range is real. (Ended 2026-12-25: plugin 6.4.0 accepts `<0.165.0`; see the Base UI 1.10 record below.)

Consequences:

- (positive) every later phase of plan-00023 targets the current APIs.
- (negative) one declared peer range is exceeded on purpose (D3) until `@vitejs/plugin-react` widens it.

### The theme boots from the shell, before the first paint

Context (2026-12-08): the app is a client-rendered SPA in a Rust shell, so `ThemeScript` (TanStack `ScriptOnce`) never rendered on the client, the theme was applied in a passive effect after the first paint, and `ThemeProvider` threw outside a `RouterProvider` under the `development` condition (audit-00006 F-02, F-05; plan-00023 D3, D4).

Decisions:

- D1: `uilibs/theme/theme-boot` exports `bootTheme(options)`. It reads the stored theme (the storage adapters of `theme-storage.ts`), checks it against `themes` plus `system` while `enableSystem` (`readStoredTheme`), resolves `system` through `matchMedia`, and writes the root through `writeRootTheme` in `theme-utils.ts`. `ThemeProvider` calls the same `readStoredTheme` and `writeRootTheme`, and the cross-tab handler validates with `isKnownTheme`, so the boot script and the provider cannot drift. `themeDefaults` is the one set of option defaults for both. A stored value that is not a theme falls back to `defaultTheme`; the cookie key was already escaped by `cookieStorageAdapter`.
- D2: the webapp build emits the script. `packages/webapp/scripts/theme-boot.ts` (a Vite plugin, build only) runs a nested Vite build of `app/theme-boot.ts` as an `iife` with the app's StyleX plugin, so `darkThemeClass` is resolved at build time to the hashes the app's stylesheet defines (checked against the built CSS), and emits `apps/server/frontend/theme-boot.js` (about 2 KB). `app/theme-boot.ts` and the root `ThemeProvider` both read `themeConfig` (`app/libraries/theme.ts`), so the shell and the app share the attribute and the default.
- D3: the server inlines the file in the shell head (`spa.rs`, `include_str!`) after `stub/head.html` and before every stylesheet; `build.rs` writes an empty file when the SPA is not built. `ThemeScript`, `theme-script.tsx`, and the runtime `@tanstack/react-router` dependency of `uilibs` are gone (`@tanstack/react-router` stays a devDependency: the Link stories and docs import it).
- D4: no SSR is planned. `isServer` guards stay where they are cheap, and `theming.mdx` says the provider assumes a client-rendered page. `theme-boot.test.tsx` holds the parity (stored light, dark, system under both system preferences, cookie and localStorage, unknown and malformed stored values, a key with regular expression characters) and mounts the provider without a router.

Consequences:

- (positive) a user with `dark` stored gets the dark tokens in the first frame; the provider no longer needs a router; one source writes the theme.
- (negative) a script crosses the package boundary: a future CSP must hash it (audit-00006 F-36); `vite dev` has no boot script, so a dev reload flashes the default theme once; the script is also served as a public file at `/theme-boot.js`; a custom storage adapter has no boot script.

Alternatives considered:

- `useLayoutEffect` in the library: still paints one wrong frame.
- A docs-only correction: leaves the flash and the dev-mode crash.
- Resolving `darkThemeClass` with a Vite SSR server, as the route table does: heavier than a second bundle of a real entry file, and it would not prove the bundle the browser runs.

### Selection states keep a cue in forced colors, reorder motion obeys the reader, and read-only is drawn

Context (2026-12-08): five interactive states vanished under `forced-colors: active` (the highlighted option, the checked Radio dot, a pressed Toggle, a picked Calendar day, the grid's active cell and page button, the FileUpload drag-over), every popup lost its edge because the ring is a shadow, dnd-kit's inline slide and script drop animation ignored `prefers-reduced-motion`, and no style marked a read-only control (audit-00006 F-04, F-20, F-23; plan-00023 D1, D2).

Decisions:

- D1: a state drawn by a fill or a shadow takes a `forced-colors` branch in a system color (`Highlight`, `HighlightText`, `CanvasText`, `GrayText`), nested in the value like any other condition. The shared pieces carry it once: `highlightedItem` (the start-edge bar becomes `Highlight`) and `ring` (the three shadowed elevations draw a 1px `CanvasText` outline, default `none`, because every popup already set `outline: none`).
- D2: a `Highlight` fill under text opts out of the adjustment (`forcedColorAdjust: 'none'`) on Toggle (pressed) and the grid's current page button, because Chromium paints a `Canvas` backplate behind the label of those, and `HighlightText` on `Canvas` is invisible. Calendar's day is exempt without it, so it does not set it. The opt-out also keeps authored colors, so the pressed Toggle zeroes its inset ring shadow and sets its edge to `Highlight`.
- D3: `expectForcedColors(element, properties, pseudo?)` in `src/contracts/motion.ts` is the proof, because a play cannot emulate the media query: it reads the shipped rules (`mediaRules` takes an optional `::before`). `expectHighlightedItem` calls it, so every menu, select, combobox, autocomplete, and command story proves the bar.
- D4: `Sortable` and `Kanban` read `(prefers-reduced-motion: reduce)` through `useMediaQuery` and pass `transition: null` to `useSortable` and `dropAnimation={null}` to `DragOverlay`; a stylesheet rule cannot reach dnd-kit's inline `transition` or its script animation. `extra/_tests_/reorder-motion.test.tsx` stands one media list in for the query and proves both (the slide and `Element.animate`) in both states.
- D5: a read-only control keeps its value and takes `cursor: default` from `controlPress` (Checkbox, Radio, Switch) and `controlBase` (the native `readonly` attribute, or `data-readonly` on a Base UI trigger). No token changes; the look is the cursor.

Consequences:

- (positive) the states and popup edges stay visible in forced colors in light and dark; reduced motion no longer slides items.
- (resolved, `issue-00017`) the Portext slash row now sets `data-plain-highlight`, which keeps the bar in forced colors, and the data grid cell overlay anchors to its cell (the pin geometry no longer emits `position`), so the range perimeter and the anchor ring draw in every mode.
- (negative) a real Windows High Contrast pass stays with roadmap RI-2; the proof here is emulation plus shipped-rule reads.

Alternatives considered:

- A forced-colors border on each popup recipe: one `ring` change covers every popup.
- `HighlightText` without the opt-out: invisible text on the Chromium backplate.
- Reading `matchMedia` in a story play: the play cannot change the media query and the hook caches its list.

### Change callbacks are named onValueChange

Context (2026-12-08): four components named their change callback `onChange` with four shapes (InputPhone a string, FileUpload one object holding `value`, Carousel an index, the Portext language picker an id), while the Base UI wrappers use `onValueChange(value, details)`; `InputPassword` defaulted `autoComplete` to `new-password`, which blocks autofill on a sign-in form; and `useCopy` set the same status text for a second copy, which a live region does not announce (audit-00006 F-35; plan-00023 D10).

Decisions:

- D10: InputPhone, FileUpload, Carousel, and the Portext language picker take `onValueChange(value, details?)`: the value first, any extra data second. FileUpload moves from `{ name, value, event }` to `(files, { name, event })`, and `FileUploadChangeArgs` becomes `FileUploadChangeDetails`. There is no alias for the old name; each caller moved in the same change.
- `PartProps` keeps omitting `'onChange'` on these parts so a leftover `onChange` fails the type check instead of attaching a native listener.
- Calendar keeps `onSelect` (react-day-picker's); `onCountryChange` and `onVisibleChange` keep their names, since they report something other than the value; the Portext editor's `onChange` is outside this change.
- `InputPassword` defaults `autoComplete` to `current-password`; an undefined prop keeps the default.
- `useCopy` clears the status for 100 ms before it repeats the words of a copy that still shows.

Consequences:

- (positive) one name for a change across the library; a sign-in password field offers the saved password.
- (negative) a breaking rename for any outside caller; the library is private and early-stage, so there is none.

Alternatives considered:

- Keeping `onChange` and adding `onValueChange`: two names for one thing, against the no-shim rule.
- Renaming Calendar's `onSelect`: its props pass through to react-day-picker.
- Appending a non-breaking space to a repeated status: a hack that changes the words a reader hears.

### Phone flags load per country and Portext converts a block once per node

Context (2026-12-08): InputPhone imported `react-phone-number-input/flags`, so every page that used the field downloaded all 250 flags (232 KB raw, 50 KB gzip) and the Storybook chunk was 446 KB; `docToPt` walked the whole document on every transaction, 2.1 ms at 5,000 blocks in Chromium on Apple Silicon (6.8 ms in the audit run, four to six times that on a phone), and read every key of the document first (audit-00006 F-17, F-26; plan-00023 phase 9, D8).

Decisions:

- Flags come from `country-flag-icons/string/3x2/<XX>.js`, one module per country, through `import.meta.glob` (`extra/input-phone/phone-flags.ts`). The React flags are one module that holds all 250, so a dynamic import of one still pulls the 229 KB barrel (measured: 258 chunks of 160 bytes that all import it); a string module per flag splits into 257 chunks of 0.2 to 5.4 KB. The markup is the package's own file, set with `dangerouslySetInnerHTML` after the country name is escaped into a `<title>`.
- A row of the country list loads its flag when it scrolls into view (`IntersectionObserver`), so opening the list asks for the rows on screen, not 250 files. The flag box keeps its size until the markup arrives.
- `docToPt` keeps a module `WeakMap<Node, PortextBlock>` for top-level blocks. ProseMirror nodes are immutable and an edit shares the untouched ones, so those blocks are read. A block is stored only when no key was generated for it (a generated key depends on the generator and on every other key of the document), and a hit whose key a sibling took in the meantime is converted again, so a pasted duplicate still gets a new key. The document's stored keys are read on the first generated key, not on every call.
- The map is bounded by the nodes that are alive: it holds no node, the values are plain data, and a node nothing references takes its entry with it, so two editors share nothing but equal nodes, which convert to equal blocks (D8: author content is never kept past its document). The flag map holds at most one string per country.
- Selection-only transactions already skipped the emit (`transaction.docChanged`, `use-portext-view.ts`); the shell still re-renders on them because the toolbar and the floating menus read `state.selection`, so that part of F-26 is not changed.

Consequences:

- (positive) the field's chunk is 257 KB instead of 446 KB (61 KB instead of 106 KB gzip) and a page downloads one flag of about 1 KB; the conversion after a one-block edit is 0.3 ms at 5,000 blocks and 0.05 ms at 1,000.
- (negative) the value `onChange` reports shares the blocks an edit did not touch with the previous value, so a consumer that mutates one corrupts the next (documented, not frozen); the first conversion of a document costs about 40% more (3.2 ms against 2.2 ms at 5,000 blocks) for the cache write; a flag can appear a moment after its row.

Alternatives considered:

- A dynamic import of the React flags per country: no saving, one shared 229 KB chunk.
- Virtualizing the country list: still out of scope (the trigger is a measured jank on a low-end phone).
- Freezing every cached block: would turn a silent corruption into a thrown error, but it changes the value's contract for every consumer, which the plan's "no API change" undo forbids.
- Caching in `textBlockToPt` too: the top-level block is the unit an edit replaces, and a table or callout is converted whole.

### Global CSS paints the body, a solid Button keeps an edge in forced colors, and neutral edges are exempt

Context (2026-12-08): `reset.css` had two rules that sat in `:where()` with a pseudo-element (compiled to `:where(){…}`, never applied) and one that named a custom property nothing defines; `globals.css` sized the body by `100vh` and set no background or text color; a solid or faded Button showed only its text under `forced-colors: active`; the disabled Slider range vanished there; a Calendar range's middle days were 1.07:1 against the page; the Portext frame applied the caller's `style` before its full page frame; PreviewCard was `radius.large` while the other anchored popups are `radius.medium` (audit-00006 F-31, F-34, issue-00018; plan-00023 D1, D6).

Decisions:

- D1: the dead reset rules are deleted (Firefox, Chromium, and WebKit already render `::placeholder` at opacity 1, probed 2026-12-08). The body is `min-height: 100dvh` with `background-color: var(--color-page)` and `color: var(--color-text)`; `pageColorName` in `colors.stylex.ts` is a `defineVars` whose `--` keys give plain CSS a stable name for `backgroundPage` and `foregroundNeutral` (the `fontFamilyName` mechanism), with no new color value and no JavaScript.
- D2: a solid or faded Button spreads `forcedEdge` (transparent, no style, zero width; `ButtonBorder`, solid, 1px under `forced-colors`), so its box is unchanged outside forced colors. A border, not an outline: the outline is the focus ring. Outline and ghost fills are left: an outline has its own edge, a ghost has none by design. `expectForcedColors` reads `buttonborder` as a system color.
- D3: the disabled branch of a forced-colors fill nests inside the media query (`'@media (forced-colors: active)': { default: 'Highlight', '[data-disabled]': 'GrayText' }`): a sibling `[data-disabled]` key out-ranks the media rule, so the disabled Slider range was repainted to the page. The Slider story proves it by reading the disabled range's rules for `GrayText`.
- D4: each middle day of a Calendar range draws a `borderPrimary` edge above and below (3:1 against the page and the Calendar surface in both themes, `contrast.test.ts`), joined to the `Highlight` fill in forced colors. The ends stay solid primary. No token changes.
- D5: the neutral edge of an Alert and an outline Badge (`borderNeutralFaded`, 1.20:1 in light) stays and is exempt from 3:1: neither is a control or a state a user must find, and the text inside is 4.5:1. `contrast.test.ts` states why neutral is not in its role list and pins the Alert's text on its surface; `design-system.mdx` records the exemption.
- D6: the Portext frame composes `style` last; PreviewCard is `radius.medium`; `hitSize`, `minTarget`, and `measureControl` are no longer exported (their only users are in their own files); one `highlightedOption`/`highlightedIndex` pair in `contracts/overlay.ts` replaces eight story finders; `live` reads `DndLiveRegion` for the two data grid stories and Sortable and Kanban; `otp-field` and `file-upload` reuse `visuallyHidden.root` (the OTP label's `margin: -1` pushed past the page edge in RTL, the shared recipe does not).

Consequences:

- (positive) a bare page and the overscroll area follow the theme; every solid and faded Button, and a disabled Slider, stay visible in forced colors; a range's body is a 3:1 cue.
- (negative) the first two reset rules still list `*::before` and `*::after` inside `:where()`, which the parser drops (pseudo-elements pick up `box-sizing` from `globals.css` and no border reset); a real Windows High Contrast pass stays with roadmap RI-2.
- (resolved) the Slider `size` shipped with `plan-00024` (see "Slider size" under the control sizes); the light Calendar has no surface of its own and stays unframed by the owner's decision (`issue-00018`, `wontfix`).

Alternatives considered:

- An `outline` for the Button edge: it is the focus ring's property, so the fill would replace one with the other.
- A permanent 1px border on every solid and faded Button: it changes the box in every mode for a forced-colors cue.
- Holding the neutral Alert edge to 3:1 with `borderControl`: it would turn a quiet notice into a boxed control look for a part that identifies nothing.
- Raising the middle day fill until it reaches 3:1: a heavy band that fights the label and the solid ends.

### A row status has text, a drag style outlives pinning, code stays left to right, and the docs check reads accessibility

Context (2026-12-08): a data grid row marked `new`, `dirty`, or `deleted` showed its state only as a tint, and the deleted row's text fell to 4.2:1 under its 0.6 opacity; the dynamic `pinning` style set `transform` and `zIndex` to `null` for an unpinned cell, listed after the drag style, so a dragged column lost its transform and layer; code blocks (the viewer's `pre`, the editor's CodeMirror) took the page's `rtl`, so a right to left page mirrored the code; the InputPhone country list was a `dialog` with no name, which no story had opened; 25 of 78 component pages had no `## Accessibility` section, 17 of them with a naming or announcement note in Caveats; the notifications list in the webapp was a named-nothing tab stop (audit-00006 F-14, F-15, F-18, F-32, F-33, issue-00018; plan-00023 D1, D11).

Decisions:

- D1: `labels.rowNew`, `labels.rowDirty`, and `labels.rowDeleted` (English `New`, `Edited`, `Deleted`) are hidden text in the first cell of a row `getRowStatus` marks, once per row, mirroring `labels.cellDirty` and `labels.cellInvalid`. The deleted row is dimmed to 0.7 opacity, which holds 4.5:1 on the light page.
- D2: the dynamic `pinning` style carries only geometry (insets, width, `contain`, `backgroundClip`). `position`, `transform`, and `zIndex` of a pinned cell are the static `pinnedSticky`, which is listed after the drag style as before, so a pinned cell still wins over a drag and an unpinned one keeps the drag's `transform` and layer. `getPinningStyles` keeps its public return shape. A row drag never reached this style (it sits on the `tr`), checked in the `Draggable rows, end pinned column` story.
- D3: a code block reads left to right whatever the page does: `prose.codeBlock` sets `direction: ltr`, and the CodeMirror `codeTheme` of the code block, the snippet, and the Output view sets it on the editor root. The markdown source view follows the page, because it holds prose.
- D4: `scripts/check-docs.ts` reads accessibility from the page: a `Key` table or a naming or announcement note in Caveats with no `## Accessibility` section fails, a section with keys and no `Keyboard` story fails, and a folder that draws a popup (its own `PopupShell`, or an import of a base component that does) with no `Open` story fails. The data grid is the one `known` exception (a table whose popups are the base components'). Pages with nothing to say about names, roles, or announcements (Card, Container, Empty, Hidden, Label, Text, ThemeScope, AspectRatio) keep no section.
- D5: the InputPhone country popup is named by `labels.selectCountry(name)`, as the button that opens it (the `Open` story failed axe with `aria-dialog-name`); the Calendar month list has an `Open` story. The webapp notifications list is `aria-labelledby` the popover heading, a `region` while it overflows, with no new message.
- D6: `scripts/rebrand.ts` takes an optional folder (`rebrand <hue> <dir>`) so `rebrand.test.ts` can run it over a fixture, and CI runs that test beside the docs checker's.

Consequences:

- (positive) a screen reader hears a row's status; a dragged column moves beside a pinned one; Arabic pages keep code readable; the gate that failed on an unnamed popup now runs for every folder that opens one; `getPinningStyles` consumers lose nothing.
- (negative) `transform: translateZ(0)` and the pinned layer are written twice (`getPinningStyles` for a consumer's own cells, `pinnedSticky` for the library's), so a change to one needs the other; a row marked in a grid that virtualizes its columns loses the row text when its first cell scrolls out of the window.

Alternatives considered:

- Dropping `transform` and `zIndex` from `getPinningStyles`: a public helper with a unit test, and a consumer's own pinned cell would lose its layer.
- Putting the row text in a `tr` attribute or a column: a `tr` cannot hold text, and a column changes the grid's shape.
- Enforcing a section on every page: Card, Stack, and similar pages have nothing to say, so a rule that needs a filler section teaches nothing.

### Fonts are self-hosted and budgeted, and the size check and the update bot run in CI

Context (2026-12-08): the page preloaded the full Allo face (946,988 B, 6.4 times the gzipped entry JS, with an unused roundness axis) plus nine oblique faces, the Arabic face came from jsDelivr on a floating tag while `fontface.css` claimed fonts were self-hosted, fonts were not counted by `entry-size.mjs`, no workflow built the webapp or ran `just size` (the entry sat at 97 to 98% of every limit), `minimumReleaseAge` was `0`, and no update bot ran (audit-00006 F-03, F-12, F-13, F-29; plan-00023 D5, D13, D15).

Decisions:

- D5: the page loads `allo-font/friendly` (same family name, 384,604 B, no `ROND` axis). The obliques stay as `@font-face` rules, so the browser fetches one only when italic text is on the page. The Arabic face is bundled from `@fontsource-variable/noto-sans-arabic` (OFL 1.1, no dependencies), so the built CSS names no CDN and a strict `font-src 'self'` holds. The preload key in `spa.rs` and the stub manifest key in `build.rs` follow the file.
- D5: `packages/webapp/scripts/entry-size.mjs` counts the preloaded fonts, reading the list from `preload_fonts` in `spa.rs` so the two cannot drift (415.1 KB against 457 KB: Allo friendly 384.6 plus Reddit Mono latin 30.5, plus about 10%).
- D15: the entry CSS limits rose to 74.4 KB raw and 20.4 KB gzip (measured 67.6 and 18.5, plus about 10%); a limit is raised on purpose with the reason in the commit.
- D13: `.github/workflows/ci-webapp.yml` runs `pnpm --filter webapp build` and `size` on every change to the webapp, `uilibs`, or `plugins` (a new file: no workflow built the webapp before). `minimumReleaseAge` is deleted, so pnpm's one-day default applies (a lockfile entry younger than a day cannot be installed until it ages). `.github/dependabot.yml` covers npm, cargo, and the workflows. `@dnd-kit` stays and is watched through roadmap RI-7 (the unlock is an advisory or a React break). `country-flag-icons` stays in `dependencies`: InputPhone reads its files through Vite at the consumer's build.
- Not done: a fonttools subset pipeline.

Consequences:

- (positive) a first visit downloads about 560 KB less font; a font or CSS regression fails CI; every face is self-hosted.
- (negative) a lockfile written from a release published within the day fails `pnpm install --frozen-lockfile` until it ages; the entry JS limits (480 KB raw, 152 KB gzip) are unchanged and still have little headroom.

Alternatives considered:

- A fonttools subset pipeline: a new build tool, more than the plan needed.
- Committing a subset Arabic file: a binary to maintain by hand.
- Keeping `minimumReleaseAge: 0`: an install takes a package published minutes ago.

### The target is WCAG 2.2 AA in four browsers, and the token policy follows it

Context (2026-12-08): the audit could not say which standard or which browsers a finding is measured against, and token values (a warning that read as the primary hue, 1.2:1 track and outline edges, an unthemed dark scrim) had no policy (audit-00006 F-09, F-10, F-11, F-34; plan-00023 D1, D6, D12).

Decisions:

- D1: the target is WCAG 2.2 AA. Reduced-motion reorder (an AAA criterion) is fixed anyway because the fix is cheap; disabled text (2.61:1 in dark) stays as it is, because WCAG exempts inactive controls; a neutral Alert and an outline Badge edge (1.2:1) are dividers, not controls, so they are exempt from 3:1 (the text inside is 4.5:1).
- D6: the light `foregroundWarning` keeps an OKLab distance of at least 10 (ΔE times 100) from `foregroundPrimary` and 4.5:1 on the page (it is `oklch(0.5 0.105 95)`, 11.1); the light `borderWarning` is `oklch(0.65 0.14 78)`, 3:1 on the page and its faded fill; an outline Button, an outline Toggle, and the data grid checkbox take `borderControl`; the Progress, Meter, and Slider tracks draw a `borderControl` hairline instead of a darker fill, so the fill still reads against the track; Badge `highlighted` composes the `background*Highlighted` tokens; the dark `scrim` is its own value (0.7 black). `contrast.test.ts` pairs every `border<Role>` with the page and its faded fill, and every track with the page, and fails a warning that drifts under the distance.
- D12: supported browsers are the four Playwright projects, latest stable (Chromium, Firefox, Safari, Mobile Safari). Supported assistive technology follows roadmap RI-1 (VoiceOver with Safari, NVDA with Firefox); a real screen reader, Windows High Contrast, and device pass stay parked there (RI-1 to RI-3), and a `browserslist` stays parked as RI-6.

Consequences:

- (positive) a finding has a bar to be measured against, and a token change has a test that fails first.
- (negative) the dark warning is still 7.9 from primary (D6 names only the light token); emulated forced colors is the proof until the real OS pass.

Alternatives considered:

- WCAG 2.1 AA: it misses the 2.2 target-size and focus-appearance checks the library already meets.
- Leaving tracks and outlines quiet: it contradicts 1.4.11.
- Darkening the track fill instead of a hairline: the primary fill would stop reading against it.

### Every response sends security headers and the app document an enforced Content-Security-Policy

Context (2026-12-11): the server sent no security headers and no policy (audit-00006 F-36, `issue-00019`); the owner asked to act before the first deploy instead of waiting for it (plan-00025).

Decisions:

- D1: one axum middleware in `apps/server` (`transport/security.rs`, the outermost layer) sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, and usb off), and `Cross-Origin-Opener-Policy: same-origin` on every response. `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`) goes out only when `serve --base-url` is `https://`; the flag was parsed and ignored before, and no environment variable was added.
- D2: the policy is enforced on the embedded SPA document only. Vite's dev document (inline module scripts, an HMR socket) and the dev-only `/storybook` mount send none; assets and the API rely on `nosniff`.
- D3: `default-src 'self'; script-src 'self' 'sha256-<theme boot>'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self'; connect-src 'self'; frame-src` the five Portext embed hosts (`www.youtube.com`, `player.vimeo.com`, `platform.twitter.com`, `codepen.io`, `www.figma.com`)`; media-src 'self' https: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. The plan listed only YouTube and Vimeo; `embed.ts` builds frames for all five, so all five are allowed.
- D4: the webapp build computes the hash of the inline theme boot script (`scripts/theme-boot.ts`, Node `crypto`) and writes `theme-boot.sha256` beside `theme-boot.js`; `spa.rs` `include_str!`s it and `build.rs` writes the hash of an empty script when the SPA is not built (and stops on a real script with no hash). No crate or package was added; a Rust test carries its own SHA-256, checks it against known vectors, hashes the inlined script, and compares it with the header and the file.
- D5: `vixum` stays generic: `Vixum::document_header(name, value)` adds a header to every document it renders (not to assets), and `apps/server` builds the policy and passes it in.

Consequences:

- (positive) a script injected into a page does not run; the page cannot be framed, and a source the app does not need is closed. `packages/e2e/screens/security/csp.spec.ts` fails a build on any violation in Chromium, Firefox, and WebKit, so a new font, host, or inline script is caught by the sweep, not a user.
- (negative) `style-src 'unsafe-inline'` stays: StyleX writes dynamic values as inline `style` attributes, which a nonce cannot cover, so a per-request style nonce would still need `style-src-attr 'unsafe-inline'`; style injection is the lower-risk class. The sandboxed snippet frame (`srcdoc`) inherits the policy and its inline scripts do not run (verified in Chromium); no route renders a snippet yet, and one that does needs the frame served from a path with its own policy. The theme boot script cannot change without a rebuild of the server, which `include_str!` already forces. `Permissions-Policy` lists features by name, so a new browser feature is not covered until it is added.

Alternatives considered:

- Report-only first: no reporting endpoint exists, and the end-to-end sweep is the safety net.
- A per-request nonce and `'strict-dynamic'`: the document is static apart from the head, the one inline script is hashable, and a nonce would not cover inline `style` attributes.
- `tower-http`'s `set-header` feature: the headers are fixed data and HSTS depends on a runtime flag, so one small middleware is shorter than a layer per header and adds no feature.
- A Rust SHA-256 crate for the hash: a new dependency; the build already runs Node.
- `X-Frame-Options` (superseded by `frame-ancestors`) and `X-XSS-Protection` (obsolete).

### Base UI 1.10 brings a Password Field, a Listbox, a filterable Select, and instant popups

Context (2026-12-25): the owner asked to replace the hand-written `InputPassword` with Base UI's Password Field, to adopt the rest of Base UI 1.10.0, and to update every JavaScript and Rust dependency (plan-00026). Base UI ships the new parts as previews: `PasswordFieldPreview`, `ListboxPreview`, and the filter parts of `Select`.

Decisions:

- D1, D2: dependencies moved before the components, Rust and JavaScript in separate commits, to what `cargo upgrade` and `pnpm outdated -r` reported that day; pnpm's one-day release age stayed in force. The Rust toolchain moved to 1.101.0 at the owner's request. `@vitejs/plugin-react` 6.4.0 accepts `oxc-transform-react` below 0.165, so `pnpm peers check` is clean again.
- D3: the control is `PasswordField` in `base/password-field`, and `InputPassword` is removed with no alias. The webapp's form wrapper has the same name, so `form-fields.tsx` imports the control as `PasswordInput`.
- D4: `PasswordField` is one component, not five parts: every use is the same assembly. `showIcon`, `hideIcon`, `toggleVariant`, and `toggleSize` are gone because nothing used them.
- D5: a filterable list takes its search field through `SelectContent` `input` and its no-match text through `empty`. The list, not the popup, scrolls there, and the scroll arrows are left out. The listbox is named by the search field: Base UI names it only from a `Field` label, so a standalone Select would have an anonymous listbox (axe `aria-input-field-name`).
- D6: a filterable Select and Combobox both stay: Select shows its value on a button, Combobox is a field the user types into. `InputPhone` stays on Combobox.
- D7: `Listbox` has no consumer yet and no `size`, like the items of Select and Combobox.
- D8: `popupFx.fade` has a zero duration under `[data-instant]`, so every popup on `PopupShell` opened or dismissed from the keyboard, and a tooltip that follows another, appears and leaves at once.
- D9: only files in `src/base/` import a preview API.

Consequences:

- (positive) submitting a form hides a revealed password, `autocomplete` is `off` while it shows, and a press on the toggle keeps the caret in the input.
- (negative) a preview API may change in a minor release of Base UI; D9 keeps the change in one folder.

Alternatives considered:

- Keeping the name `InputPassword` in `base`: every other wrapper there carries Base UI's name.
- Exporting `SelectList` for callers to assemble the popup: each would own the scroll and the list styles.
- Obeying `data-instant` only in Select, Combobox, and Autocomplete: the same key would animate a menu and not a select.
