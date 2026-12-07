<!-- factory:begin: factory init writes this section; edit outside it -->
## Factory

- Gate: `bun run typecheck && bun run test`
- Verify: `bun run typecheck && bun run test && bun run build && bun run lint:firefox`
- Work is done when the gate passes. The verify is the full run: once, after review, before the push.
- Hooks: the factory's hooks watch every tool call. A command they refuse says why: do what it says, never work around it.
- Lab: this repo declares no stacks or devices, so it takes no devlab lease.
<!-- factory:end -->
