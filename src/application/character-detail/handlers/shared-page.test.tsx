import { expect, it } from "vitest";
import { renderSharedCharacter } from "./shared-page.js";

it("escapes player text in the sheet and link preview", () => {
	const scores = {
		strength: 10,
		dexterity: 10,
		constitution: 10,
		intelligence: 10,
		wisdom: 10,
		charisma: 10,
	};
	const html = renderSharedCharacter({
		name: 'Mira"><script>alert(1)</script>',
		className: "Wizard",
		level: 3,
		health: { currentHp: 12, maxHp: 24, effectiveMaxHp: 24, temporaryHp: 0 },
		scores,
		modifiers: {
			strength: 0,
			dexterity: 0,
			constitution: 0,
			intelligence: 0,
			wisdom: 0,
			charisma: 0,
		},
		saves: [],
		skills: [],
		spells: [],
		features: [],
	});
	expect(html).toContain('property="og:title" content="Mira&quot;');
	expect(html).toContain('property="og:description"');
	expect(html).not.toContain("<script>");
});
