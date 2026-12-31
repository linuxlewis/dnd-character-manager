import { Button, CopyButton, Group, Stack, Switch, Text, TextInput } from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiMutations, apiQueries } from "../../../generated/api-client.generated.js";
export function CharacterShareSettings({ characterId }: { characterId: string }) {
	const params = { characterId };
	const options = apiQueries.getCharacterShare(params);
	const client = useQueryClient();
	const [confirm, setConfirm] = useState(false);
	const share = useQuery({ ...options, gcTime: 0 });
	const update = useMutation({
		...apiMutations.updateCharacterShare(),
		onSuccess: (data) => {
			client.setQueryData(options.queryKey, data);
			setConfirm(false);
		},
	});
	if (share.isError) return <Text role="alert">Could not load sharing settings.</Text>;
	if (!share.data) return <Text>Loading sharing settings…</Text>;
	const { token, includeInventory } = share.data;
	const url = token ? `${window.location.origin}/s/${token}` : "";
	const busy = update.isPending || share.isFetching;
	return (
		<Stack>
			<Switch
				size="md"
				label="Public link"
				description="Anyone with the link can view this character and future changes."
				checked={!!token}
				disabled={busy}
				onChange={() => update.mutate({ params, body: { action: token ? "disable" : "enable" } })}
			/>
			{token && (
				<>
					<Group gap="xs" align="end" wrap="nowrap">
						<TextInput
							style={{ flex: 1, minWidth: 0 }}
							label="Read-only link"
							readOnly
							value={url}
							onFocus={(event) => event.currentTarget.select()}
						/>
						<CopyButton key={token} value={url}>
							{({ copy, copied }) => (
								<Button h={44} onClick={copy}>
									{copied ? "Copied" : "Copy link"}
								</Button>
							)}
						</CopyButton>
					</Group>
					<Switch
						size="md"
						label="Include inventory"
						description="Show item names, quantities and coins."
						checked={includeInventory}
						disabled={busy}
						onChange={() =>
							update.mutate({
								params,
								body: { action: "inventory", includeInventory: !includeInventory },
							})
						}
					/>
					{confirm ? (
						<>
							<Text size="sm">The old link will stop working immediately.</Text>
							<Group justify="end">
								<Button variant="default" h={44} onClick={() => setConfirm(false)}>
									Cancel
								</Button>
								<Button
									h={44}
									disabled={busy}
									onClick={() => update.mutate({ params, body: { action: "regenerate" } })}
								>
									Create new link
								</Button>
							</Group>
						</>
					) : (
						<Button variant="default" h={44} onClick={() => setConfirm(true)}>
							Regenerate link
						</Button>
					)}
				</>
			)}
			{update.isError && <Text role="alert">Could not update sharing. Please try again.</Text>}
		</Stack>
	);
}
