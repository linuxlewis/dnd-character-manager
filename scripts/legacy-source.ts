import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
	CurrencyBalanceSchema,
	InventoryItemBaseSchema,
} from "../src/domains/inventory/types/index.js";

export function digest(value: unknown) {
	return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
const id = z.string().regex(/^[a-f0-9]{32}$/);
export const archiveSchema = z.array(
	z.object({
		id,
		inventory_id: id,
		action: z.string(),
		entity_type: z.string(),
		entity_id: id.nullable(),
		entity_name: z.string().nullable(),
		details: z.string().nullable(),
		created_at: z.string(),
	}),
);
export function snapshot(path: string) {
	const dir = mkdtempSync(join(tmpdir(), "legacy-"));
	const file = join(dir, "snapshot.db");
	try {
		for (const suffix of ["", "-wal", "-shm"]) {
			if (!suffix || existsSync(path + suffix)) copyFileSync(path + suffix, file + suffix);
		}
		const db = new DatabaseSync(file, { readOnly: true });
		try {
			z.tuple([z.object({ integrity_check: z.literal("ok") })]).parse(
				db.prepare("pragma integrity_check").all(),
			);
			const [source] = z.tuple([z.object({ id, coins: CurrencyBalanceSchema })]).parse(
				db
					.prepare(
						"select id, platinum pp,gold gp,silver sp,copper cp from inventories where slug='hellfire-club' collate binary",
					)
					.all()
					.map(({ id, ...coins }) => ({ id, coins })),
			);
			const rows = db
				.prepare("select * from items where inventory_id=? order by id")
				.all(source.id);
			const history = archiveSchema.parse(
				db.prepare("select * from history_entries where inventory_id=? order by id").all(source.id),
			);
			const warnings: string[] = [];
			const items = rows.map((row) => {
				const key = id.parse(row.id);
				try {
					z.literal(0).parse(row.is_standard_item);
					const properties =
						row.properties === null ? null : JSON.parse(z.string().parse(row.properties));
					if (properties === null) warnings.push(`${key} defaults properties to {}`);
					if (!row.category) warnings.push(`${key} defaults category to Misc`);
					const url = z.string().nullable().parse(row.thumbnail_url);
					const safe =
						url &&
						z.url({ protocol: /^https$/ }).safeParse(url).success &&
						!new URL(url).username &&
						!new URL(url).password;
					if (url && !safe) warnings.push(`${key} omits unsafe thumbnail`);
					return InventoryItemBaseSchema.parse({
						...row,
						category: row.category || "Misc",
						properties: properties ?? {},
						estimatedValue: row.estimated_value,
						thumbnailUrl: safe ? url : null,
					});
				} catch (error) {
					throw new Error(`Invalid legacy item ${key} ${String(error)}`);
				}
			});
			const report = {
				...source,
				digest: digest({ source, rows, history }),
				stacks: items.length,
				units: items.reduce((sum, i) => sum + i.quantity, 0),
				historyRows: history.length,
				warnings,
				items,
			};
			return { report, history };
		} finally {
			db.close();
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
