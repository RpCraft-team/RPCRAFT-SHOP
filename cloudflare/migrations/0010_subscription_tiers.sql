ALTER TABLE profiles ADD COLUMN subscription_tier TEXT NOT NULL DEFAULT 'standard' CHECK(subscription_tier IN ('standard','premium','premium_plus'));
ALTER TABLE profiles ADD COLUMN username_changed_at TEXT;
ALTER TABLE profiles ADD COLUMN upgrade_animation_pending INTEGER NOT NULL DEFAULT 0 CHECK(upgrade_animation_pending IN (0,1));
UPDATE profiles SET subscription_tier = 'premium' WHERE is_premium = 1;
CREATE INDEX IF NOT EXISTS idx_products_author_created ON products(author_id, created_at);
