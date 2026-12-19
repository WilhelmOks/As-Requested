---
name: no-new-accounts
description: Build what the static site cannot do on accounts the user already has; a service that needs signing up is a cost to name up front
metadata:
  type: user
---

The user wants to avoid signing up for new third-party services. When something needs more than
the static site gives (a server, storage, a key that must stay secret), look first for a way on
the accounts they already have, **GitHub and Google**, even where another service would be
simpler. A key the page must not see goes into a Google Apps Script's properties, not onto a new
host.

If no such way exists, say plainly that the alternative needs a new account, before building on
it. Whether signing in to a new service through an existing account counts as a new account was
not decided; ask.

**Why:** said as a firm wish ("really avoid"), with no reason given.

**How to apply:** check this before proposing any hosting, storage or relay. See also
[[no-build-no-dependencies]].
