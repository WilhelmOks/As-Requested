---
name: keep-testers-saves
description: While testers play, every update keeps their saves; a rename or reshape of anything saved needs an upgrade step, because the loader hides the loss
metadata:
  type: project
---

While the game is with testers, **every update must keep their saves**. Resetting testers'
progress lost. Decided for the test phase; ask before relaxing it afterwards.

**The trap:** the loader forgives a save that no longer matches the game. Anything the game no
longer has is dropped or left unread, and anything new starts at its default. So a renamed id
loads without any error, and the progress filed under the old name is quietly gone. Nothing shows
on screen; tests/saved-ids.test.js catches a renamed or removed name, but nothing catches a stored
number that now counts something else.

**How to apply:** renaming, merging, splitting or changing what a stored number counts comes with
an upgrade step in the same commit, in js/game/save.js: raise the format, add the step that turns
the old shape into the new. Adding something needs none.
