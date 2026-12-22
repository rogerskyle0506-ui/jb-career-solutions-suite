-- @file    server/schema.sql
-- @purpose PostgreSQL schema for JB Career Solutions encrypted backend:
--          Argon2id users, rotating refresh tokens, AES-256-GCM encrypted
--          profile/résumé vaults, and tamper-evident append-only audit logs.
-- @version 1.0.0 (Phase 3, Drop 3)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users (Server-enforced RBAC: candidate | admin)
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username        TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL DEFAULT 'candidate' CHECK (role IN ('candidate', 'admin')),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Rotating Refresh Tokens (stored as SHA-256 hashes, never plaintext)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      TEXT NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    replaced_by     UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- 3. Encrypted User Profile Vaults (Client-side AES-256-GCM envelope)
CREATE TABLE IF NOT EXISTS profile_vaults (
    user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    salt_b64        TEXT NOT NULL,
    iv_b64          TEXT NOT NULL,
    ciphertext_b64  TEXT NOT NULL,
    key_version     INTEGER NOT NULL DEFAULT 1,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Encrypted Opt-In Résumé & 25-Point Brief Vault (Server-side AES-256-GCM)
CREATE TABLE IF NOT EXISTS encrypted_resumes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    original_filename   TEXT NOT NULL,
    mime_type           TEXT NOT NULL,
    file_iv_b64         TEXT NOT NULL,
    file_ciphertext     BYTEA NOT NULL,
    brief_iv_b64        TEXT,
    brief_ciphertext    BYTEA,
    key_version         INTEGER NOT NULL DEFAULT 1,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_encrypted_resumes_user_id ON encrypted_resumes(user_id);

-- 5. Immutable Hash-Chained Security & Debug Audit Log (Append-Only)
CREATE TABLE IF NOT EXISTS security_audit_logs (
    seq_id          BIGSERIAL PRIMARY KEY,
    ts_utc          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    action          TEXT NOT NULL,
    severity        TEXT NOT NULL CHECK (severity IN ('info', 'warn', 'error')),
    actor_user_id   TEXT NOT NULL,
    session_id      TEXT NOT NULL,
    source_ip       TEXT NOT NULL,
    meta_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    prev_hash       TEXT NOT NULL,
    entry_hash      TEXT NOT NULL UNIQUE
);

-- Enforce append-only immutability at the database level
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'security_audit_logs is append-only; UPDATE and DELETE are forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_no_update ON security_audit_logs;
CREATE TRIGGER trg_audit_no_update
BEFORE UPDATE OR DELETE ON security_audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();
