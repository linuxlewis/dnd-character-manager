import { expect, test } from "@playwright/test";

test("add, view, and remove a custom cantrip", async ({ page }) => {
	const created = await page.request.post("/api/characters", {
		data: { name: "Custom spell journey", className: "Wizard", level: 3, maxHp: 20 },
	});
	expect(created.status()).toBe(201);
	const id = (await created.json()).character.id;
	await page.goto(`/characters/${id}/spells`);
	await page.getByRole("button", { name: "Add cantrip or feature", exact: true }).click();
	await page.getByRole("button", { name: "Create custom spell" }).click();
	await page.getByRole("textbox", { name: "Spell name" }).fill("Star Thread");
	await page
		.getByRole("textbox", { name: "Description (optional)" })
		.fill("Threads of blue light.");
	await page.getByRole("button", { name: "Save custom spell" }).click();
	await expect(page.getByRole("button", { name: "View Star Thread details" })).toBeVisible();
	await page.reload();
	await page.getByRole("button", { name: "View Star Thread details" }).click();
	await expect(page.getByRole("dialog")).toContainText("Custom spell cantrip");
	await expect(page.getByRole("dialog")).toContainText("Threads of blue light.");
	await page.getByRole("button", { name: "Close spell dialog" }).click();
	await page.getByRole("button", { name: "Edit spells" }).click();
	await page.getByRole("button", { name: "Remove Star Thread" }).click();
	await page.getByRole("button", { name: "Remove spell" }).click();
	await expect(page.getByRole("button", { name: "View Star Thread details" })).toHaveCount(0);
});
