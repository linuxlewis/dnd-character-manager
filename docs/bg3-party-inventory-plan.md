# Party inventory with character bags and a Traveller’s Chest

Proposal for Sam’s BG3 direction, based on main at `6a634fb`. This document authorizes no cutover or character changes.

## Start with the party roster

Build milestone 1 against existing personal inventories and two test accounts. Each player needs only one character. All four party milestones can ship without the legacy importer, a source snapshot or any changes to Sam’s saved character. The import is a separate follow-up with no dependencies in either direction.

**First PR.** Create a private party and owner membership atomically. Let the owner issue an invitation and a second signed-in user redeem it. Both users can reopen the roster after refresh. Test duplicate joins, expired or reused invitations, revocation, outsider denial and rollback. This slice needs no changes to personal scopes or treasury tables.

**Next PR.** Add opt-in character links and the read-only bag view. Verify that each player can activate only their own character and that unlinking immediately removes visibility. Defer the party-owned scope migration until the chest milestone.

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
| M4 shared item pool | Keep each personal scope authoritative. Only explicit deposits go to camp. |
| M5 shared treasury and activity | Keep money personal. Record transfers from day one. No party balance, spending endpoint or automatic pooling. |
| M7 bulk cutover, M8 merged release | Import one legacy inventory directly into one character. This can ship before parties. |

## Access and ownership

Use signed-in accounts and owner-issued, expiring single-use invitations. Separate membership from participation. A member can activate several characters they own, each in at most one party at a time. Activation explains what others can read and that they can send gifts. Default to inactive until the owner opts in.

| Actor | Can see | Can change |
| --- | --- | --- |
| Current member | Active bag item summaries, quantities, equipment and balances, camp contents and camp activity | Send from own active characters to any active character, deposit their items, withdraw into own active bags |
| Character owner | Full personal records including notes and activity | Existing personal add, edit, delete, equip and treasury operations, activate or withdraw own characters |
| Party owner | Same inventory visibility as members | Also invite, revoke and detach. No override to take another player’s gear or coins |
| Outsider or removed member | Own personal data only | No party operations |

Receiving a gift grants no access to the sender’s remaining items. Warn that the recipient or camp members will see the transferred item’s notes and properties before sending. Keep private history and unrelated sheet fields out of party responses. Require withdrawal before editing or deleting camp items. Show who took what. A member with no active bag can browse but cannot withdraw.

Unlinking, removal or character ownership change ends sharing immediately. Recheck current ownership on reads and writes, invalidate roster links on ownership change and clear cached party views on access loss. Bags and money follow the character. Block party deletion with chest contents and require owner succession before the last owner leaves.

## Persistence and atomic moves

- Inventory owns parties, unique party/user memberships with roles, invites and active links to characters and their consenting members. Use the [character access boundary](./domain-inventory-ownership.md) for ownership checks. Compose the roster and inventory summaries in the application layer using narrow public services.
- The [owner types](../src/domains/inventory/types/ids.ts) already allow either owner. [SQL](../migrations/0011_inventory_scopes_and_treasuries.sql) still requires a character. Make that FK nullable, add a unique party FK and enforce exactly one non-null owner. Update the mapper and Drizzle relations. Preserve existing scope IDs, items, balances and activity. At milestone 3, backfill one empty chest scope for each existing party and create it atomically with each new party. Restrict treasury rows to character scopes at the database boundary as well as in services, for example with a character-only composite FK.
- Accept a typed move with party, endpoints, item and quantity or denomination counts, expected state and a client operation ID. Resolve scopes server-side. Reject identical endpoints, inaccessible or inactive bags, invalid counts, overflow, insufficient funds and equipped items. Validate Zod contracts and regenerate OpenAPI and query clients.
- In one Postgres transaction serialize membership changes on the party row, lock participating character rows in ID order, then scopes and affected item or treasury rows in stable order. Coordinate with personal writers and roster changes using the same lock order. Recheck access and expected state under lock. A missing personal balance reads as zero. Lock its scope before first credit.
- Move a whole row by changing its scope. For a split, decrement the original and insert a new snapshot with a new ID. For coins debit and credit the same vector. Write paired, scope-local history snapshots with actor, time, direction, quantity or coin delta and a common transfer ID. Extend history parsers and rendering while retaining old events. History must survive later item moves or deletion. Project only camp events into shared activity.
- Commit the result receipt with the changes. Uniquely key it by actor and operation ID, check authorization before returning a replay and reject reuse with different inputs. After a lost response retry with the same ID. A failed credit or history insert rolls back both sides.

## Delivery order and acceptance gates

1. **Private roster and read-only bags.** Create a party, invite a second account, activate characters and browse together on phone and desktop. Prove outsider denial by direct API, immediate revocation and unchanged solo journeys.
2. **Character handoffs.** Ship whole and split sends with paired activity. Race two sends for the last unit, revoke during a move, force a history failure and retry a lost response. Prove conservation and owner-only debits.
3. **Camp.** Migrate and backfill chest scopes. Deposit, withdraw and inspect activity across accounts. Race withdrawals, reject equipment and treasury writes, and verify camp survives unlinking.
4. **Coin gifts.** Prove exact denomination conservation, stale preview rejection, overflow handling and concurrent personal spending. Retest existing personal conversion and spending.

Use co-located unit tests for policy and import mapping, Postgres integration tests for locks and rollback, and two-account Playwright journeys for visible behavior. Follow the [testing procedure](./testing.md) at each implementation milestone.

## Proposed defaults for implementation

These are recommendations Sam can revise as each milestone comes up. No open decision below needs to delay the first PR.

- **Roster.** Start with owner invitations, one active party per character and explicit opt-in to share item summaries and exact balances.
- **Handoffs.** Only owners send from their bags. Receive gifts automatically. Defer delegated control and acceptance prompts.
- **Camp.** Allow members to withdraw into their own active characters and record each withdrawal.

## Standalone import into one character

`hellfire-club` identifies the source in the old manager. The only destination is Sam’s existing character. The import needs no new party, membership, active roster, camp chest or allocation screen. If Sam joins a party later, the same bag becomes visible on activation and items can move to camp through ordinary play.

The old manager’s SQLModel definitions in `backend/app/models` put all four balances on `inventories`. Both `items` and `history_entries` reference the inventory UUID. They do not establish a carrier for each item or a reliable player actor.

The November 7 investigation reported 18 custom items. A later read-only count on December 26 from the local SQLite copy found the following. These are observations, not cutover inputs.

| Exact slug | Custom rows | Units | PP | GP | SP | CP | History rows |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hellfire-club | 15 | 16 | 7 | 8 | 6 | 7 | 127 |
| hellfire-club-ccba | 2 | 2 | 0 | 17 | 0 | 0 | 3 |

Exclude the duplicate. Do not combine snapshots or recreate missing items from history. The November one-off was never built. Confirm the character in the preview instead of hard-coding Stam from that request.

### One-time import

1. **Preview by default.** Pause legacy writes for the final snapshot. Copy `dnd_inventory.db`, `dnd_inventory.db-wal` and `dnd_inventory.db-shm` together outside git, check integrity and read only the copy. Resolve the exact slug to its legacy UUID. Use the signed-in owner’s sole character, showing its name and ID. Stop if there is no unambiguous owned character. Read both sides without writes.
2. **Show the additions.** Append each stack as a separate unequipped custom item with its quantity, descriptions, notes, properties, rarity, weight, value and safe thumbnail preserved. Validate [item fields](../src/domains/inventory/types/item.ts), report defaults for missing category (Misc) and properties (empty object), and flag invalid rows or possible manual copies. Add PP, GP, SP and CP exactly as held. Show existing, incoming and resulting balances. Never merge by name, replace existing items or convert coins.
3. **Keep history private.** Preserve the source entries in a read-only archive for the character owner, including original timestamps, actions, details and references to deleted items. Label them as legacy group activity with unknown actors. Record one new personal import summary. Never replay old transactions or attribute them to the character.
4. **Apply only after review.** Bind approval to the snapshot digest, character ID and previewed state. In one Postgres transaction claim the source installation and legacy inventory UUID with a unique constraint, lock the character and personal scope, and recheck ownership and state. Reject drift. Verify stack quantities, denomination deltas and archived IDs before committing the receipt and changes together. Roll back on mismatch. An authorized identical retry returns the receipt without writing again. A different snapshot or destination for an already imported source requires review.

**Independent import rehearsal.** Use synthetic SQLite fixtures and one character with existing items and coins and no party. Verify duplicate exclusion, history for deleted items, zero preview writes, rollback, concurrent retries and rejection of stale previews.

### Decisions for Sam before a live import only

- Which snapshot should be used given the November count discrepancy? Is the sole character shown in the preview Stam?
- How long should the private legacy archive and backup be kept?
