# Security Policy

## Supported versions

| Version      | Supported |
| ------------ | --------- |
| 1.x (latest) | ✅        |
| < 1.0        | ❌        |

Only the latest release in the `1.x` line receives security fixes.

## Reporting a vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Use GitHub's private vulnerability reporting:

1. Go to the [Security tab](https://github.com/mahekkumar-collab/repodoctor/security) of this repository.
2. Click **Report a vulnerability**.
3. Describe the issue, the affected version, and a minimal reproduction (a small repository layout or command is ideal).

If you cannot use GitHub advisories, open a minimal public issue that only asks the maintainer to contact you, **without** disclosing technical details.

### What to expect

- Acknowledgment of your report within **48 hours**.
- An initial assessment (severity, affected versions, next steps) within **5 business days**.
- Fixes are released as a patch on the `1.x` line and documented in the GitHub security advisory and CHANGELOG.

This is a volunteer-maintained project, so timelines are best-effort. Please give the maintainer a reasonable opportunity to release a fix before disclosing the issue publicly.

## Scope

This policy covers the `repodoctor` package and repository code, including:

- the CLI and programmatic API,
- the GitHub Action definition (`action.yml`),
- the release and CI workflows.

It does **not** cover vulnerabilities in third-party dependencies — report those to the upstream project (or let Dependabot open a PR here) — nor issues in repositories that `repodoctor` is used to audit.

Relevant classes of issues include command injection or argument injection through scanned repository paths/content, denial of service from malicious file trees (e.g., unbounded scanning, symlink loops), unexpected network access, or any behavior that writes outside the requested output path.

## Safe harbor

We consider security research and vulnerability disclosure conducted in good faith under this policy to be authorized. We will not pursue legal action or ask platforms to remove reports for research that:

- stays within your own repositories or test environments,
- avoids privacy violations, data destruction, and service disruption,
- gives the maintainers a reasonable chance to fix the issue before public disclosure.

## Hardening notes

- `repodoctor` never executes code from the repository being audited.
- It makes no network requests.
- Scanning skips symlinks, ignored directories, and binary files; file count and depth are capped.
- Reports written with `--output` never contain terminal escape sequences.
