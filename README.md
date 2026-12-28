# Astheria

**An experimental 3D AI learning companion built around expressive avatars and voice-first interaction.**

Astheria explores a more character-led way to learn: a 3D companion presented through a session-oriented interface, with browser voice capabilities and an evolving AI tutoring layer.

> [!IMPORTANT]
> **Project status: early development.** Astheria is not a production-ready learning service. The main branch contains an evolving frontend and avatar foundation, while provider-backed AI conversation and emotion-aware behavior are still being integrated and verified. A successful build does not prove that a live AI provider, voice feature, or avatar expression works in every browser.

## What Astheria is

Astheria is a React application that combines a Three.js scene, VRM avatar support, session UI, browser audio capabilities, and an experimental AI service layer.

The project is intended to grow into an educational companion that can explain concepts, guide practice, respond to conversational context, and express appropriate avatar states.

## Current capabilities

The current repository includes:

- **3D avatar foundation:** Three.js rendering and VRM loading through `@pixiv/three-vrm`.
- **Session-oriented interface:** home, companion selection, pre-session, session, and summary screens.
- **Companion profiles:** local Teacher, Companion, and Coach presentation modes.
- **Browser voice foundation:** speech recognition and speech synthesis adapters where the browser supports them.
- **Animation and expression controllers:** avatar state, motion, and VRM expression handling.
- **Performance tooling:** scene performance snapshots, quality controls, and developer diagnostics.
- **Theme support:** system, light, and dark appearance modes.
- **PWA integration:** Vite PWA plugin configuration; installability and final icon assets still require release verification.

Capabilities vary by browser, device, VRM model, and the branch being tested. Some interface cards and progress values are demonstration UI rather than persisted learner data.

## Project status and limitations

Astheria is actively being developed. Before relying on a feature, verify it on the exact branch and deployment you intend to use.

Known limitations in the current repository include:

- The default avatar path is `/avatar.vrm`, but the VRM model is not included in the repository. It is excluded by `.gitignore`.
- Browser speech recognition is not supported uniformly. Microphone access requires a secure context and user permission.
- Speech synthesis voices and behavior depend on the browser and operating system.
- The AI/provider layer is experimental. A configured environment variable alone does not prove that a real provider request is being made.
- The package currently has lint and production-build scripts, but no standard `npm test` script.
- PWA icon files and install behavior must be validated before a public release.
- There is no project-level `LICENSE` file yet. See [License status](#license-status).

## Technology

| Area | Technology |
|---|---|
| UI | React 19, TypeScript |
| Build tooling | Vite |
| 3D rendering | Three.js |
| Avatar format | VRM via `@pixiv/three-vrm` |
| Audio | Browser speech recognition and speech synthesis APIs |
| PWA | `vite-plugin-pwa` |
| Linting | Oxlint |

## Getting started

### Prerequisites

- Git.
- Node.js and npm versions supported by the dependencies in `package-lock.json`.
- A modern browser with WebGL support.
- A microphone, if you intend to test voice input.

### 1. Clone the repository

```bash
git clone https://github.com/CallmeKeefe/Astheria.git
cd Astheria
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Start the frontend

```bash
npm run dev
```

Open the local URL printed by Vite.

The `dev` script starts the Vite frontend. It does not, by itself, guarantee that Vercel serverless API routes are available locally. Use the project's supported Vercel development workflow when testing API routes.

### 4. Add a VRM model (optional)

Astheria's default avatar path is:

```text
public/avatar.vrm
```

The model is intentionally not tracked by Git. Supply a VRM model that you are authorized to use and keep it out of the repository unless its license clearly permits redistribution. Confirm that the model's available expression presets match the behavior you want to test.

## Configuration

An example environment file is provided at `.env.example`.

| Variable | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | Server-side OpenRouter credential. Keep this secret. |
| `OPENROUTER_MODEL` | Optional model identifier; the example uses `openrouter/free`. |
| `OPENROUTER_SITE_URL` | Optional site URL sent as provider metadata. |
| `OPENROUTER_APP_NAME` | Optional application name sent as provider metadata. |

For local environment setup, copy the example to an ignored local file:

```bash
cp .env.example .env.local
```

Only set credentials when the server-side integration you are testing actually reads them. Never expose private provider credentials through client-side variables such as `VITE_OPENROUTER_API_KEY`, and never commit populated environment files.

For Vercel deployments, configure secrets in the Vercel project's Environment Variables settings. Do not paste secrets into issues, pull requests, source code, screenshots, or chat logs.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server. |
| `npm run lint` | Run Oxlint. |
| `npm run build` | Run TypeScript project builds and the Vite production build. |
| `npm run preview` | Preview the built frontend locally. |

There is currently no standard `npm test` script. A successful lint or build command should not be presented as a passing unit, integration, or end-to-end test suite.

## Repository structure

```text
Astheria/
├── api/                  # API routes
├── public/               # Static public assets; private VRM model is not tracked
├── scripts/              # Browser and performance diagnostics
├── server/               # Server-side AI/provider utilities
├── src/
│   ├── components/       # Application UI and avatar components
│   ├── services/         # Avatar, scene, animation, audio, AI, performance
│   ├── types/             # Shared TypeScript types
│   ├── App.tsx
│   └── main.tsx
├── .env.example
├── package.json
├── vite.config.ts
└── README.md
```

## Architecture overview

At a high level, the application is organized around these responsibilities:

1. **React application layer** manages screens, companion selection, session state, and theme preferences.
2. **Avatar and scene layer** loads the VRM model and renders it through Three.js.
3. **Animation layer** controls avatar motion and supported expressions.
4. **Audio layer** wraps browser speech recognition and speech synthesis capabilities.
5. **AI/API layer** contains the evolving conversation and provider integration.
6. **Performance tooling** observes rendering quality and provides diagnostics.

The AI and audio layers depend on browser support and server configuration. Consult the code and current branch when implementing or debugging a specific flow.

## Development and contribution

Contributions, careful bug reports, and focused feature proposals are welcome.

1. Read [CONTRIBUTING.md](CONTRIBUTING.md).
2. Search existing [issues](https://github.com/CallmeKeefe/Astheria/issues) and [pull requests](https://github.com/CallmeKeefe/Astheria/pulls).
3. Open an issue before making a substantial architectural change.
4. Run `npm run lint` and `npm run build`.
5. Include reproduction steps and screenshots for relevant UI changes.

See [CONTRIBUTORS.md](CONTRIBUTORS.md) for project credits and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations.

## Security

Do not commit credentials, private model files, or sensitive user data. Please do not disclose vulnerabilities in public issues. Follow [SECURITY.md](SECURITY.md) for private reporting guidance.

## Roadmap

The direction of the project includes:

- Reliable provider-backed tutoring with clear demo and live-provider states.
- Context-aware avatar emotions and smoother expression transitions.
- Better voice interaction and speech/avatar synchronization.
- More complete browser, accessibility, and responsive testing.
- Documented model and asset provenance.
- A clear project license and reproducible contributor workflow.

Roadmap items are goals, not promises that the functionality already exists.

## License

Astheria's original source code and project documentation are licensed under the **Apache License 2.0**. See [LICENSE](LICENSE) for the full terms.

The license does not grant rights to third-party software, dependencies, trademarks, logos, images, fonts, audio, avatar/VRM models, or other external materials. Those materials remain subject to their own licenses and terms. In particular, the optional `public/avatar.vrm` model is not included; only use a model you are authorized to use, and check its terms before redistributing it.

The project name, branding, and third-party trademarks are not granted for unrestricted use by the software license.

## Acknowledgements

Astheria's implementation uses open-source libraries listed in `package.json` and the corresponding lockfile. Their respective maintainers and license terms remain authoritative.

Reference projects may inform interaction and engineering research, but their source code, models, voices, branding, and other assets are not included by implication. Any future third-party material must be reviewed and attributed according to its own license.
