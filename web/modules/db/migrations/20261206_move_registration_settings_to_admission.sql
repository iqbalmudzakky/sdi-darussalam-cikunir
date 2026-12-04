BEGIN;

-- Migration: biaya & jadwal pendaftaran pindah ke Pengaturan PMB, plus "Selalu buka" (PRD K45).
-- Tabel payment_settings tidak dipakai lagi dan dibuang di PR 6.
SET LOCAL lock_timeout = '10s';

ALTER TABLE admission_settings
    ADD COLUMN registration_fee integer NOT NULL DEFAULT 155000 CHECK (registration_fee > 0),
    ADD COLUMN registration_opens_on date,
    ADD COLUMN registration_closes_on date,
    ADD COLUMN registration_always_open boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT admission_registration_window_valid_range CHECK (
        registration_opens_on IS NULL
        OR registration_closes_on IS NULL
        OR registration_closes_on >= registration_opens_on
    );

UPDATE admission_settings
SET registration_fee = payment.registration_fee,
    registration_opens_on = payment.registration_opens_on,
    registration_closes_on = payment.registration_closes_on
FROM (
    SELECT registration_fee, registration_opens_on, registration_closes_on
    FROM payment_settings
    WHERE singleton_guard
) AS payment
WHERE admission_settings.singleton_guard;

ALTER TABLE admission_settings ALTER COLUMN registration_fee DROP DEFAULT;

COMMIT;

-- Rollback (jalankan manual; nilai baru tidak disalin balik ke payment_settings):
-- BEGIN;
-- ALTER TABLE admission_settings
--     DROP CONSTRAINT admission_registration_window_valid_range,
--     DROP COLUMN registration_always_open,
--     DROP COLUMN registration_closes_on,
--     DROP COLUMN registration_opens_on,
--     DROP COLUMN registration_fee;
-- COMMIT;
