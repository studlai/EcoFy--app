-- Community Feed Tables for EcoFy Explore Screen

-- 1. Community posts. users share their eco achievements
CREATE TABLE IF NOT EXISTS community_posts (
    post_id       SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    post_type     VARCHAR(20) NOT NULL CHECK (post_type IN ('habit', 'challenge', 'milestone', 'tip')),
    content       TEXT NOT NULL,
    carbon_saved  NUMERIC(8,2) DEFAULT 0,
    tokens_earned INTEGER DEFAULT 0,
    -- Reference to source (habit_id, challenge_id, etc.)
    reference_id  INTEGER,
    reference_type VARCHAR(20),
    city          VARCHAR(50),
    reactions_count INTEGER DEFAULT 0,
    created_at    TIMESTAMP DEFAULT NOW()
);

-- 2. Reactions on posts (simple leaf/clap system)
CREATE TABLE IF NOT EXISTS post_reactions (
    reaction_id   SERIAL PRIMARY KEY,
    post_id       INTEGER NOT NULL REFERENCES community_posts(post_id) ON DELETE CASCADE,
    user_id       INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    reaction_type VARCHAR(10) DEFAULT 'leaf',
    created_at    TIMESTAMP DEFAULT NOW(),
    UNIQUE(post_id, user_id)  -- one reaction per user per post
);

-- 3. City weekly stats cache (for city vs city comparison)
CREATE TABLE IF NOT EXISTS city_weekly_stats (
    stat_id          SERIAL PRIMARY KEY,
    city             VARCHAR(50) NOT NULL,
    week_start       DATE NOT NULL,
    total_users      INTEGER DEFAULT 0,
    active_users     INTEGER DEFAULT 0,
    total_carbon_saved NUMERIC(10,2) DEFAULT 0,
    total_habits     INTEGER DEFAULT 0,
    total_challenges INTEGER DEFAULT 0,
    avg_carbon_per_user NUMERIC(8,2) DEFAULT 0,
    updated_at       TIMESTAMP DEFAULT NOW(),
    UNIQUE(city, week_start)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_posts_city_created ON community_posts(city, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_user ON community_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_reactions_post ON post_reactions(post_id);
CREATE INDEX IF NOT EXISTS idx_reactions_user ON post_reactions(user_id);
CREATE INDEX IF NOT EXISTS idx_city_stats_week ON city_weekly_stats(week_start, city);
