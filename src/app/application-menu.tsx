import {
	ActionIcon,
	Anchor,
	Avatar,
	Button,
	Group,
	Menu,
	Modal,
	Paper,
	Stack,
	Text,
	TextInput,
} from "@mantine/core";
import { useMergedRef } from "@mantine/hooks";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { type Ref, useRef, useState } from "react";
import {
	apiClient,
	apiMutations,
	apiQueries,
	type CurrentUserResponse,
} from "../generated/api-client.generated.js";
import { MagicLinkLoginForm } from "./magic-link-login.js";

export function ApplicationMenu({
	currentUser,
	triggerRef,
	showAvatar,
}: {
	currentUser?: CurrentUserResponse["user"] | null;
	showAvatar?: boolean;
	triggerRef?: Ref<HTMLButtonElement>;
}) {
	const localTriggerRef = useRef<HTMLButtonElement>(null);
	const mergedTriggerRef = useMergedRef(localTriggerRef, triggerRef);
	const [dialog, setDialog] = useState<"about" | "party" | "login" | null>(null);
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
						{showAvatar ? (
							<Avatar color="bloodstone" radius="xl" size="md" variant="light">
								{currentUser?.name.trim().charAt(0).toUpperCase() || "A"}
							</Avatar>
						) : (
							<UserRound size={22} aria-hidden="true" />
						)}
					</ActionIcon>
				</Menu.Target>
				<Menu.Dropdown>
					{currentUser && !currentUser.isAnonymous ? (
						<>
							<Menu.Item mih={44} onClick={() => setDialog("party")}>
								Parties
							</Menu.Item>
							<Menu.Label>{currentUser.name || "Account"}</Menu.Label>
							<Menu.Item
								mih={44}
								disabled={signOutMutation.isPending}
								onClick={() => signOutMutation.mutate()}
							>
								Sign out
							</Menu.Item>
						</>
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
						dialog === "party"
							? "Close parties"
							: dialog === "login"
								? "Close sign in dialog"
								: "Close about dialog",
				}}
				opened={dialog !== null}
				onClose={() => {
					setDialog(null);
					localTriggerRef.current?.focus({ preventScroll: true });
				}}
				title={dialog === "party" ? "Parties" : dialog === "login" ? "Sign in" : "About"}
				centered
			>
				{dialog === "party" && currentUser && !currentUser.isAnonymous ? (
					<PartyRoster key={currentUser.id} userId={currentUser.id} />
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

function PartyRoster({ userId }: { userId: string }) {
	const [alias, setAlias] = useState("");
	const [name, setName] = useState("");
	const [code, setCode] = useState("");
	const options = apiQueries.listParties();
	const roster = useQuery({
		queryFn: () => apiClient.listParties(),
		queryKey: [...options.queryKey, userId],
		gcTime: 0,
		refetchInterval: 15000,
	});
	const update = useMutation({
		...apiMutations.changeParty(),
		gcTime: 0,
		onSuccess: (_, input) => {
			if (input.action === "join") setCode("");
			if (input.action === "create") setName("");
		},
		onSettled: async () => {
			await roster.refetch();
		},
	});
	return (
		<Stack>
			{roster.isPending && <Text>Loading parties…</Text>}
			{roster.isError && <Text role="alert">Could not load parties. Reopen to retry.</Text>}
			{update.isError && (
				<Text role="alert">
					Could not update the party. Check your membership or ask for a fresh invitation.
				</Text>
			)}
			{!roster.isError &&
				roster.data?.parties.map((p) => (
					<Paper key={p.id} withBorder p="md">
						<Stack gap="xs">
							<Text fw={700}>{p.name}</Text>
							{p.members.map((m) => (
								<Group key={m.id} justify="space-between">
									<Text style={{ overflowWrap: "anywhere" }}>
										{m.alias}
										{m.self ? " (you)" : ""}
										{m.role === "owner" ? " · Owner" : ""}
									</Text>
									{p.owner && !m.self && (
										<Button
											variant="subtle"
											color="red"
											disabled={update.isPending}
											onClick={() =>
												update.mutate({ action: "remove", partyId: p.id, memberId: m.id })
											}
										>
											Remove {m.alias}
										</Button>
									)}
								</Group>
							))}
							{p.owner ? (
								p.invitation ? (
									<>
										{update.data?.partyId === p.id && update.data.code && (
											<TextInput
												readOnly
												label="Single-use invitation"
												description="Copy now and share privately. This code is shown once."
												value={update.data.code}
												onFocus={(e) => e.target.select()}
											/>
										)}
										<Text size="sm">
											Invitation expires {new Date(p.invitation.expiresAt).toLocaleString()}
										</Text>
										<Button
											variant="light"
											disabled={update.isPending}
											onClick={() => {
												if (p.invitation)
													update.mutate({
														action: "revoke",
														partyId: p.id,
														invitationId: p.invitation.id,
													});
											}}
										>
											Revoke invitation
										</Button>
									</>
								) : (
									<Button
										disabled={update.isPending}
										onClick={() => update.mutate({ action: "invite", partyId: p.id })}
									>
										Invite a player
									</Button>
								)
							) : (
								<Button
									variant="light"
									disabled={update.isPending}
									onClick={() => update.mutate({ action: "leave", partyId: p.id })}
								>
									Leave party
								</Button>
							)}
						</Stack>
					</Paper>
				))}
			<Text fw={600}>Create or join a private party</Text>
			<Text size="sm">
				Only your display name is shared. Your characters and bags stay private.
			</Text>
			<TextInput
				label="Display name"
				maxLength={40}
				value={alias}
				onChange={(e) => setAlias(e.target.value)}
			/>
			<TextInput
				label="Party name"
				maxLength={80}
				value={name}
				onChange={(e) => setName(e.target.value)}
			/>
			<Button
				disabled={!alias.trim() || !name.trim() || update.isPending}
				onClick={() => update.mutate({ action: "create", name, alias })}
			>
				Create party
			</Button>
			<TextInput label="Invitation code" value={code} onChange={(e) => setCode(e.target.value)} />
			<Button
				variant="light"
				disabled={!alias.trim() || !code.trim() || update.isPending}
				onClick={() => update.mutate({ action: "join", code, alias })}
			>
				Join party
			</Button>
		</Stack>
	);
}
