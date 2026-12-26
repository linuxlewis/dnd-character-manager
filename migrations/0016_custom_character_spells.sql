ALTER TABLE character_spells
ADD COLUMN spell_description text;

ALTER TABLE character_spells
DROP CONSTRAINT IF EXISTS character_spells_spell_source_check;

ALTER TABLE character_spells
ADD CONSTRAINT character_spells_spell_source_check
CHECK (spell_source IN ('spell', 'feature', 'custom'));

ALTER TABLE character_spells
DROP CONSTRAINT IF EXISTS character_spells_spell_url_check;

ALTER TABLE character_spells
ADD CONSTRAINT character_spells_spell_url_check
CHECK (length(spell_url) > 0 OR spell_source = 'custom');

ALTER TABLE character_spells
ADD CONSTRAINT character_spells_custom_description_check
CHECK (spell_description IS NULL OR length(spell_description) <= 4000);
