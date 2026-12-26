CREATE TABLE parties (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80)
);

CREATE TABLE party_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 party_id uuid NOT NULL REFERENCES parties ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES "user" ON DELETE RESTRICT,
 alias text NOT NULL CHECK (length(alias) BETWEEN 1 AND 40),
 role text NOT NULL CHECK (role IN ('owner','member')),
 UNIQUE (party_id, user_id)
);
CREATE INDEX party_members_user ON party_members(user_id);
CREATE UNIQUE INDEX party_owner ON party_members(party_id) WHERE role = 'owner';

CREATE TABLE party_invitations (
 party_id uuid PRIMARY KEY REFERENCES parties ON DELETE CASCADE,
 id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 digest bytea NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
