## Verification

After every change, run `bun run format`, `bun run lint`, and `bun run check` from `be/`. All three must pass before marking the work complete.

For backend behavior changes, run Jest unit tests. For HTTP behavior changes, also run Supertest integration tests against the backend API. Add or update tests when existing coverage misses the changed behavior. Report the commands and results; required tests must pass before completion.
