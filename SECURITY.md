# Security Policy

## Supported versions

Only the latest version deployed at
[chesswise.netlify.app](https://chesswise.netlify.app), which is built from the `main` branch,
gets security fixes.

| Version | Supported |
| ------- | --------- |
| 2.x     | Yes       |
| 1.x     | No        |

## What's in scope

ChessWise is a static site with no backend, no accounts, and no server-side data. Your data
stays in your browser's `localStorage`. Issues we care about include:

- Cross-site scripting (XSS), for example through crafted PGN, FEN, or URL parameters
- Weaknesses in the Content Security Policy or other headers in `netlify.toml`
- Anything that causes ChessWise to send data off the device
- Vulnerable dependencies that can actually be exploited in the shipped app

## Reporting a vulnerability

Please **don't** open a public issue with exploit details.

Use GitHub's
[private vulnerability reporting](https://github.com/saahasp/chesswise/security/advisories/new)
(the "Report a vulnerability" button under the repository's **Security** tab). Include:

- A description of the issue and its impact
- Steps to reproduce it, or a proof of concept
- The browser and OS you tested on

We're a small volunteer team, but we aim to acknowledge reports within a week and to fix
confirmed issues as quickly as we can. We'll credit you in the release notes unless you'd
rather we didn't.
