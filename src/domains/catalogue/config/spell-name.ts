export function canonicalSpellName(name: string) {
	return name
		.normalize("NFKD")
		.toLowerCase()
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[\u2019']/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

export function spellNameSlug(name: string) {
	return canonicalSpellName(name).replaceAll(" ", "-");
}
