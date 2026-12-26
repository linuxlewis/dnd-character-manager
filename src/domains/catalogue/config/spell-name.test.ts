import { expect, it } from "vitest";
import { canonicalSpellName, spellNameSlug } from "./spell-name.js";

it("matches punctuation variants across sources and keeps stable spell IDs", () => {
	expect(canonicalSpellName("Blindness/Deafness")).toBe(canonicalSpellName("Blindness Deafness"));
	expect(spellNameSlug("Dragon’s Breath")).toBe(spellNameSlug("Dragon's Breath"));
});
