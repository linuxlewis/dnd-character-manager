import { describe, expect, it } from "vitest";
import { loadDndDataSpellSeeds } from "./dnd-data-spell-source.js";

describe("dnd-data spell source", () => {
	it("loads the pinned 2024 PHB, Tasha's, and Xanathar's records", async () => {
		const entries = await loadDndDataSpellSeeds();
		const count = (book: string) => entries.filter((entry) => entry.book === book).length;
		expect(count("Player's Handbook (2024)")).toBe(391);
		expect(count("Tasha's Cauldron of Everything")).toBe(21);
		expect(count("Xanathar's Guide to Everything")).toBe(95);
		expect(entries).toHaveLength(507);
		for (const [name, level, book] of [
			["Aura of Vitality", 3, "Player's Handbook (2024)"],
			["Spirit Shroud", 3, "Tasha's Cauldron of Everything"],
			["Find Greater Steed", 4, "Xanathar's Guide to Everything"],
		] as const) {
			expect(entries.find((entry) => entry.seed.name === name)).toMatchObject({
				book,
				seed: { level, source: "dnd-data", pack: "dnd-data-spells" },
			});
		}
	});
});
