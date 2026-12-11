-- migration_v83_avatars_bucket_limits.sql
--
-- M6 (audit 2026-12-11). The public `avatars` bucket (migration_v45) had no
-- size or type limit: the 5 MB cap and image-only rule were enforced in the
-- app only, and the app uploads with the user's own token, so anyone could put
-- an arbitrary file of any size in their folder of a PUBLIC bucket.
--
-- Enforce both in Storage: 5 MB, JPEG / PNG / WebP only (what the web route and
-- the app accept). Run after checking the dashboard: if a stricter limit is
-- already configured there, this overwrites it. Idempotent.
update storage.buckets
set file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'avatars';
