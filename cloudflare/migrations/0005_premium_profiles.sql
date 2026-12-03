ALTER TABLE profiles
ADD COLUMN is_premium INTEGER NOT NULL DEFAULT 0
CHECK (is_premium IN (0,1));

ALTER TABLE profiles
ADD COLUMN premium_until TEXT;
