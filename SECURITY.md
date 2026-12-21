# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| Latest  | Yes       |

## Reporting a Vulnerability

We take security seriously. If you discover a security vulnerability in Astheria, please report it responsibly.

### How to Report

1. **Do not** open a public GitHub issue for security vulnerabilities
2. Email the project maintainer with details of the vulnerability
3. Include steps to reproduce, affected versions, and potential impact
4. Allow reasonable time for investigation and response before public disclosure

### What to Include

- Description of the vulnerability
- Steps to reproduce
- Affected components or files
- Potential impact
- Suggested fix (if any)

## Security Practices

- Never commit secrets, API keys, or credentials to the repository
- Use `.env.example` for environment variable templates (never commit `.env`)
- All AI provider API keys are read from environment variables only
- Input validation is enforced at trust boundaries (API routes, user input)
- Error messages do not leak internal stack traces or system details

## Disclosure Timeline

- Initial acknowledgment: within 5 business days
- Status update: within 10 business days
- Fix or workaround: as soon as practically possible
