# Contributing to Astheria

Thank you for considering contributing to Astheria! We welcome contributions from the community.

## Getting Started

### Prerequisites

- Node.js 20+
- npm or pnpm

### Setup

```bash
# Fork the repository and clone your fork
git clone <your-fork-url>
cd astheria

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your OpenRouter API key (optional for demo mode)

# Start development server
npm run dev
```

### Creating a Pull Request

1. **Create a feature branch** from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** and test them:
   ```bash
   npm run dev
   npm run build
   ```

3. **Commit your changes** with a clear message:
   ```bash
   git commit -m "feat: describe your change"
   ```

4. **Push to your fork** and open a Pull Request:
   ```bash
   git push origin feature/your-feature-name
   ```

5. **Describe your changes** in the PR, including:
   - What you changed and why
   - How you tested it
   - Any breaking changes

## Code Style

- Follow the existing code conventions in the repository
- Use TypeScript for all new code
- Keep components small and focused
- Add comments only where the "why" isn't obvious from the code
- Run `npm run lint` before submitting

## Testing

- Test all changes in the development server
- Verify responsive layouts on desktop and mobile
- Test PWA installability and offline behavior
- Test error conditions and fallbacks

## Community Guidelines

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

If you discover a security vulnerability, please read our [Security Policy](SECURITY.md) before opening an issue.

## License

This project does not currently have a license. Please see [LICENSING](LICENSING.md) for licensing options and implications.
