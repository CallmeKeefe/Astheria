# Security Policy

Astheria is an early-stage project. Please report suspected security vulnerabilities responsibly.

## Supported versions

There is no formal release or long-term support policy yet. For security-sensitive testing, use the latest development state and avoid assuming that older commits receive security fixes.

## Reporting a vulnerability

**Do not publish exploitable vulnerability details in a public issue or pull request.**

If GitHub private vulnerability reporting is enabled for this repository, use the repository's **Security** tab and choose **Report a vulnerability**.

If private reporting is unavailable, contact the maintainer through the [project maintainer's GitHub profile](https://github.com/CallmeKeefe) and request a private reporting channel. Do not post secrets, exploit steps, private user data, or sensitive logs in the public request.

Please include, when safe to do so:
- A concise description of the affected component.
- The potential impact.
- Reproduction steps or a proof of concept that does not expose real user data.
- The affected commit, branch, or deployment.
- Any suggested mitigation.

Do not test against systems or accounts you do not own or have explicit permission to assess.

## Secrets and configuration

- Never commit API keys, tokens, credentials, or populated environment files.
- Keep provider credentials server-side.
- Treat logs and browser captures as potentially sensitive.
- Rotate any credential that may have been exposed.

## Response expectations

The project does not currently publish a guaranteed response or remediation SLA. The maintainer will review reports as reasonably possible and may request additional information through a private channel.
