# AI API regression tests

Run from the repository root using Node.js 22.18+ (or a compatible newer release):

```sh
npm test
```

The test suite invokes the serverless `GET` and `POST` handlers in
`api/ai/chat.ts` directly using the standard Web Request and Response APIs.
It uses Node's built-in test runner and type stripping, so neither dependency
installation nor real model-provider credentials is required. External fetch
calls are stubbed and credentials are restored after each test.

Coverage includes:

- Request content type, malformed JSON, empty inputs, and body-byte limits.
- Mock vs. configured-provider behavior, provider errors, and response bounds.
- Conversation history bounds, role handling, and enum normalization.
- The handler's in-process rate-limit behavior and no-store response headers.

These are handler-level regression tests, not a live provider connectivity
check, a deployment test, a distributed rate-limit test, or a DAST assessment.
The separate AI API regression workflow runs the same command on pushes and
pull requests without adding dependencies or modifying the main CI workflow.
