import type { DndSpellDetails, DndSpellSearchResult } from "../types/index.js";

/** Character-facing spell lookup contract; source integrations live in catalogue. */
export interface DndApiSpellClient {
	searchSpells(input: { slotLevel: number; query: string }): Promise<DndSpellSearchResult[]>;
	findSpell(spellIndex: string, source?: "spell" | "feature"): Promise<DndSpellSearchResult>;
	getSpellDetails(spellIndex: string, source?: "spell" | "feature"): Promise<DndSpellDetails>;
}

export class DndApiSpellClientError extends Error {
	constructor() {
		super("D&D spells could not be loaded.");
		this.name = "DndApiSpellClientError";
	}
}
