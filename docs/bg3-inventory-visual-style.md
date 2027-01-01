# A more readable bag, inspired by Baldur’s Gate 3

**Proposal for Sam.** Keep the name beside every item. Borrow BG3’s compact slots, stable corner counts and separate inspection surface so a player can answer “Who has two healing potions?” without opening a drawer. Reserve the drawer for “What does this one do?”

[PR #134](https://github.com/linuxlewis/dnd-character-manager/pull/134) owns party behavior, permissions and legacy import decisions. Party layouts below describe how to present that proposal if adopted. This document changes no behavior, data or allocations.

## What ships today

Source walkthrough of main at `d1b97fc`, from top to bottom.

1. The [personal workspace](../src/domains/inventory/ui/character-inventory-workspace.tsx) pairs Inventory with a history button. Activity opens on demand. The [treasury](../src/domains/inventory/ui/treasury-display.tsx) gets its own heading, Add funds and Spend controls, then four equal columns of labelled coin balances. It occupies the space before the first item control.
2. [Search items](../src/domains/inventory/ui/character-inventory.tsx) takes a name query beside Add item. [Wrapping text buttons](../src/domains/inventory/ui/inventory-filter-bar.tsx) show All, Equipment, Potion, Scroll, Consumable and Misc with counts. Each stack counts once regardless of quantity. Results use one column below Mantine’s small breakpoint and two above it.
3. Each [card](../src/domains/inventory/ui/item-card.tsx) has a rarity border and stripe, a 52 px thumbnail or type symbol, name, rarity and quantity badges. A smaller type icon repeats beside type and category. Weight in lb and estimated GP value share that line when available. Stat previews and an equipped marker can add height. There is no bag weight gauge.
4. The [right drawer](../src/domains/inventory/ui/item-detail-drawer.tsx) repeats the image at 44 px and shows badges, a two-column type/category/weight/value summary, then available description, key stats, properties, notes and catalogue provenance. Edit, equipment and delete controls follow the content.

## What BG3 puts where

These observations refer to the desktop layout in the linked screenshots. Controller layouts may differ.

- [Gamepressure’s annotated inventory, markers 5–7](https://www.gamepressure.com/baldurs-gate-iii/interface/zad9f7#NH2_2) shows character information on the left, the figure surrounded by equipment slots in the middle and the bag on the right. Gold sits high on the frame. Search and sort sit directly above the squares, carried weight against capacity below. The figure anchors ownership while small circular icons switch panels above it.
- [The filtered bag and action menu](https://www.gamepressure.com/baldurs-gate-iii/gfx/word/1923671593.jpg) show a named filter in the search strip, a sort glyph to its left, and quantities in the lower right of illustrated slots. Actions open beside the selection. The bag spends very little space on repeated labels. Similar objects depend heavily on distinct art.
- [The weapon comparison](https://www.gamepressure.com/baldurs-gate-iii/gfx/word/1923671578.jpg) in the [capacity guide](https://www.gamepressure.com/baldurs-gate-iii/is-there-capacity-limit/z6daa0) gives the name and rarity the upper left, art the upper right, then damage and effects, quieter flavour text, and weight and price along the foot. The equipped item appears alongside the candidate.
- Across these views, near-black recessed squares and smoky brown panels make painted objects look lit from above. Fine brass edges and small ornamental corners frame groups. Pale serif lettering, coloured titles, subdued secondary copy and bright white stack numbers establish emphasis even within a narrow panel.

## Recommended hierarchy

1. **Identify the bag.** Keep Inventory and Activity together. Compress Treasury into a wrapping line of exact PP, GP, SP and CP balances with a labelled Treasury control for funding and spending. Keep GP easy to locate in a fixed order. A player’s gold and the estimated sale value of gear answer different questions. Never sum them.
2. **Find an item.** Put search, a labelled sort menu (name, quantity, weight, value) and Add item directly above the counted type filters. Keep the existing order until a sort is chosen. Sort missing values last. Keep the active filter visible when results are empty.
3. **Scan a stack.** Use compact named rows with a square image, name and equipped state first. Put category and available weight/value in quieter text below. Move repeated stat lines to inspection. Keep separate rows for identical names. For example, two rows marked ×3 and ×2 mean two filter matches and five units.
4. **Read load separately.** Put a small weight summary below each character’s bag, independent of search. Only total once unit versus stack semantics are confirmed. If weights are per unit, three 0.5 lb items contribute 1.5 lb. Label incomplete sums “Known weight” with a missing count. Omit a capacity bar without an authoritative limit.
5. **Inspect on selection.** Lead with name, rarity, equipped state and quantity, then key stats and effects before prose. Group weight and estimated GP together, with explicit unit or stack labels. Keep notes and provenance last. On wide screens try a persistent right inspector if the bag remains readable. Otherwise retain the drawer.

For PR #134, use one search above side-by-side active bags on wide screens and collapsible groups on phones. Repeat the holder on every search hit. Keep permitted balances under their character. Give Camp chest its own item group without coins, equipment controls or a character load meter. Keep solo inventory independently usable.

## Recommended icon placement

| Location | Placement and purpose |
| --- | --- |
| Bag heading | Put an available portrait or initials left of the written name. Use a chest silhouette in the same position for camp. Avoid repeating portraits on every row. |
| Search and filters | Put the magnifier inside search. Put the existing sword, flask, scroll, sparkles and package symbols before their respective type labels, counts after. Keep All text-only. Drop decorative glyphs first if space runs out. |
| Stack | Centre art in a fixed leading square. Reuse the type fallback for missing or broken images. Put ×N on an opaque lower-right backing, moving long counts beside the name before they cover the art. Keep Equipped beside the name. |
| Inspector | Enlarge the same art beside the title. Keep labelled Edit and Equip/Unequip near the summary. Separate Delete below notes and retain confirmation. Keep bag actions out of the thumbnail hit area. |
| Future transfers | Put permitted Send to or Take into controls in inspection, Give coins by personal balances. Show source, destination and resulting counts in confirmation. Explain when unequipping is required. |

## Recommended artistic style

Start with the [existing design contract](./ui-design.md). Give the icon well a dark inset edge and a thin warm highlight to suggest worn metal. Use the current Mantine dark surfaces behind text. Reserve brass-like trim for bag boundaries, with small radii and no repeating filigree. Use original or licensed illustrations with consistent lighting and silhouettes.

Replace the full rarity stripe with a fine tint around the image and a readable rarity label. Preserve bloodstone for selection and actions, candle for XP and existing numeric accents, and a distinct keyboard focus outline. Keep Inter and tabular numerals. Try a restrained serif only for bag headings in a separate design review. Keep textures away from text and distinguish selection, rarity and equipped state without colour alone.

## What stays, especially on phones

Keep single-column reading, wrapping labels, retained search and filters, on-demand history, accessible editors and treasury previews. Open details by tap or keyboard and return focus to the same stack on close. No hover, drag or precision targeting required. Skip the full-body equipment figure on mobile.

Review with synthetic items at 320 px and 200% text with fallback fonts. Check 44 px targets, a long custom name, missing art, a four-digit quantity and an unavailable filter count. The name and count must remain readable without horizontal scrolling. On desktop, verify that opening details never obscures which bag owns the selection.

## Open questions for Sam

- Should desktop default to named rows too, or offer an optional square grid for art-heavy bags?
- Which facts must stay visible during play, especially damage or AC versus weight and price?
- Is one extra tap for Add funds and Spend worth bringing search higher on phones?
- Should the first visual pass stay entirely in Inter with subtle metal edges, or explore serif headings and richer illustrated frames?
