---
name: no-build-no-dependencies
description: "The game is plain ES modules served as-is; do not propose TypeScript, a bundler or npm packages"
metadata:
  node_type: memory
  type: project
  originSessionId: f50f80bc-e0db-4585-be62-f2c4a6693af6
  modified: 2026-12-12T12:25:48.344Z
---

The game ships as plain JavaScript ES modules that GitHub Pages serves straight from `main`, with
no build step and no npm dependencies. Types are JSDoc; tests use Node's built-in runner.

Do not propose TypeScript, Vite or any bundler again. That option was weighed and lost: it adds
dev dependencies and a CI build step only to deploy a static page.

**Why:** the user picked the zero-dependency stack over TypeScript + Vite when the project started.
**How to apply:** a new need is met with the platform (browser APIs, `node:test`) before any package;
a package is still a question for the user, never an install.
