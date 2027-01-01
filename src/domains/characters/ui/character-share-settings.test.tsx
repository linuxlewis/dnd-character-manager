import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { apiQueries } from "../../../generated/api-client.generated.js";
import { CharacterShareSettings } from "./character-share-settings.js";

it("hides link and inventory controls when sharing is disabled", () => {
	const client = new QueryClient();
	const characterId = crypto.randomUUID();
	client.setQueryData(apiQueries.getCharacterShare({ characterId }).queryKey, {
		token: null,
		includeInventory: false,
	});
	const html = renderToStaticMarkup(
		<MantineProvider>
			<QueryClientProvider client={client}>
				<CharacterShareSettings characterId={characterId} />
			</QueryClientProvider>
		</MantineProvider>,
	);
	expect(html).toContain("Public link");
	expect(html).not.toContain("Include inventory");
	expect(html).not.toContain("Copy link");
});
