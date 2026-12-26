# Party inventory with character bags and a Traveller’s Chest

Proposal for Sam’s BG3 direction, based on main at `6a634fb`. This document authorizes no cutover or character changes.

## What a player can do

Open **Party → Inventory** and see each active character’s bag, equipped markers and carried PP, GP, SP and CP alongside a separate **Camp chest**. Search across bags and camp while keeping the holder visible on every result. Use columns on wide screens and stacked, collapsible groups on phones. A character’s existing Inventory section still works solo and gains the same send actions when active.

For example, choose **Send to → Mira** on a stack of three potions and select two. Confirm the preview showing one remaining and two arriving. Mira can send one to camp. Another member can choose **Take into** and pick their own active character. The chest stays with the party when Mira leaves. Buttons work with keyboard and touch without dragging.

- Keep custom fields and catalogue snapshots intact. Require the owner to unequip first. Arrivals are unequipped. Never implicitly merge like-named stacks.
- **Give coins** moves exact counts between characters. Show both resulting balances before confirmation. For change, convert in the personal treasury first. Spending still draws only from the selected character with today's preview, normalization, stale-balance and lost-response protections. Camp holds items only.
- Show sent and received activity on the affected personal timelines and camp deposits and withdrawals in party activity. Refresh affected bags, balances and open history after success. On conflict preserve the draft, show fresh quantities and require reconfirmation.

## What changes from the August roadmap

Keep M1 and M2 from the [milestones](./party-inventory-milestones.md). Personal inventory, treasury and on-demand activity already ship. [PR #132](https://github.com/linuxlewis/dnd-character-manager/pull/132) documents the gaps. Revise the future sequence in the [spec](./party-inventory-merge-spec.md) and [execution plan](./party-inventory-merge-plan.md) as follows.

| Earlier proposal | Recommended replacement |
| --- | --- |
| M3 membership, M6 character linking | Link early so the first useful view shows actual bags. Joining moves nothing. |
| M4 shared item pool | Keep each personal scope authoritative. Only explicit deposits and assigned imports go to camp. |
| M5 shared treasury and activity | Keep money personal. Record transfers from day one. No party balance, spending endpoint or automatic pooling. |
| M7 bulk cutover, M8 merged release | Pilot one named source after the workflows work. Ship independently of moving real data. |

## Access and ownership

Use signed-in accounts and owner-issued, expiring single-use invitations. Separate membership from participation. A member can activate several characters they own, each in at most one party at a time. Activation explains what others can read and that they can send gifts. Default to inactive until the owner opts in.

| Actor | Can see | Can change |
| --- | --- | --- |
| Current member | Active bag item summaries, quantities, equipment and balances, camp contents and camp activity | Send from own active characters to any active character, deposit their items, withdraw into own active bags |
| Character owner | Full personal records including notes and activity | Existing personal add, edit, delete, equip and treasury operations, activate or withdraw own characters |
| Party owner | Same inventory visibility as members | Also invite, revoke and detach. No override to take another player’s gear or coins |
| Outsider or removed member | Own personal data only | No party operations |

Receiving a gift grants no access to the sender’s remaining items. Warn that the recipient or camp members will see the transferred item’s notes and properties before sending. Keep private history and unrelated sheet fields out of party responses. Require withdrawal before editing or deleting camp items. Show who took what. A member with no active bag can browse but cannot withdraw.

Unlinking, removal or character ownership change ends sharing immediately. Recheck current ownership on reads and writes, invalidate roster links on ownership change and clear cached party views on access loss. Bags and money follow the character. Block party deletion with contents or retained archives and require owner succession before the last owner leaves.

## Persistence and atomic moves

- Inventory owns parties, unique party/user memberships with roles, invites and active links to characters and their consenting members. Use the [character access boundary](./domain-inventory-ownership.md) for ownership checks. Compose the roster and inventory summaries in the application layer using narrow public services.
- The [owner types](../src/domains/inventory/types/ids.ts) already allow either owner. [SQL](../migrations/0011_inventory_scopes_and_treasuries.sql) still requires a character. Make that FK nullable, add a unique party FK and enforce exactly one non-null owner. Update the mapper and Drizzle relations. Preserve existing scope IDs, items, balances and activity. Create one chest scope with the party. Restrict treasury rows to character scopes at the database boundary as well as in services, for example with a character-only composite FK.
- Accept a typed move with party, endpoints, item and quantity or denomination counts, expected state and a client operation ID. Resolve scopes server-side. Reject identical endpoints, inaccessible or inactive bags, invalid counts, overflow, insufficient funds and equipped items. Validate Zod contracts and regenerate OpenAPI and query clients.
- In one Postgres transaction serialize membership changes on the party row, lock participating character rows in ID order, then scopes and affected item or treasury rows in stable order. Coordinate with personal writers and roster changes using the same lock order. Recheck access and expected state under lock. A missing personal balance reads as zero. Lock its scope before first credit.
- Move a whole row by changing its scope. For a split, decrement the original and insert a new snapshot with a new ID. For coins debit and credit the same vector. Write paired, scope-local history snapshots with actor, time, direction, quantity or coin delta and a common transfer ID. Extend history parsers and rendering while retaining old events. History must survive later item moves or deletion. Project only camp events into shared activity.
- Commit the result receipt with the changes. Uniquely key it by actor and operation ID, check authorization before returning a replay and reject reuse with different inputs. After a lost response retry with the same ID. A failed credit or history insert rolls back both sides.

## Legacy pilot for hellfire-club

The old manager’s SQLModel definitions in `backend/app/models` put all four balances on `inventories`. Both `items` and `history_entries` reference the inventory UUID. They do not establish a carrier for each item or a reliable player actor.

The November 7 investigation reported 18 custom items. A later read-only count on December 26 from the local SQLite copy found the following. These are observations, not cutover inputs.

| Exact slug | Custom rows | Units | PP | GP | SP | CP | History rows |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hellfire-club | 15 | 16 | 7 | 8 | 6 | 7 | 127 |
| hellfire-club-ccba | 2 | 2 | 0 | 17 | 0 | 0 | 3 |

Exclude the duplicate completely. Do not infer missing items from the earlier count or combine snapshots. The November one-off was never built. Stam has no default assignment. No character receives anything without an explicit approved allocation.

### Proposed operator workflow

1. **Freeze and identify.** For a future cutover pause legacy writes, take a consistent private copy of `dnd_inventory.db`, `dnd_inventory.db-wal` and `dnd_inventory.db-shm` together outside git and verify SQLite integrity. Read only the copy. Confirm the exact slug and pin its UUID, source installation and a digest of selected records. Select an existing target party by ID. Never copy passphrase hashes, infer memberships or match characters by name.
2. **Allocate items.** Default every selected stack to camp. Allow explicit source item UUID to active character UUID allocations with owner consent, including splits whose quantities sum exactly to the original. Append separate unequipped custom rows. Preserve name, type, rarity, description, notes, properties, weight, value and safe thumbnail references. Map missing category to Misc and null properties to an empty object. Report transformations. Validate against [item constraints](../src/domains/inventory/types/item.ts). Flag invalid data and unexpected standard references for review without guessing catalogue matches.
3. **Allocate coins.** Require one consenting carrier or a per-character split of each denomination. Block apply until all four sums match exactly. Add to existing personal balances without conversion or replacement. Never leave a remainder in camp. Show before, delta and after per recipient.
4. **Preserve history once.** Archive all selected entries as read-only legacy party activity, including deleted-item references and currency changes. Retain source ID, timestamp, action, entity type, ID, name and validated details with an optional link to imported rows. Label the actor unknown. Keep raw details owner-only pending privacy review. Never replay deltas or backdate personal actions. Write new import receipts in each affected scope with the real operator, batch, time and additions.
5. **Dry-run by default.** Use read-only connections and the same validation and allocation code as apply. Produce a private manifest with source and destination IDs, snapshot digest, expected target state, allocations, counts, denomination totals, history coverage, warnings and blockers. Flag possible prior manual copies without merging. Require explicit review of the November discrepancy, recipient approvals and a separate apply command bound to the approved manifest digest. Recheck source, membership, consent and destination state before writing. Drift requires a new preview.
6. **Apply once.** In one transaction lock the pilot and destinations in transfer order. Enforce a unique import claim per source installation and legacy party UUID, independent of target or filename. Record manifest digest and mappings for each source item allocation, history UUID and coin credit per recipient. Commit these with all inventory writes, archive and receipts. Identical retries return the committed report even if items later moved. A changed mapping, target or snapshot after success requires separate reconciliation, never another automatic credit.
7. **Reconcile before reopening.** Verify per-source quantities, exact denomination deltas, archive IDs and counts, unchanged unrelated records and zero duplicate-party mappings before commit. Roll back on mismatch. Compare a fresh read to the report afterward. Keep the old system read-only and a protected pre-cutover backup until sign-off. If later play has occurred, use reviewed compensating entries instead of restoring over new activity.

## Delivery order and acceptance gates

1. **Private roster and read-only bags.** Migrate scopes, invite a second account, activate characters and browse together on phone and desktop. Prove outsider denial by direct API, immediate revocation and unchanged solo journeys.
2. **Character handoffs.** Ship whole and split sends with paired activity. Race two sends for the last unit, revoke during a move, force a history failure and retry a lost response. Prove conservation and owner-only debits.
3. **Camp.** Deposit, withdraw and inspect activity across accounts. Race withdrawals, reject equipment and treasury writes, and verify camp survives unlinking.
4. **Coin gifts.** Prove exact denomination conservation, stale preview rejection, overflow handling and concurrent personal spending. Retest existing personal conversion and spending.
5. **Importer rehearsal.** Use synthetic SQLite fixtures with a duplicate slug variant, deleted entities and prepopulated targets. Prove zero dry-run writes, blocked incomplete splits, rollback, concurrent retries and changed-manifest rejection. Rehearse the combined journey before separately approving any live pilot.

Use co-located unit tests for policy and allocation, Postgres integration tests for locks and rollback, and two-account Playwright journeys for visible behavior. Follow the [testing procedure](./testing.md) at each implementation milestone.

## Decisions for Sam

- Should invitations and one active party per character be the initial limits? Should members see exact balances and all item summaries?
- Is owner-only sending with automatic receipt enough, or should recipients accept gifts or owners delegate control? Can every active member withdraw freely from camp?
- Which snapshot and destination party are authoritative given the changed count? Keep `hellfire-club-ccba` excluded permanently or review it separately?
- Send all items to camp first or assign particular stacks now? Who carries the coins, and in what exact splits? Include Stam only if explicitly selected.
- Should legacy activity summaries be visible to all members or just the party owner? What retention period applies to the archive and backup?
