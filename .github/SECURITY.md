# Security Policy

## Supported versions

Saka is a project template: a generated project starts from the release it was generated from and is maintained by its owner from there. Security fixes land in the latest release only.

## Reporting a vulnerability

Please do not open a public issue. Report it privately through GitHub's [private vulnerability reporting][report] (the "Report a vulnerability" button on the Security tab).

Include what is affected (the server, the webapp, the component library, or the generated project), the version or commit, and the steps or a proof of concept. Once the report is confirmed, the fix is developed in a private fork and published with a [GitHub Security Advisory][advisories] that credits you, unless you prefer otherwise.

The default credentials in `container/` and `.env.example` are for local development only and are not vulnerabilities in themselves.

[report]: https://github.com/riipandi/saka/security/advisories/new
[advisories]: https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/about-repository-security-advisories
