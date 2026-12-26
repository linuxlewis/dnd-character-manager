import {
	Alert,
	Box,
	Button,
	Group,
	Modal,
	Select,
	Stack,
	Text,
	Textarea,
	TextInput,
} from "@mantine/core";
import { useDebouncedValue, useMediaQuery } from "@mantine/hooks";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiClient, apiMutations, apiQueryKeys } from "../../../generated/api-client.generated.js";
import type { DndSpellSearchResult } from "../types/index.js";
import { SpellSearchDetails } from "./spell-search-details.js";
import { SpellSearchResult } from "./spell-search-result.js";
import classes from "./spell-search-result.module.css";
import { formatSpellLevel } from "./spell-slot-format.js";

export function SpellSearchModal({
	characterId,
	slotLevel,
	onClose,
	withinPortal = true,
}: {
	characterId: string;
	slotLevel: number;
	onClose: () => void;
	withinPortal?: boolean;
}) {
	const mobile = useMediaQuery("(max-width: 47.999em)");
	const [selected, setSelected] = useState<DndSpellSearchResult | null>(null);
	const customInput = useRef<HTMLInputElement>(null);
	const [custom, setCustom] = useState(false);
	const [customName, setCustomName] = useState("");
	const [customLevel, setCustomLevel] = useState(String(slotLevel));
	const [customDescription, setCustomDescription] = useState("");
	const detailsTrigger = useRef<HTMLButtonElement | null>(null);
	const [query, setQuery] = useState("");
	const input = query.trim();
	const [debounced] = useDebouncedValue(input, 300);
	const queryText = input === debounced ? debounced : "";
	const search = useQuery({
		queryKey: ["characterSpellSearch", characterId, slotLevel, queryText],
		queryFn: () =>
			apiClient.searchCharacterSpells({ characterId }, { slotLevel, query: queryText }),
		enabled: !custom && queryText.length > 0,
		retry: false,
	});
	const queryClient = useQueryClient();
	const save = useMutation({
		...apiMutations.saveCharacterSpell(),
		onSuccess: (response, variables) => {
			queryClient.setQueryData(
				apiQueryKeys.listCharacterSpells({ characterId: variables.params.characterId }),
				response,
			);
			onClose();
		},
	});
	function backToSearch() {
		setSelected(null);
		if (custom) save.reset();
		setCustom(false);
		requestAnimationFrame(() => detailsTrigger.current?.focus({ preventScroll: true }));
	}
	const pending = search.isFetching || save.isPending;
	const results = queryText ? (search.data?.spells ?? []) : [];
	return (
		<Modal
			closeButtonProps={{
				"aria-label": selected || custom ? "Back to spell search" : "Close add spell dialog",
				size: "xl",
				disabled: save.isPending,
			}}
			fullScreen={mobile}
			size="lg"
			onClose={() => {
				if (save.isPending) return;
				if (selected || custom) backToSearch();
				else onClose();
			}}
			opened
			closeOnEscape={!save.isPending}
			closeOnClickOutside={!save.isPending}
			title={
				selected?.name ??
				(custom ? "Create custom spell" : null) ??
				(slotLevel === 0 ? "Add cantrip or feature" : `Add spell to ${formatSpellLevel(slotLevel)}`)
			}
			transitionProps={{ duration: 0 }}
			withinPortal={withinPortal}
		>
			{selected && (
				<SpellSearchDetails characterId={characterId} spell={selected} onBack={backToSearch} />
			)}
			{custom && (
				<Stack gap="md" className="workspace-inputs">
					<TextInput
						size="md"
						disabled={save.isPending}
						ref={customInput}
						label="Spell name"
						maxLength={120}
						required
						value={customName}
						onChange={(event) => setCustomName(event.currentTarget.value)}
					/>
					<Select
						size="md"
						disabled={save.isPending}
						allowDeselect={false}
						label="Spell level"
						data={Array.from({ length: slotLevel || 1 }, (_, index) => ({
							value: String(slotLevel === 0 ? 0 : index + 1),
							label: slotLevel === 0 ? "Cantrip" : formatSpellLevel(index + 1),
						}))}
						value={customLevel}
						onChange={(value) => setCustomLevel(value ?? String(slotLevel))}
					/>
					<Textarea
						size="md"
						disabled={save.isPending}
						label="Description (optional)"
						maxLength={4000}
						minRows={4}
						value={customDescription}
						onChange={(event) => setCustomDescription(event.currentTarget.value)}
					/>
					{save.error && (
						<Alert color="red" title="Spell could not be saved" variant="light">
							Try saving the spell again.
						</Alert>
					)}
					<Group justify="flex-end">
						<Button mih={44} variant="default" disabled={save.isPending} onClick={backToSearch}>
							Back to search
						</Button>
						<Button
							className="workspace-primary-action"
							mih={44}
							loading={save.isPending}
							disabled={!customName.trim()}
							onClick={() =>
								save.mutate({
									params: { characterId },
									body: {
										slotLevel,
										source: "custom",
										name: customName.trim(),
										level: Number(customLevel),
										description: customDescription.trim(),
									},
								})
							}
						>
							Save custom spell
						</Button>
					</Group>
				</Stack>
			)}
			<Box display={selected || custom ? "none" : undefined}>
				<Stack gap="md" className="workspace-inputs">
					<Button
						mih={44}
						variant="default"
						disabled={save.isPending}
						onClick={(event) => {
							detailsTrigger.current = event.currentTarget;
							save.reset();
							setCustom(true);
							requestAnimationFrame(() => customInput.current?.focus());
						}}
					>
						Create custom spell
					</Button>
					<TextInput
						data-autofocus
						disabled={save.isPending}
						label={slotLevel === 0 ? "Search cantrips and features" : "Search spells"}
						onChange={(event) => setQuery(event.currentTarget.value)}
						placeholder={slotLevel === 0 ? "Name" : "Spell name"}
						size="md"
						value={query}
					/>
					{search.error && queryText && (
						<Alert color="red" title="Spell search unavailable" variant="light">
							<Button
								mih={44}
								onClick={() => search.refetch()}
								loading={search.isFetching}
								variant="subtle"
							>
								Retry search
							</Button>
						</Alert>
					)}
					{save.error && (
						<Alert color="red" title="Spell could not be saved" variant="light">
							<Button
								onClick={() => {
									if (save.variables) save.mutate(save.variables);
								}}
								mih={44}
								loading={save.isPending}
								variant="subtle"
							>
								Retry saving spell
							</Button>
						</Alert>
					)}
					<Stack gap="xs" className={classes.results} data-testid="spell-search-results">
						{pending ? (
							<Text c="dimmed" size="sm">
								{save.isPending ? "Adding spell..." : "Searching..."}
							</Text>
						) : queryText && !search.error && results.length === 0 ? (
							<Text c="dimmed" size="sm">
								No spells found.
							</Text>
						) : (
							results.map((spell) => (
								<SpellSearchResult
									key={`${spell.source}:${spell.index}`}
									characterId={characterId}
									spell={spell}
									disabled={pending}
									onSeeMore={(event) => {
										detailsTrigger.current = event.currentTarget;
										setSelected(spell);
									}}
									onAdd={() =>
										save.mutate({
											params: { characterId },
											body: { slotLevel, spellIndex: spell.index, source: spell.source },
										})
									}
								/>
							))
						)}
					</Stack>
				</Stack>
			</Box>
		</Modal>
	);
}
