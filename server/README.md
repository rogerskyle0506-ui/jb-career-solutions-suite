# JB Career Solutions — Encrypted Vault & Audit Server (`server/`)

Self-hosted Python FastAPI backend for **Phase 3** of the JB Career Solutions Suite.

## Quick Setup (VPS / Linux Server)

1. **Create PostgreSQL database & load schema:**
   ```bash
   createdb jb_career_vault
   psql jb_career_vault < server/schema.sql
   ```
2. **Generate strong secrets (keep out of Git):**
   ```bash
   export JB_DATABASE_URL="postgresql://jb_user:STRONG_PASS@localhost:5432/jb_career_vault"
   export JB_JWT_SECRET="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
   export JB_VAULT_MASTER_KEY_B64="$(python3 -c 'import os,base64; print(base64.b64encode(os.urandom(32)).decode())')"
   ```
3. **Install dependencies & run behind TLS 1.3 (Caddy or Nginx):**
   ```bash
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r server/requirements.txt
   uvicorn server.main:app --host 127.0.0.1 --port 8080
   ```
4. **Promote Jermaine's account to Admin (server-side only):**
   ```sql
   UPDATE users SET role = 'admin' WHERE username = 'jermaine@jbcareersolutions.com';
   ```
