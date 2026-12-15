-- FORSLAG – IKKE kjør i produksjon uten separat godkjenning. Ikke bruk «Fix all».
-- Fjerner den ubrukte leseregelen for bøtten food-public (sikkerhetsfunnet).
-- Publiserte bilder/PDF kopieres inn i nettstedet under bygging
-- (/generated/food/revisions/...); ingen kode leser food-public fra Storage.
-- Testet isolert: scripts/matredaktor/test_food_clean_install.py (test_12).
DROP POLICY IF EXISTS "Anyone can read published food files" ON storage.objects;
