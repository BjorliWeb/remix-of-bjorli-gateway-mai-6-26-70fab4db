-- The four venues were only seeded in the isolated draft (db/seed.sql) and never
-- reached production, so save_food_draft raised unknown_food_venue. Idempotent.
INSERT INTO public.food_venues (slug, display_order) VALUES
  ('fjellkafe', 1),
  ('loftet', 2),
  ('heiskroa', 3),
  ('fjellbua', 4)
ON CONFLICT (slug) DO NOTHING;