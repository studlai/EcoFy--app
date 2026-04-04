-- Seed community posts for EcoFy Explore Screen
-- Run this AFTER community_tables.sql
-- These posts use user_id = 1 (adjust if your first user has a different ID)
-- Run in pgAdmin Query Tool against ecofy_db

-- First, check what user IDs exist and pick the first one
-- You can replace 1 with any valid user_id from your users table

DO $$
DECLARE
  uid INTEGER;
BEGIN
  -- Get the first available user_id
  SELECT user_id INTO uid FROM users ORDER BY user_id LIMIT 1;

  IF uid IS NULL THEN
    RAISE NOTICE 'No users found! Create a user account first, then run this again.';
    RETURN;
  END IF;

  -- Insert sample community posts across different cities and types
  INSERT INTO community_posts (user_id, post_type, content, carbon_saved, tokens_earned, city, reactions_count, created_at) VALUES
  -- Dubai posts
  (uid, 'tip', 'Pro tip: The Dubai Metro Green Line has AC waiting areas at every station. No excuse not to take public transport even in summer!', 0, 0, 'Dubai', 7, NOW() - INTERVAL '2 hours'),
  (uid, 'habit', 'Cycled to work today instead of driving. 12km round trip through Al Qudra cycle track - beautiful morning!', 2.5, 5, 'Dubai', 12, NOW() - INTERVAL '5 hours'),
  (uid, 'milestone', 'Just hit 100kg of CO2 saved since joining EcoFy! Started small with metro rides, now I cycle 3x a week.', 100, 50, 'Dubai', 23, NOW() - INTERVAL '1 day'),
  (uid, 'tip', 'Switched all my villa lights to LED last month. DEWA bill dropped by 180 AED - the planet AND my wallet are happy.', 0, 0, 'Dubai', 9, NOW() - INTERVAL '1 day 3 hours'),
  (uid, 'habit', 'Brought my own bags to Carrefour today. Small step but it adds up when you think about 52 weeks of shopping!', 0.3, 2, 'Dubai', 5, NOW() - INTERVAL '2 days'),

  -- Abu Dhabi posts
  (uid, 'tip', 'Masdar City has free electric shuttles. If you work nearby, park outside and take the shuttle in - saves fuel and parking fees!', 0, 0, 'Abu Dhabi', 8, NOW() - INTERVAL '3 hours'),
  (uid, 'habit', 'Used the Abu Dhabi bus system for the first time today. Route 034 goes right past my office. Why did I drive for 2 years?', 3.1, 6, 'Abu Dhabi', 15, NOW() - INTERVAL '8 hours'),
  (uid, 'challenge', 'Completed the Mangrove Walk Challenge in Jubail Island! 5km walk through the mangroves. Amazing views and zero carbon.', 1.1, 10, 'Abu Dhabi', 19, NOW() - INTERVAL '1 day 6 hours'),

  -- Sharjah posts
  (uid, 'tip', 'Sharjah has excellent recycling bins along the Corniche now. Sort your waste - it takes 30 seconds and makes a real difference.', 0, 0, 'Sharjah', 6, NOW() - INTERVAL '4 hours'),
  (uid, 'habit', 'Started composting kitchen scraps on my balcony. 2 weeks in and it already smells like earth, not garbage!', 0.8, 3, 'Sharjah', 11, NOW() - INTERVAL '1 day 2 hours'),

  -- Ajman post
  (uid, 'habit', 'Walked to the nearby grocery instead of driving. Only 800m but in summer that feels like a marathon! Worth it though.', 0.2, 1, 'Ajman', 4, NOW() - INTERVAL '6 hours'),

  -- RAK post
  (uid, 'challenge', 'Hiked Jebel Jais trail this weekend. 3 hour hike, zero carbon footprint, and the views were insane.', 0, 8, 'Ras Al Khaimah', 16, NOW() - INTERVAL '2 days'),

  -- Fujairah post
  (uid, 'tip', 'If you are in Fujairah, the Friday Market vendors now accept reusable bags. Bring your own and skip the plastic!', 0, 0, 'Fujairah', 3, NOW() - INTERVAL '1 day 8 hours');

  RAISE NOTICE 'Inserted 13 seed community posts for user_id = %', uid;
END $$;
