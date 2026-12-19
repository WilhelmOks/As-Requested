---
name: user-tests-the-ui
description: UI work is not checked in a headless browser; the user tests it themselves
metadata:
  type: feedback
---

Do not verify UI work by driving a headless browser: no probes, screenshots or scripted play-throughs. The user tests in their own browser. The unit tests still run as always.

**Why:** the user asked for the routine headless checks to stop and to test themselves.

**How to apply:** finish the change, run the unit tests, commit, put it up ([[develop-on-dev]]), hand over. Decided for checking finished work; whether a headless run is welcome for diagnosing a bug they report is open — ask first.
