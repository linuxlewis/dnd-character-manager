import assert from "node:assert/strict";
import type postgres from "postgres";
import { z } from "zod";
import { CurrencyBalanceSchema } from "../src/domains/inventory/types/index.js";
import { archiveSchema, digest, type snapshot } from "./legacy-source.js";

const installation = "dnd-inventory-manager";
const receipt = z.object({
	character_id: z.uuid(),
	owner_id: z.uuid(),
	snapshot: z.string(),
	approval: z.string(),
	imported_at: z.date(),
});
const scopeRow = z.object({ id: z.uuid() });
const stacks = z.array(
	z.object({ id: z.uuid(), name: z.string(), quantity: z.int(), state: z.string() }),
);
const balances = z.array(CurrencyBalanceSchema).max(1);
const empty = { cp: 0, sp: 0, gp: 0, pp: 0 };

export async function runImport(
	sql: postgres.Sql,
	token: string,
	source: ReturnType<typeof snapshot> | null,
	approval?: string,
) {
	return sql.begin(
		approval ? "read write" : "isolation level repeatable read read only",
		async (tx) => {
			const lock = approval ? tx`for update` : tx``;
			const [owner] = z.tuple([scopeRow]).parse(
				await tx`
						select u.id
						from "user" u
						join "session" s on u.id=s.user_id
						where s.token=${token} and s.expires_at>now() and not u.is_anonymous ${lock}
					`,
			);
			if (!source) {
				const entries = await tx`
						select a.entries
						from legacy_inventory_archives a
						join legacy_inventory_imports i using(installation,source_id)
						join characters c on c.id=a.character_id
						where c.user_id=${owner.id} and i.owner_id=${owner.id}
					`;
				return {
					label: "Legacy group activity (unknown actors)",
					archives: z.array(z.object({ entries: archiveSchema })).parse(entries),
				};
			}
			const characters = z
				.array(scopeRow.extend({ name: z.string() }))
				.parse(await tx`select id,name from characters where user_id=${owner.id} ${lock}`);
			const character = characters[0];
			if (!character || characters.length !== 1)
				throw Error("Expected exactly one owned character");
			const { report, history } = source;
			const prior = z.array(receipt).parse(
				await tx`
						select *
						from legacy_inventory_imports
						where installation=${installation} and source_id=${report.id}
					`,
			)[0];
			if (prior) {
				if (
					prior.owner_id !== owner.id ||
					prior.character_id !== character.id ||
					prior.snapshot !== report.digest ||
					(approval && approval !== prior.approval)
				)
					throw Error("Source already imported with different approval or destination");
				return { character, receipt: prior };
			}
			const scope = z
				.array(scopeRow)
				.max(1)
				.parse(
					await tx`select id from inventory_scopes where character_id=${character.id} ${lock}`,
				)[0];
			const scopeId = scope?.id ?? null;
			const readCoins = async (id: string | null) =>
				balances.parse(
					await tx`
						select copper cp,silver sp,gold gp,platinum pp
						from inventory_treasuries
						where inventory_scope_id=${id} ${lock}
					`,
				)[0];
			const readItems = async (id: string | null) =>
				stacks.parse(
					await tx`
						select id,name,quantity,to_jsonb(i)::text as state
						from inventory_items i
						where inventory_scope_id=${id} order by id ${lock}
					`,
				);
			const existing = await readItems(scopeId);
			const treasury = await readCoins(scopeId);
			const before = treasury ?? empty;
			const { cp, sp, gp, pp } = report.coins;
			const after = CurrencyBalanceSchema.parse({
				cp: before.cp + cp,
				sp: before.sp + sp,
				gp: before.gp + gp,
				pp: before.pp + pp,
			});
			const expected = digest({
				installation,
				owner,
				character,
				scopeId,
				existing,
				treasury,
				report,
			});
			if (!approval) {
				const names = new Set(existing.map((i) => i.name.trim().toLowerCase()));
				return {
					character,
					before,
					incoming: report,
					after,
					possibleCopies: report.items
						.filter((i) => names.has(i.name.trim().toLowerCase()))
						.map((i) => i.name),
					approval: expected,
				};
			}
			assert.equal(approval, expected, "Preview changed. Review a new preview.");
			const [result] = z.tuple([receipt]).parse(
				await tx`
						insert into legacy_inventory_imports (installation,source_id,character_id,owner_id,snapshot,approval)
						values (${installation}, ${report.id}, ${character.id}, ${owner.id}, ${report.digest}, ${approval})
						returning *
					`,
			);
			const target =
				scopeId ??
				z
					.tuple([scopeRow])
					.parse(
						await tx`insert into inventory_scopes(character_id) values (${character.id}) returning id`,
					)[0].id;
			const quantities = new Map(existing.map((i) => [i.id, i.quantity]));
			for (const i of report.items) {
				const [added] = z.tuple([scopeRow]).parse(
					await tx`
						insert into inventory_items(inventory_scope_id,name,type,category,rarity,description,quantity,weight,estimated_value,notes,thumbnail_url,properties,is_equipped)
						values (${target}, ${i.name}, ${i.type}, ${i.category}, ${i.rarity ?? null}, ${i.description ?? null},
						    ${i.quantity}, ${i.weight ?? null}, ${i.estimatedValue ?? null}, ${i.notes ?? null},
						    ${i.thumbnailUrl ?? null}, ${JSON.stringify(i.properties)}::text::jsonb,false)
						returning id
					`,
				);
				quantities.set(added.id, i.quantity);
			}
			await tx`
				insert into inventory_treasuries(inventory_scope_id,copper,silver,gold,platinum)
				values (${target}, ${cp}, ${sp}, ${gp}, ${pp})
				on conflict(inventory_scope_id)
				do update set copper=inventory_treasuries.copper+excluded.copper,
				    silver=inventory_treasuries.silver+excluded.silver,
				    gold=inventory_treasuries.gold+excluded.gold,
				    platinum=inventory_treasuries.platinum+excluded.platinum,
				    updated_at=now()
			`;
			const details = {
				changes: { old: before, new: after },
				note: `Imported hellfire-club inventory: ${report.stacks} stacks, ${report.units} units and legacy coins.`,
			};
			await tx`
				insert into inventory_history_entries(inventory_scope_id,actor_user_id,action,entity_type,details)
				values (${target}, ${owner.id},'currency_updated','currency', ${JSON.stringify(details)}::text::jsonb)
			`;
			const [archive] = z.tuple([z.object({ entries: archiveSchema })]).parse(
				await tx`
						insert into legacy_inventory_archives(installation,source_id,character_id,entries)
						values (${installation}, ${report.id}, ${character.id}, ${JSON.stringify(history)}::text::jsonb)
						returning entries
					`,
			);
			assert.deepEqual(archive.entries, history);
			assert.deepEqual(await readCoins(target), after);
			assert.deepEqual(
				new Map((await readItems(target)).map((i) => [i.id, i.quantity])),
				quantities,
			);
			return { character, receipt: result };
		},
	);
}
