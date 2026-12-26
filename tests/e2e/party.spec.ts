import { expect, type Page, test } from "@playwright/test";
import { readLatestSignInEmail } from "../support/email-outbox.js";

async function openRoster(page: Page) {
	await page.getByRole("button", { name: "Open account menu" }).click();
	await page.getByRole("menuitem", { name: "Parties" }).click();
}
async function signIn(page: Page, alias: string) {
	const email = `party-${crypto.randomUUID()}@example.test`;
	await page.goto("/characters");
	await page.getByRole("button", { name: "Sign in" }).click();
	await page.getByRole("textbox", { name: "Email" }).fill(email);
	await page.getByRole("button", { name: "Email sign-in link" }).click();
	await expect(page.getByText("Sign-in link sent")).toBeVisible();
	await page.goto(readLatestSignInEmail(email).link);
	await openRoster(page);
	await page.getByLabel("Display name").fill(alias);
}

test("two signed-in players reopen a private roster", async ({ page, browser }) => {
	const guest = await browser.newPage({ viewport: { width: 375, height: 812 } });
	try {
		await signIn(page, "Ada");
		await page.getByLabel("Party name").fill("Night watch");
		await page.getByRole("button", { name: "Create party" }).click();
		await page.getByRole("button", { name: "Invite a player" }).click();
		const code = await page.getByLabel("Single-use invitation").inputValue();
		await signIn(guest, "Mira");
		await guest.getByLabel("Invitation code").fill(code);
		await guest.getByRole("button", { name: "Join party" }).click();
		await expect(guest.getByText("Night watch")).toBeVisible();
		for (const player of [guest, page]) {
			await player.reload();
			await openRoster(player);
			await expect(player.getByText("Night watch")).toBeVisible();
			await expect(player.getByText(/^Ada.*Owner/)).toBeVisible();
			await expect(player.getByText(/^Mira/)).toBeVisible();
		}
	} finally {
		await guest.close();
	}
});
