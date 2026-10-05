<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

If a listed skill is unavailable, report it briefly and use the
available tools and project documentation to continue.
Do not claim to have used a skill you could not read.

Project-specific documentation and installed-version guidance
take precedence over generic skill examples.

For frontend tasks, select and read the relevant installed skills yourself.
Do not require the user to name skills.

Use design-taste-frontend for visual direction.
Use vercel-react-best-practices for React/Next.js implementation.
Use vercel-composition-patterns when component architecture is relevant.
Use web-design-guidelines to review the interface.
Use webapp-testing for browser verification.
Use systematic-debugging for failures and
verification-before-completion before claiming completion.

Respect the project's brand, references, existing components,
and installed framework versions. Use one primary visual direction.

Implement working interactions and all relevant UI states:
loading, empty, error, success, disabled, and validation.

Test important user journeys with meaningful assertions.
Inspect browser screenshots at mobile and desktop sizes.
Check console errors, failed requests, layout overflow,
keyboard interaction, and RTL where applicable.

Fix findings and rerun affected checks.
Report what was actually verified and any remaining limitations.
If browser tools are unavailable, state that browser testing
was not performed; do not claim it passed.