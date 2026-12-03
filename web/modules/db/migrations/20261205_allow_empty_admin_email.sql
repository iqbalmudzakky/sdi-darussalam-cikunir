BEGIN;

-- Migration: email akun PMB ikut SSO; admin SSO tidak punya email (PRD F20)
SET LOCAL lock_timeout = '10s';

ALTER TABLE admin_users ALTER COLUMN email DROP NOT NULL;

COMMIT;

-- Rollback (jalankan manual; gagal bila sudah ada akun tanpa email):
-- BEGIN;
-- ALTER TABLE admin_users ALTER COLUMN email SET NOT NULL;
-- COMMIT;
