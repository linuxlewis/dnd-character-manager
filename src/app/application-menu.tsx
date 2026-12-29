import {
	ActionIcon,
	Anchor,
	Button,
	CopyButton,
	Group,
	Menu,
	Modal,
	Stack,
	Switch,
	Text,
	TextInput,
} from "@mantine/core";
import { useMergedRef } from "@mantine/hooks";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { type Ref, useRef, useState } from "react";
import {
	apiMutations,
	apiQueries,
	type CurrentUserResponse,
} from "../generated/api-client.generated.js";
import { MagicLinkLoginForm } from "./magic-link-login.js";

export function ApplicationMenu({
	currentUser,
	triggerRef,
	characterId,
}: {
	currentUser?: CurrentUserResponse["user"] | null;
	characterId?: string;
	triggerRef?: Ref<HTMLButtonElement>;
}) {
	const localTriggerRef = useRef<HTMLButtonElement>(null);
	const mergedTriggerRef = useMergedRef(localTriggerRef, triggerRef);
	const [dialog, setDialog] = useState<"about" | "share" | "login" | null>(null);
	const queryClient = useQueryClient();
	const signOutMutation = useMutation({
		...apiMutations.signOutCurrentUser(),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: ["api"] });
			await queryClient.ensureQueryData(apiQueries.getCurrentUser());
		},
	});
	return (
		<>
			<Menu shadow="md" width={240}>
				<Menu.Target>
					<ActionIcon
						ref={mergedTriggerRef}
						size={44}
						variant="subtle"
						color="gray"
						aria-label="Open account menu"
					>
						<UserRound size={22} aria-hidden="true" />
					</ActionIcon>
				</Menu.Target>
				<Menu.Dropdown>
					{currentUser && !currentUser.isAnonymous && (
						<Menu.Label>{currentUser.name || "Account"}</Menu.Label>
					)}
					{currentUser && !currentUser.isAnonymous && characterId && (
						<Menu.Item
							mih={44}
							component="a"
							href={`/api/characters/${encodeURIComponent(characterId)}/foundry`}
						>
							Export Foundry
						</Menu.Item>
					)}
					{characterId && (
						<Menu.Item mih={44} onClick={() => setDialog("share")}>
							Share
						</Menu.Item>
					)}
					{currentUser && !currentUser.isAnonymous ? (
						<Menu.Item
							mih={44}
							disabled={signOutMutation.isPending}
							onClick={() => signOutMutation.mutate()}
						>
							Sign out
						</Menu.Item>
					) : (
						<Menu.Item mih={44} onClick={() => setDialog("login")}>
							Sign in
						</Menu.Item>
					)}
					<Menu.Divider />
					<Menu.Item mih={44} onClick={() => setDialog("about")}>
						About
					</Menu.Item>
					<Menu.Item mih={44} component="a" href="/privacy">
						Privacy Policy
					</Menu.Item>
				</Menu.Dropdown>
			</Menu>
			<Modal
				classNames={{ body: "workspace-inputs" }}
				closeButtonProps={{
					size: 44,
					"aria-label":
						dialog === "share"
							? "Close share dialog"
							: dialog === "login"
								? "Close sign in dialog"
								: "Close about dialog",
				}}
				opened={dialog !== null}
				onClose={() => {
					setDialog(null);
					localTriggerRef.current?.focus({ preventScroll: true });
				}}
				title={dialog === "share" ? "Share character" : dialog === "login" ? "Sign in" : "About"}
				centered
			>
				{dialog === "share" && characterId ? (
					<ShareDialog key={characterId} characterId={characterId} />
				) : dialog === "login" ? (
					<MagicLinkLoginForm onSignedIn={() => setDialog(null)} />
				) : (
					<Stack>
						<Text fw={700}>D&amp;D Character Manager</Text>
						<Text>A free community character management tool.</Text>
						<Text size="sm">
							D&amp;D and related marks belong to their respective owners. This unofficial service
							is not affiliated with or endorsed by the game's publisher.
						</Text>
						<Anchor href="/privacy">Privacy Policy</Anchor>
					</Stack>
				)}
			</Modal>
		</>
	);
}

function ShareDialog({ characterId }: { characterId: string }) {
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
