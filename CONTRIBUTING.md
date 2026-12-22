# Contributing to Astheria

Thank you for considering a contribution to Astheria. This guide explains how to report problems, propose improvements, and prepare a reviewable pull request.

Astheria is an early-stage project. Its architecture and feature set are still changing, so please check the current default branch and open pull requests before starting substantial work.

## Before you contribute

1. Search [existing issues](https://github.com/CallmeKeefe/Astheria/issues) and pull requests to avoid duplicate work.
2. For a substantial feature or architectural change, open an issue first and describe the problem and proposed approach.
3. Check the current project status and known limitations in the [README](README.md).
4. Keep proposed changes aligned with the existing React, TypeScript, Three.js, and VRM architecture unless the change has a clear reason to alter it.

### Important licensing note

There is currently no root-level `LICENSE` file in this repository. Public visibility on GitHub is not a substitute for an explicit license and does not grant general permission to reuse or redistribute the project.

Until the project license and asset permissions are clarified, please:
- Open an issue before proposing substantial code or asset contributions.
- Do not submit assets, models, fonts, audio, or code copied from projects with incompatible or unclear terms.
- Do not assume a contribution is automatically approved for unrestricted redistribution.

The maintainer may defer merging substantive contributions until the project licensing terms are published.

## Development setup

### Requirements

- Git.
- Node.js and npm versions compatible with the dependencies in `package-lock.json`.
- A modern browser with WebGL support for the 3D avatar experience.

### Clone and install

```bash
git clone https://github.com/CallmeKeefe/Astheria.git
cd Astheria
npm ci
```

Start the Vite development server:

```bash
npm run dev
```

The default VRM model path is `/avatar.vrm`. The model is intentionally excluded from Git, so the repository does not provide it. To test with a model, place a VRM file you are authorized to use at `public/avatar.vrm` and keep it out of commits unless its license explicitly permits redistribution.

The Vite development server serves the frontend. Do not assume it also runs Vercel serverless API routes. Use the project's supported Vercel development workflow when testing serverless endpoints locally.

## Available checks

Run these before opening a pull request:

```bash
npm run lint
npm run build
```

The current package scripts do not define a standard `npm test` command. Do not describe a lint or build pass as a complete test suite. If your change affects runtime behavior, include the verification steps you actually performed and propose regression tests where appropriate.

## Branch and commit conventions

Use a focused branch name:

- `feat/short-description` — new functionality.
- `fix/short-description` — bug fixes.
- `docs/short-description` — documentation.
- `chore/short-description` — maintenance.

Use clear commit messages, for example:

- `feat: add tutor session history`
- `fix: handle unsupported speech recognition`
- `docs: explain local VRM setup`
- `chore: update build tooling`

Keep pull requests focused. Separate unrelated refactors from feature work.

## Code expectations

- Follow the patterns already used in the affected area.
- Prefer explicit TypeScript types and small, cohesive functions.
- Keep React state updates out of high-frequency animation loops.
- Dispose Three.js, audio, and browser resources when their owners are unmounted or sessions end.
- Handle missing browser capabilities and unsupported VRM expressions gracefully.
- Keep API credentials on the server. Never prefix private secrets with `VITE_`.
- Do not commit `.env`, `.env.local`, API keys, access tokens, private model files, generated build output, or personal data.
- Avoid introducing dependencies for functionality already provided by the platform or current stack.
- Respect accessibility, keyboard interaction, reduced-motion preferences, and responsive layouts.

## Assets and third-party code

Before proposing an asset or dependency:
1. Identify its source.
2. Check the license and redistribution conditions.
3. Check whether attribution is required.
4. Record the source and license in the relevant documentation.
5. Confirm it is appropriate for a public repository and the intended deployment.

Do not copy proprietary character models, voices, branding, or runtime components from reference projects.

## Pull request checklist

Before requesting review, confirm:

- [ ] The change solves a clearly described problem.
- [ ] The PR is focused and based on the latest relevant branch.
- [ ] No secrets, private assets, or generated files are included.
- [ ] `npm run lint` passes.
- [ ] `npm run build` passes.
- [ ] Relevant behavior was tested, and the exact steps are stated.
- [ ] UI changes include screenshots or a short recording where practical.
- [ ] Accessibility and responsive behavior were considered.
- [ ] Documentation is updated when behavior or setup changes.
- [ ] Third-party assets and dependencies have compatible, documented terms.

The pull request template includes a checklist to make review easier.

## Review process

A maintainer may request changes, ask for clarification, or close a contribution that is out of scope, unsafe, unmaintainable, or incompatible with the project's licensing requirements. Please keep review discussions constructive and address feedback with focused commits.

Thank you for helping improve Astheria.
