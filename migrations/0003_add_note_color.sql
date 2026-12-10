-- Add persistent colors to existing notes
ALTER TABLE notes
ADD COLUMN color TEXT NOT NULL DEFAULT 'yellow';