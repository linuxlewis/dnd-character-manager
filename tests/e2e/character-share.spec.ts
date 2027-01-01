import { expect, test } from "@playwright/test";
import { prepareMobileWorkspace } from "./mobile-workspace-fixture.js";

test("share a character with a signed-out reader and revoke access", async ({ page, browser }) => {
	const { path } = await prepareMobileWorkspace(page);
	await page.goto(path);
	await page.getByRole("button", { name: "Open account menu" }).click();
	await page.getByRole("menuitem", { name: "Share", exact: true }).click();
	await page.getByRole("switch", { name: "Public link" }).click();
	const link = page.getByLabel("Read-only link");
	await expect(link).toBeVisible();
	const url = await link.inputValue();
	const reader = await browser.newPage();
	expect((await reader.goto(url))?.status()).toBe(200);
	await expect(reader.getByRole("heading", { name: "Mira Thorn" })).toBeVisible();
	await expect(reader.getByText(/^Light/)).toBeVisible();
	await expect(reader.getByText("Lay on Hands")).toBeVisible();
	await expect(reader.getByText("Inventory")).toHaveCount(0);
	await reader.setViewportSize({ width: 390, height: 844 });
	expect(await reader.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
		390,
	);
	await page.getByRole("switch", { name: "Include inventory" }).click();
	await expect(page.getByRole("switch", { name: "Include inventory" })).toBeChecked();
	await reader.reload();
	await expect(reader.getByText("Quarterstaff", { exact: false })).toBeVisible();
	await expect(reader.getByText(/12 GP/)).toBeVisible();
	await page.getByRole("button", { name: "Regenerate link" }).click();
	await page.getByRole("button", { name: "Create new link" }).click();
	await expect(link).not.toHaveValue(url);
	expect((await reader.reload())?.status()).toBe(404);
	expect((await reader.goto(await link.inputValue()))?.status()).toBe(200);
	await expect(reader.getByText(/12 GP/)).toBeVisible();
	await page.getByRole("switch", { name: "Public link" }).click();
	await expect(link).toHaveCount(0);
	expect((await reader.reload())?.status()).toBe(404);
	await expect(reader.locator("body")).toHaveText("Not found");
	await reader.close();
});
