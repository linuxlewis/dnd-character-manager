CREATE TABLE legacy_inventory_imports (
    installation text NOT NULL,
    source_id text NOT NULL,
    character_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    snapshot text NOT NULL,
    approval text NOT NULL,
    imported_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (installation, source_id)
);

-- Keep the replay guard even if the character or private archive is removed.
CREATE TABLE legacy_inventory_archives (
    installation text NOT NULL,
    source_id text NOT NULL,
    character_id uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    entries jsonb NOT NULL,
    PRIMARY KEY (installation, source_id),
    FOREIGN KEY (installation, source_id) REFERENCES legacy_inventory_imports
);
