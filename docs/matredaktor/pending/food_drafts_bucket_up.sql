-- FORSLAG – krever separat godkjenning før produksjon. Ligger utenfor drizzle/migrations.
-- Funn 15.12: ingen sporet migrasjon oppretter den private bøtten food-drafts.
-- food-media, food-build-source og byggskriptet forutsetter den. Idempotent:
-- oppretter bøtten bare når den mangler og endrer aldri en eksisterende bøtte.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('food-drafts', 'food-drafts', false, 12582912,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;
