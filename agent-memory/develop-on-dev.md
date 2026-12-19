---
name: develop-on-dev
description: Work is committed to the branch dev; main, which the testers play, is touched only when the user asks for a release or a change there
metadata:
  type: project
---

Commit all work to `dev`. Leave `main` alone until the user says to merge `dev` into it, also for a
fix the testers could use: offer it, do not do it. This replaces the general rule to commit straight
to main; finishing a prompt still means committed and put up, without being asked.

**Why:** testers play the released game while the user develops on and tests the next version.

**How to apply:** put it up with the script README.md names under "Putting it up", never with a bare
push, which changes nothing on the site and says nothing about it. Do not propose a second
repository for the version in development; the user found it too cumbersome.
