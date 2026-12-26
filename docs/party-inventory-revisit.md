# Party inventory revisit

Reviewed 2026-12-26 against main at `6a634fb`. This is a source and test review.
“Shipped” means present on main. Deployment and live data were outside the review.

**Resume at M3 if Sam lifts the shared-stash deferral.** Personal money, items and
activity already work independently of parties. The first missing capability is
giving two signed-in users access to the same private workspace. M4 would give
them something to share.

This updates the reading of the [August milestones](./party-inventory-milestones.md),
[execution plan](./party-inventory-merge-plan.md) and [product spec](./party-inventory-merge-spec.md).
The later proposal deferred shared inventory. The roadmap alone does not establish priority.

## What already shipped

- **M1 Personal Treasury.** A missing balance reads as zero. Each character has
  independent PP, GP, SP and CP balances and a GP total. Add keeps denominations.
  Spend rejects overdrafts and normalizes the entire remainder, even when exact
  change exists. The [API](../src/domains/inventory/runtime/contract.ts) includes
  conversion and previews. The [player journey](../tests/e2e/character-treasury.spec.ts)
  uses live client previews. Preserve [stale-balance checks](../tests/e2e/character-treasury-safety.spec.ts)
  and [lost-response reconciliation](../tests/e2e/character-treasury-reconciliation.spec.ts)
  so a retry cannot casually charge someone twice. The proposed party API lists
  delta and conversion but omits an explicit spend operation despite M5 requiring it.
- **M2 Personal Inventory.** The [catalogue audit](../src/domains/catalogue/config/catalogue-item-audit.ts)
  already targets a pinned Foundry revision. Retire the spec's mutable-master warning.
  The [inventory journey](../tests/e2e/character-inventory.spec.ts) covers mundane
  and magic search, auto-fill, custom items, filters and counts, details, editing,
  equipment, persistence, deletion and character isolation. Owned items retain
  snapshots. Reuse the current icons, rarity and quantity presentation. Replace
  the old fixed tab and header instructions with the responsive character section
  navigation and [mobile editor checks](../tests/e2e/character-inventory-mobile.spec.ts).
  The [MVP](./mvp.md) still describes M1 and M2 as upcoming.
- **Personal activity exceeded the plan.** The spec excludes personal history UI.
  Today [character history](../src/domains/inventory/runtime/history-contract.ts)
  feeds an on-demand Inventory activity drawer. [Item and treasury changes](../tests/e2e/character-inventory-activity.spec.ts)
  persist together with optional money notes. [Activity tests](../tests/e2e/character-activity.spec.ts)
  cover filters, pagination, refresh after writes and retry. Writes record history
  atomically. [Actor IDs](../migrations/0014_inventory_history_actor.sql) can be
  null, so shared activity must tolerate missing attribution.

## What remains

| Milestone | Evidence and gap on main |
| --- | --- |
| M3 Party Workspace | [Owner types](../src/domains/inventory/types/ids.ts) already accept exactly one character or party. [SQL](../migrations/0011_inventory_scopes_and_treasuries.sql) requires a unique, non-null character FK and the [mapper](../src/domains/inventory/repo/inventory-mappers.ts) sets partyId to null. No parties, memberships, join flow, party routes or workspace exist. |
| M4 Shared Party Inventory | [Items and history](../migrations/0013_inventory_items.sql) use scope IDs, but [item routes](../src/domains/inventory/runtime/character-item-contract.ts) and writes require a character. No shared pool or party permissions exist. |
| M5 Party Treasury and Activity | Scope-keyed storage and personal UI are reusable. No member-authorized balance, spend or activity view exists. |
| M6 Character Party Context | No character party FK, link or unlink action, or separate shared section exists. |
| M7 Legacy Data Cutover | No SQLite party importer, legacy mapping, reconciliation or repeat-import test exists. |
| M8 Merge Complete | Personal journeys exist. The combined party journey and cutover evidence remain outstanding. |

## Recommended next slice

Narrow A8–A12 to **M3 workspace and membership**. A10–A11 currently pull later
resource and linking APIs into M3. Defer those until their user journeys.
Migration numbers 0014 and 0015 already belong to history actors and character
attributes. Allocate the next free number when work starts.

1. Create the party, owner membership and empty scope together. Preserve existing
   character scope IDs. Allow a unique party FK and enforce exactly one owner in
   SQL. Keep character linking for M6.
2. Let an owner create, list, reopen and edit a party. Let a second signed-in
   user join and reopen it. Check membership on every read and again inside
   writes, following the [transactional ownership pattern](./domain-inventory-ownership.md).
   A scope ID alone grants no access.
3. Prove access survives refresh, repeated joins create no duplicate membership,
   and outsiders cannot list, open or mutate the party even by direct URL or API.
   Verify failed creation rolls back and personal balances, items and history stay intact.

Then deliver M4 with a catalogue item and a custom item visible to both members
after refresh. Record activity from the first write, reject equip operations
server-side and keep personal inventories untouched. Shared money and the activity
viewer can follow in M5. No transfer or copying is implied by membership.

## Decisions for Sam

- Is the shared stash a priority again? Is the first useful release items alone,
  or must shared money ship alongside them?
- Keep legacy slug and passphrase joining or use owner invitations? The draft
  makes passphrases optional and leaves the entry rule for parties without one unclear.
- Who may invite or remove members, edit or delete shared items, and spend funds?
  Should every member see who made each change?
- Is a standalone party workspace enough initially, or is character access essential
  at launch? If linking is needed, does the proposed one-party limit still fit?

## Separate November 7 request

Sam asked for one old inventory-manager party to become one character's personal
data without introducing parties. That one-off script was never built. M7 instead
imports into shared party scopes and explicitly preserves personal data. Neither
depends on the other. Keep both outside M3–M4. If Sam still wants the one-off,
confirm the source, destination, treatment of existing items and money, and
whether history should follow in a separate request. Reconfirm whether a bulk
party cutover is still needed before making it an M8 release gate.
