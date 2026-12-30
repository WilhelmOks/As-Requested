---
name: keep-testers-saves
description: Every update of the released version keeps testers' saves, by an upgrade step for whatever is renamed or reshaped; saves of the test version never matter
metadata:
  type: project
---

While the game is with testers, **every update of the released version must keep their saves**.
Resetting testers' progress lost. Decided for the test phase; ask before relaxing it afterwards.
**Saves of the test version never matter**: they decide nothing, and are not brought up as a cost
or a merit of a change.

**The trap:** the loader forgives a save that no longer matches the game. Anything the game no
longer has is dropped or left unread, and anything new starts at its default. So a renamed id
loads without any error, and the progress filed under the old name is quietly gone. Nothing shows
on screen; tests/saved-ids.test.js catches a renamed or removed name, but nothing catches a stored
number that now counts something else.

**How to apply:** renaming, merging, splitting or changing what a stored number counts, where the
released version has it too, comes with an upgrade step in js/game/save.js: raise the format, add
the step that turns the old shape into the new. What only the test version ever had needs none.
