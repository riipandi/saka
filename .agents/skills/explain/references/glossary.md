# Glossary

Terms as this project uses them, for explaining them to a person. The file named in the last column is the authority; when it disagrees with this list, it wins.

## Product and server

| Term | Meaning here | Defined in |
| --- | --- | --- |
| Saka | This template: a Rust server and a React app in one repository and one binary | `docs/product.md` |
| Monolith | One deployable binary that holds the server, its CLI, and the built webapp | `docs/product.md` |
| `cargo-generate` | The tool that creates a new project from this template | `README.md` |
| Composition root | `apps/server`, the one place that wires the parts together | `.agents/docs/backend.md` |
| Framework crate | A library in `crates/` with no knowledge of the business domain | `crates/AGENTS.md` |
| Module | A domain area as its own crate, switched on by a Cargo feature (check whether any exists yet) | `.agents/docs/backend.md` |
| Migration set | The migrations of one owner, tracked in its own schema and version table | `.agents/docs/backend.md` |
| Connect | The RPC protocol the webapp is meant to call, on `/rpc`, with protobuf contracts in `api/connect/` | `.agents/docs/backend.md` |
| REST | The `/api` routes, for external callers such as webhooks and OAuth | `.agents/docs/backend.md` |
| vixum | The crate and Vite plugin that render the app's HTML document from Rust; they live in their own repository | `.agents/docs/backend.md` |
| Document shell | The HTML around the app, built by the server; the webapp has no `index.html` | `.agents/docs/backend.md` |
| Route table | The list of webapp routes the server reads to answer 404 for an unknown page | `.agents/docs/backend.md` |
| Stub build | A server compiled before the webapp is built, with placeholder assets | `.agents/docs/backend.md` |

## Frontend

| Term | Meaning here | Defined in |
| --- | --- | --- |
| SPA, webapp | `packages/webapp`, the React app rendered in the browser | `.agents/docs/frontend.md` |
| `uilibs` | `packages/uilibs`, the shared component library | `components.mdx` in Storybook |
| StyleX | The styling system: styles written in TypeScript and compiled to CSS | `styling.mdx` in Storybook |
| Base UI | The unstyled component primitives under `uilibs` | `docs/product.md` |
| Token | A named design value (color, space, radius) used instead of a literal one | `design-system.mdx` in Storybook |
| Portext | The rich text editor and viewer in `packages/uilibs/src/portext` | `.agents/docs/shape.md` |
| Paraglide | The translation tool of the webapp | `.agents/docs/frontend.md` |
| Formisch, Valibot | The form library and the schema validator of the webapp | `.agents/docs/architecture.md` |
| Entry budget | The size limit for what the webapp loads first | `.agents/docs/shape.md` |
| Theme boot | The small script that sets light or dark before the first paint | `.agents/docs/backend.md` |
| Story | One rendered example of a component in Storybook, also run as a test | `.agents/docs/frontend.md` |

## How the work is run

| Term | Meaning here | Defined in |
| --- | --- | --- |
| Recipe | A command run through `just` | `.agents/docs/shape.md` |
| Gate | A check that must pass before work is merged, such as `just verify` | `.agents/docs/shape.md` |
| Human docs, agent docs | `README.md`, `docs/`, and Storybook for people; `.agents/docs/` and `AGENTS.md` for coding agents | `.agents/docs/index.md` |
| Ledger | The numbered plans, issues, audits, handovers, and roadmap entries in `.agents/docs/` | `.agents/docs/index.md` |
| Plan | An agreed piece of work in phases, started only on the owner's word | `.agents/docs/index.md` |
| Decision record | A choice with its reason and the rejected alternatives | `.agents/docs/architecture.md` |
| Skill | A procedure an agent follows for one kind of task, in `.agents/skills/` | `AGENTS.md` |
