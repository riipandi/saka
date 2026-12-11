# 🦀 The foundation for what's next

[![(Rust)](https://img.shields.io/badge/rust-v1.100-orange.svg?logo=rust)](https://www.rust-lang.org/)
[![Release SemVer](https://img.shields.io/github/v/release/riipandi/saka?logo=docker)](https://github.com/riipandi/saka/releases)
[![CI Rust](https://github.com/riipandi/saka/actions/workflows/ci-rust.yml/badge.svg)](https://github.com/riipandi/saka/actions/workflows/ci-rust.yml)
[![CI UI Library](https://github.com/riipandi/saka/actions/workflows/ci-ui-library.yml/badge.svg)](https://github.com/riipandi/saka/actions/workflows/ci-ui-library.yml)
[![Contributing](https://img.shields.io/badge/Contributions-welcome-gray.svg)](https://github.com/riipandi/saka/graphs/contributors)

---

A full-stack monolith starter template for building applications with Rust, React, TypeScript, Vite, and SQLite.

> [!NOTE]
> This is a personal-use template that may contain bugs. Breaking changes are possible, please review the release notes carefully.
> This template is designed for [cargo-generate](https://cargo-generate.github.io/cargo-generate/); consult the documentation to begin.

## Quick Start

You will need `Rust >=1.100`, `Docker >= 29.0`, and `Docker Compose >= 5.6` installed on your machine.

### Create New Project

Install [`cargo-generate`](https://crates.io/crates/cargo-generate) sub-command then execute:

```sh
cargo generate riipandi/saka -b main -n myapp-name
```

> Don't forget to change `myapp-name` with your real application name.

### Up and Running

1. Install the required toolchain & SDK: [Rust][install-rust], [Node.js][nodejs] with [pnpm][pnpm], [Docker][docker], and [just][just].
2. Create `.env` file or copy from `.env.example`, then configure required variables.
3. Generate the application secret keys: `just run generate:keys`
4. Run project in development mode: `just dev`

Type `just` on your terminal to see available tasks.

## Docker Container

### Development Services

```sh
# Start the development services (Postgres, Redis, S3, Mailpit, ClickStack)
just compose-up

# Stop the development services
just compose-down
```

### Build Container

```sh
just docker-build
```

### List Docker Image

```sh
just docker-images
```

### Testing Container

```sh
just docker-run
```

### Push Images

Sign in to container registry:

```sh
echo $REGISTRY_TOKEN | docker login REGISTRY_URL --username YOUR_USERNAME --password-stdin
```

Replace `REGISTRY_URL` with your container registry, ie: `ghcr.io` or `docker.io`

Push docker image:

```sh
docker push REGISTRY/ORG/saka:latest
```

## Deployment

Read [docs/deployment.md](./docs/deployment.md) for detailed documentation.

## Documentation

- [docs/](./docs/index.md): the product, the design, the command line, and deployment.
- [docs/product.md](./docs/product.md): what the template is for and who it serves.
- [docs/design.md](./docs/design.md): the look of the interface; every token is on the Design System page in Storybook (`just storybook`).
- [CHANGELOG.md](./CHANGELOG.md): what changed in each release.

## Contributions

Welcome, and thank you for your interest in contributing to this project! There are many ways in which you can contribute,
beyond writing code. You can read this repository’s [Contributing Guidelines](./CONTRIBUTING.md) to learn how to contribute.

## License

Licensed under either of [Apache License 2.0][license-apache] or [MIT license][license-mit] at your option.

> Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project by you,
> as defined in the Apache-2.0 license, shall be dual licensed as above, without any additional terms or conditions.

Copyrights in this project are retained by their contributors.

See the [LICENSE-APACHE](./LICENSE-APACHE) and [LICENSE-MIT](./LICENSE-MIT) files for more information.

---

<sub>🤫 Psst! If you like my work you can support me via [GitHub sponsors](https://github.com/sponsors/riipandi).</sub>

[![CreatorBadge](https://badgen.net/badge/icon/Aris%20Ripandi?label=Made+by&color=black&labelColor=black)](https://x.com/intent/follow?screen_name=riipandi)

<!-- References -->

[docker]: https://docs.docker.com/engine/install/
[install-rust]: https://www.rust-lang.org/tools/install
[just]: https://just.systems/man/en/
[license-apache]: https://www.tldrlegal.com/license/apache-license-2-0-apache-2-0
[license-mit]: https://www.tldrlegal.com/license/mit-license
[nodejs]: https://nodejs.org/en/download
[pnpm]: https://pnpm.io/installation
