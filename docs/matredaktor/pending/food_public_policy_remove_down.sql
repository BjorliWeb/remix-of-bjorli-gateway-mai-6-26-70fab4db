-- Tilbakeføring av food_public_policy_remove_up.sql: gjenoppretter regelen
-- nøyaktig slik 0008_food_content.sql opprettet den.
DROP POLICY IF EXISTS "Anyone can read published food files" ON storage.objects;
CREATE POLICY "Anyone can read published food files" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'food-public');
