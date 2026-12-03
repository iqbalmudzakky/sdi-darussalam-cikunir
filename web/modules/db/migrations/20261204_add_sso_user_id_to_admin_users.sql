BEGIN;

-- Migration: akun PMB disambungkan ke akun SSO lewat id pengguna SSO (PRD F20)
-- Akun yang tersambung SSO tidak punya password PMB, jadi syarat password ikut dilonggarkan.
SET LOCAL lock_timeout = '10s';

ALTER TABLE admin_users ADD COLUMN sso_user_id integer;
ALTER TABLE admin_users ADD CONSTRAINT admin_users_sso_user_id_key UNIQUE (sso_user_id);

ALTER TABLE admin_users DROP CONSTRAINT admin_users_password_required_unless_invited;
ALTER TABLE admin_users
    ADD CONSTRAINT admin_users_password_or_sso_required
        CHECK (status = 'invited' OR password_hash IS NOT NULL OR sso_user_id IS NOT NULL);

COMMIT;

-- Rollback (jalankan manual, bukan bagian migrasi naik; gagal bila sudah ada akun SSO tanpa password):
-- BEGIN;
-- ALTER TABLE admin_users DROP CONSTRAINT admin_users_password_or_sso_required;
-- ALTER TABLE admin_users
--     ADD CONSTRAINT admin_users_password_required_unless_invited
--         CHECK (status = 'invited' OR password_hash IS NOT NULL);
-- ALTER TABLE admin_users DROP CONSTRAINT admin_users_sso_user_id_key;
-- ALTER TABLE admin_users DROP COLUMN sso_user_id;
-- COMMIT;
