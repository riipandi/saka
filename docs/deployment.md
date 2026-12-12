# Deployment Guide

TODO: Write the rest of the deployment guide.

## Security headers

Every response carries these headers:

| Header | Value |
| --- | --- |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |

`Strict-Transport-Security: max-age=31536000; includeSubDomains` is sent only when the server knows it is public over HTTPS. Start it with `--base-url https://your-host` (a TLS-terminating proxy in front of the server does not tell it). With an `http://` base URL, or none, the header is left out, so a development machine never pins `localhost` to HTTPS for a year.

## Content-Security-Policy

The app page (the HTML document, including the not-found page) carries an enforced policy. Assets, `/api`, `/rpc`, and `/healthz` do not need one. It allows:

- Scripts from the app's own origin, plus the one small inline script that sets the theme before the first paint. That script is allowed by its hash, which the build computes, so a rebuild keeps it in step. Nothing else inline runs, and `eval` is off.
- Styles from the app's own origin and inline styles, because the component library writes some values as inline `style` attributes.
- Fonts and connections (API calls) from the app's own origin only.
- Images from the app's origin and any HTTPS host, plus `data:` and `blob:` for inlined and previewed images.
- Frames from YouTube, Vimeo, X (`platform.twitter.com`), CodePen, and Figma, the hosts the rich text editor embeds.
- No plugins, no framing of the app by other sites, and forms that submit only to the app itself.

A page that needs another source is not blocked silently: the browser reports it in its console and the end-to-end check (`just e2e-test`) fails. To allow a source, add it to the matching directive in `content_security_policy` in `apps/server/src/transport/security.rs` and say why in the commit. The development server (`just dev`) and the `/storybook` pages send no policy, because Vite and Storybook need inline scripts.

The sandboxed frame of a rich text snippet that runs its own JavaScript inherits this policy, so its inline scripts do not run. No page renders one yet; a page that does needs a policy of its own for that frame.
