# Hellfire Club inventory import

Run from the repository root with Node 24 and installed dependencies. This operator CLI
uses no party infrastructure. Keep the output private because it includes item notes.
The source-only command needs no credentials.

```sh
source_db=/home/sbolgert/workspace/dnd-inventory-manager/data/dnd_inventory.db
pnpm exec tsx scripts/import-hellfire.ts --source-only "$source_db"
```

The tool copies SQLite and any WAL and SHM sidecars to a temporary directory,
opens only that copy read-only, checks integrity and removes the copy on exit.
It selects only the exact hellfire-club slug. Unexpected standard items or invalid
fields stop the import. Only HTTPS thumbnails without credentials are retained.

## Review

Pause legacy writes before taking the final snapshot. Keep a private backup including
sidecars outside git. Confirm the snapshot with Sam given the November count discrepancy.
Use the same frozen file set for both steps. Agree on backup and archive retention first.

The destination needs migration 0016. Supply IMPORT_DATABASE_URL and IMPORT_SESSION_TOKEN
through the operator's private environment. The token is the raw token of the owner's
active, non-anonymous Better Auth session in the target database. Keep it out of shell
history, tickets and logs. Clear both variables afterward.

```sh
pnpm exec tsx scripts/import-hellfire.ts "$source_db"
```

This read-only preview requires exactly one owned character. Confirm its name and ID
with Sam. Review matching names for manual copies, defaults, each stack and all four
before and after balances. Matching names still create separate stacks. Stop if any
addition would duplicate an earlier manual transfer.

## Separate approved operation

Only after approval, set approval to the reviewed preview's approval digest and run

```sh
pnpm exec tsx scripts/import-hellfire.ts --apply "$source_db" "$approval"
```

A stale approval requires another review. An identical retry returns the original
receipt. A changed source or destination after import requires manual investigation.
The receipt survives character deletion to prevent replay. One personal currency
history entry summarizes the import. The original group entries stay separate,
including references to deleted items. The owner can read them through the same
operator CLI using the following command.

```sh
pnpm exec tsx scripts/import-hellfire.ts --archive
unset IMPORT_DATABASE_URL IMPORT_SESSION_TOKEN
```

Archive entries retain raw details and timestamps until character deletion or
administrative removal. Deleting an archive does not reset the import receipt.
