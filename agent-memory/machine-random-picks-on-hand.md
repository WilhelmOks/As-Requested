---
name: machine-random-picks-on-hand
description: A machine that dresses ducks at random picks only among what is on hand; random-among-everything-found with idle cycles lost
metadata:
  type: project
---

A machine that dresses ducks at random chooses, for each kind, only among what it could use right
now: found extras on hand, in the storeroom or as the materials to craft them (it crafts them
itself when it picks one), or the plain choice. So it keeps working as long as the duck itself
can be made, and nothing on hand just means plain ducks. The research upgrade
changes only *how* it picks among those, from random to most lucrative.

**What lost:** picking at random among every found pattern and letting the cycle run idle when
that pick is not on hand. The user chose against it; do not propose it again.
