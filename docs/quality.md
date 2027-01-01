# Quality Tracking

Track the health of each domain and architectural layer. Update this when you improve or identify gaps.

## Grading Scale

- **A** — Well-tested, documented, clean architecture
- **B** — Functional, some test gaps or missing docs
- **C** — Works but needs attention (tech debt, poor coverage)
- **D** — Fragile, missing tests, known issues
- **F** — Broken or placeholder only

## Domain Grades

| Domain | Types | Config | Repo | Service | Runtime | UI | Overall | Notes |
|--------|-------|--------|------|---------|---------|----|---------|----|
| catalogue | A | A | A | A | A | N/A | A | C1 provenance/source encapsulation plus C2 typed Foundry equipment ingestion, deterministic item precedence, persisted seed audits, readiness behavior, local search/detail APIs, generated clients, and boundary/integration coverage |
| inventory | A | A | A | A | A | A | A | Owns currency calculations, scopes, items, treasury and history. R4b uses narrow identity access with transaction-bound ownership, current-state writes and atomic history; existing catalogue/browser coverage retained. [Evidence](./domain-inventory-ownership.md) |
| characters | B | B | B | B | B | B | B | Identity, class, level and XP only; narrow access/locking and identity initialization. Creation/detail composition belongs to application. [Access evidence](./domain-character-access-creation.md) |
| health | B | B | B | B | B | B | B | Owns HP/history, absolute updates, normalization, public initialization and UI. Real transaction/rollback/transfer and browser cache failure/retry coverage. [Backend](./domain-health-composition.md), [UI](./domain-health-ui.md) |
| spellcasting | B | B | B | B | B | B | B | Owns slots/spells/defaults/history and focused modal workflows. Contended writes, bounded remote revalidation, cache origin and failure/retry covered; no general lost-response protocol. [Backend](./domain-spellcasting-backend.md), [workflows](./domain-spell-workflows.md) |

Extracted domains retain the prior B assessment; moving files or adding tests does
not alone justify A. Inventory config is now graded explicitly because it owns
currency calculation/planning previously mixed into types/services. Schema
registration is covered across domains by the [17-table registry evidence](./domain-schema-registration.md).

Application composition is tracked separately: atomic character creation,
owner-filtered relational detail, page assembly and targeted health-cache updates
have unit/integration/browser coverage. See the [module map](./domain-refactor-module-map.md)
and [final integrated acceptance](./domain-refactor-acceptance.md).

## Cross-Cutting

| Provider | Grade | Notes |
| ---------- | ------- | ------- |
| auth | B | Better Auth anonymous sessions, magic-link plus hashed one-time-code sign-in (works from an installed iOS home-screen app) with per-email and per-IP rate limits, sign-out, anonymous character transfer on both paths, Resend delivery wiring, Postgres-backed tables, and current-state documentation are wired; the Resend sender domain must be verified before emails reach user inboxes |
| database | B | Postgres provider wired through Docker Compose stack |
| telemetry | B | Pino logger, request IDs, route timings, and stack log files are wired; metrics/traces are future work |
| openapi | B | Route contracts generate `openapi.generated.json` and a typed frontend client; broader coverage should grow as domains are added |
| pwa | B | Vite production builds emit a web manifest, service worker, installability icons, static asset MIME handling, and cache-header coverage for PWA update entry points; offline API data is intentionally out of scope |
| production | B | Node 24 multi-stage Docker image and production Compose stack are documented; local production deploy verifies public PWA cache headers; deployment hardening remains environment-specific |
| feature-flags | D | Placeholder |

## Mobile Workspace Validation

The main-based mobile refactor preserves the shipping Spells and Inventory functionality; the
deferred Attributes & Rolls feature is not included. Coverage now includes compact identity/XP/HP,
responsive section navigation, retained section state and query isolation, compact inventory and
spell presentation, on-demand health/inventory history, persistent editor actions, failed-draft retention, focus
trapping/return, enlarged text, numerical extremes, and section-local recovery. Existing mutation,
reconciliation, catalogue, and history-pagination journeys continue to run.

At clean candidate `b6d09ac` (application source `333f843`), the complete `pnpm test` gate passed
599 unit, 68 integration, and 40 browser tests. Static validation also passed. The orchestrator
independently reviewed 62 viewport screenshots and live focus behavior; this is separate evidence
from successful compilation or geometry assertions. See the
[validation record](./mobile-workspace-validation.md) and [testing procedure](./testing.md) for
the focused harness command, fixture details, and evidence requirements.

These captures are reviewed artifacts, not accepted pixel-comparison baselines. No pixel baselines
are established by this refactor; future baseline adoption or replacement requires independent
review. Physical iOS/Android browser, standalone installation, software keyboard, safe-area, and
rotation checks remain **NOT RUN** and must be recorded separately from Chromium emulation.
## Browser Fixture Reliability

The catalogue journey fixture now has one Playwright setup/teardown owner instead
of two per-spec advisory-lock owners. Lifecycle tests cover partial setup failure,
audit cleanup failure, client closure, and metadata validation; real catalogue
browser assertions remain unchanged. See [evidence](./catalogue-browser-fixture-lifecycle.md).

## Inventory Transactional Ownership

R4b adds real item/treasury production-mutation blocking proofs, service-precheck
ownership transfer races, denied-write state/history checks, and identity-only
authorization without health. Character-facing generic write bypasses are removed.
See [implementation and evidence](./domain-inventory-ownership.md).

## Health UI Ownership

R6 moves health presentation and application composition to their owners. Real
QueryClient isolation/no-entry tests and a browser 503/explicit retry/no-replay
journey cover focused health cache updates without unrelated feature requests.
The final strict boundary gate has zero findings. See [evidence](./domain-health-ui.md).

## Spellcasting UI Ownership

R8 relocates spell controls and their existing tests to spellcasting, exposed via
one public panel entrypoint used by application detail. All workflow bodies remain
unchanged; boundary reporting stays at zero findings. See [move evidence](./domain-spellcasting-ui.md).

## Spell Workflow Recovery

R9 gives existing spell modals ownership of local query/mutation failures and
explicit retries. Real browser scenarios cover pending guards, no automatic replay,
stale search isolation, original-character cache writes, and newer-dialog retention.
Slot failure survives unrelated view changes. See [evidence](./domain-spell-workflows.md).

## HP And Spell Search Previews (2026-09-14)

Healing and damage now show current/resulting HP, comparable bars, the actual delta,
the effective maximum including temporary HP, and zero/cap states. Spell search
results use fixed-height rows with two-line previews. Tapping a row adds the spell;
An info icon opens a full detail view, and Back restores the query, result scroll and
focus. Preview descriptions load only for visible rows through an owned-character
read endpoint. Full spell content is shared with the saved-spell detail view. The
spell-add flow has no instructional helper text.

Validation on the revised working candidate based on `4b09c36`: 713 unit and 98
integration tests pass. Browser validation includes the existing 52 journeys plus
a dedicated fixed-row, scroll-return and tap-to-add journey. Lint (including strict boundaries), generated API
freshness, build, documentation links and whitespace checks pass. Coverage includes
preview ownership, invalid queries, no save side effects when opening details,
keyboard navigation, detail failure/retry, health failure retention and capped healing. Actual healing,
damage, spell search and full detail screenshots were reviewed at 320, 390 and 1280 px;
the existing enlarged-text and numeric-extreme journeys also pass. Captures are
in the ignored `test-results/` outputs of `character-mobile-health.spec.ts` and
`mobile-spells.spec.ts`; they are review evidence, not pixel baselines.

The host's nearly full `/tmp` caused Chromium resource errors in two mobile tests,
also reproduced on unchanged `52b6bf3`. The successful full run used
`TMPDIR=/home/sbolgert/.cache/dnd-hp-preview-tmp pnpm test` after creating that
directory on disk. Docker also required an unused explicit subnet for the owned
test network because its default pool was exhausted; normal test cleanup removed
that network. No shared networks or production services were changed.
Physical-device keyboard and installed-mode checks remain unverified.

## Known Gaps

The character-action follow-up passed 599 unit, 68 integration and 40 browser tests at clean
`0fad2dc`. Coverage now verifies dedicated health-history access, exact identity/details/editor
focus restoration, successful and partial saves, and 320 px enlarged-text action containment.
Independent screenshot and live development review are recorded in the
[acceptance record](./mobile-workspace-acceptance.md#character-action-follow-up).
R7 gives spellcasting its own backend layers and adds actual contended slot-use,
configuration, owner-transfer, atomic-history rollback, and bounded remote-default
revalidation tests. Public boundary reporting remains clean. See
[implementation and validation evidence](./domain-spellcasting-backend.md).

R3 adds public schema registration checks, relation metadata tests, typed real
database/transaction related reads, populated-owner isolation, and lazy client
lifecycle coverage. The character-to-inventory UI finding present at R3 was
resolved in R6; final strict lint has zero findings. See [validation evidence](./domain-schema-registration.md).

R2a moves XP and currency operations into client-safe owning config modules,
retains history schema refinement behavior, and adds explicit XP bound and
lazy public-contract registration coverage. See [validation evidence](./domain-calculation-refactor.md).

- [x] R10 enables strict resolved-import enforcement in normal lint and CI.
  Executable fixtures prove the former relative-import bypass passes legacy gates
  and fails the actual package lint command; the clean control passes. Existing
  policy fixtures retain public-entrypoint, barrel, browser, and schema coverage.
  The eight migration findings and temporary export paths are resolved. SQL access
  through database handles still requires manual review; see
  [enforcement evidence and review checks](./domain-strict-enforcement.md).
- [ ] Telemetry does not yet include a metrics/traces backend beyond structured logs and Playwright traces
- [ ] Auth has no anonymous user/session cleanup, account recovery, profile settings, or session management UI yet; the Resend sender domain still needs verification for production email delivery
- [ ] Character health does not yet include death saves, rest automation, damage types, or rules-derived max HP
- [ ] Mobile workspace physical-device keyboard, safe-area, rotation, and installed-mode validation is not yet run; follow the device procedure in [mobile workspace validation](./mobile-workspace-validation.md)
- [ ] Accepted pixel-comparison baselines are not established; current viewport captures require independent visual review

---

Inventory filter validation now includes 320 px at 200% text with DejaVu Sans fallback, complete
label/count containment and unobscured pointer targets. The correction and clean-source evidence
are recorded in [workspace acceptance](./mobile-workspace-acceptance.md).

Spell history is intentionally hidden from players. At clean `aed3e79`, 597 unit, 68 integration
and 41 browser tests pass; the spell journey proves Use/Restore still work and usage records remain
in the API while no history control or log appears. See the acceptance record for visual evidence.

*Last updated: 2026-09-07*

## R4a Character Access And Creation

The [R4a implementation record](./domain-character-access-creation.md) documents
application-owned atomic creation, narrow character access, and real database
rollback/locking coverage. The access test observes two independent backend PIDs
and actual pg_blocking_pids waits in both ownership-transfer orderings. Inventory
write adoption is verified in R4b; health and spell state-after-lock guarantees are
verified separately in R5/R7. Primitive access tests alone do not establish those
production integrations.

## R5 Health And Detail Composition

Health backend ownership and application-composed detail have dedicated pure, route,
query-count, rollback and actual concurrent ownership-transfer coverage. Health PUT
retains absolute semantics; normalization runs after the identity lock. Health UI
relocation and cache coordination are verified in R6. See [implementation and evidence](./domain-health-composition.md).

## Additional spell books

The [expanded seed](./catalogue-seeding.md#additional-spell-books) has package count and
name precedence tests. Route integration covers slot limits, search, save and saved details
for Aura of Vitality, Spirit Shroud and Find Greater Steed using disposable fixtures.

## Foundry actor download

The character detail integration test checks the JSON attachment against saved character,
health, proficiency, spell, item and coin data. It checks anonymous and non-owner rejection.
The magic-link browser journey checks the signed-in download. Import into Foundry v13 with
dnd5e 5.2.1 remains a manual check. Use a disposable actor because Import Data overwrites it.

## Public character sharing

Integration tests cover owner isolation, token rotation and revocation, public response fields, and inventory consent. Playwright opens a shared character in a fresh browser context, checks mobile width and optional items and coins, and verifies a 404 after revocation.
