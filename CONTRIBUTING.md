# Contributing Guide

When contributing to this repository, please first discuss the change you wish to make via issue, email,
or any other method with the owners of this repository before making any changes. This way we can guide
you through the process and give feedback.

## Pull Request Process

You can contribute changes to this repo by opening a pull request:

1. After forking this repository to your Git account, make the proposed changes on your forked branch.
2. Run the checks locally (see [Quick Start](#quick-start)).
3. Commit your changes and push them to your forked repository.
4. Navigate to the main project repository and select the _Pull Requests_ tab.
5. Click the _New pull request_ button, then select the option "Compare across forks"
6. Leave the base branch set to main. Set the compare branch to your forked branch, and open the pull request.
7. Once your pull request is created, ensure that all checks have passed and that your branch has no conflicts with the base branch. If there are any issues, resolve these changes in your local repository, and then commit and push them to git.
8. Similarly, respond to any reviewer comments or requests for changes by making edits to your local repository and pushing them to Git.
9. Once the pull request has been reviewed, those with write access to the branch will be able to merge your changes into the project repository.

If you need more information on the steps to create a pull request, you can find a detailed walkthrough in the [GitHub documentation][pull-requests-docs].

## Quick Start

You need Rust 1.100, Node.js with pnpm 12, Docker, [just](https://just.systems), and [rumdl](https://github.com/rvben/rumdl) 0.3.10 for Markdown (`cargo install rumdl --version 0.3.10 --locked`). Editors format Markdown with it on save: in VS Code run `rumdl vscode` to install the extension, and in Zed install the `rumdl` extension from the Extensions panel. Type `just` to list every task.

```sh
pnpm install
pnpm --filter e2e install-browsers   # Chromium for the browser tests, once per machine
just compose-up                      # Postgres, Redis, S3, Mailpit, and ClickStack
just dev                             # the server on http://127.0.0.1:3000 with Vite behind it
just storybook                       # the component library on http://localhost:6006
```

To check a story on a phone, serve Storybook on your computer's network address and open it from the phone on the same network: `pnpm --filter uilibs storybook --host <your-lan-ip>`, then `http://<your-lan-ip>:6006`. `just storybook` listens on `127.0.0.1` only. Inside Storybook the story runs in an iframe, which iOS pans differently from a page; to see a full screen editor with the keyboard up, open the story on its own at `/iframe.html?id=<story-id>&viewMode=story`.

Before you open a pull request:

- Work on a branch, never on `main`.
- Run `just verify` (format, check, lint, Rust tests). For changes under `packages/`, also run `just typecheck`, and `just test-ui` and `just check-ui-docs` for the component library or `just test-web` for the app.
- Add or update tests for the behavior you change.
- Build UI from the components in Storybook, and style it with the design tokens, never a literal value. The Design System page in Storybook lists them; look at a change in light and dark mode.
- Update the docs the change touches (`docs/design.md` and the Storybook pages for a token or a component's look), and add an entry under `[Unreleased]` in `CHANGELOG.md`.
- Write commit messages as `type(scope): what changed`, for example `fix(uilibs): keep the focus ring inside a clipped popup`.

Report a security problem privately, as [SECURITY.md](.github/SECURITY.md) describes, never in a public issue.

AI agents follow `AGENTS.md` and the documents in `.agents/docs/`.

<!-- References -->

[pull-requests-docs]: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork
