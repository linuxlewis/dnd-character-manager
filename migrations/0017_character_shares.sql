CREATE TABLE character_shares (
    character_id uuid PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
    token text NOT NULL UNIQUE,
    include_inventory boolean NOT NULL DEFAULT false
);
