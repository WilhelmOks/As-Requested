---
name: machine-random-picks-on-hand
description: A machine that dresses ducks picks only among extras on hand or craftable, and goes plain only when there are none; idle cycles and plain as an equal random choice both lost
metadata:
  type: project
---

A machine that dresses ducks at random chooses, for each kind, among the found extras it could use
right now: on hand in the storeroom, or as the materials to craft them (it crafts one itself when
it picks it). It takes the plain choice — no extra, or the plain colour — only when there is none
of those. So it never waits on an extra it picked; with nothing on hand at all it leaves the duck
plain and waits. The research upgrade changes only *how* it picks among the extras, from random
to most lucrative.

**What lost:** picking at random among every found pattern and letting the cycle run idle when
that pick is not on hand; and offering the plain choice at random beside extras that could be
had. The user chose against both; do not propose either again.
