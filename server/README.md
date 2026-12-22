# JB Career Solutions — Self-Hosted Encrypted Backend (`server/`)

> **Optional Component:** The Website Scorecard, WordPress Plugin, and Offline Android App all work cleanly without running this server. Deploy this backend only when Jermaine wants centralized **AES-256-GCM encrypted cloud vaults**, **server-verified Admin RBAC**, and **PostgreSQL hash-chained audit logs**.

---

## Requirements

* **Linux VPS** (Ubuntu 22.04/24.04 recommended) behind **HTTPS (TLS)** via Nginx or Caddy
* **Python 3.10+**
* **PostgreSQL 15+**

---

## Step-by-Step Server Installation

### 1. Create the PostgreSQL Database & Schema
```bash
sudo -u postgres createdb jb_career_vault
sudo -u postgres psql -d jb_career_vault -f server/schema.sql
```

### 2. Install Python Dependencies
```bash
cd server
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Generate Strong Private Secrets (Keep Out of Git!)
Run these two commands on the server to generate your private keys:
```bash
# 1. Generate JB_JWT_SECRET
python3 -c "import secrets; print(secrets.token_urlsafe(48))"

# 2. Generate 32-byte AES-256 JB_VAULT_MASTER_KEY_B64
python3 -c "import os, base64; print(base64.b64encode(os.urandom(32)).decode())"
```

### 4. Set Environment Variables
Create a private `.env` file (never commit it to GitHub) or set them in your `systemd` service:
```bash
export JB_DATABASE_URL="postgresql://jb_user:STRONG_DB_PASSWORD@127.0.0.1:5432/jb_career_vault"
export JB_JWT_SECRET="PASTE_GENERATED_JWT_SECRET"
export JB_VAULT_MASTER_KEY_B64="PASTE_GENERATED_32_BYTE_BASE64_KEY"
export JB_ALLOWED_ORIGINS="https://jbcareersolutions.com,https://localhost,capacitor://localhost"
```

### 5. Start the API Server Behind HTTPS
```bash
uvicorn main:app --host 127.0.0.1 --port 8080 --workers 2
```
Point your reverse proxy (Nginx or Caddy) at `https://api.jbcareersolutions.com` → `http://127.0.0.1:8080`.

### 6. Promote Jermaine's Account to Server-Verified Admin
Public registrations via `/v1/auth/register` are always locked to `candidate`. After Jermaine registers his account, promote him directly in PostgreSQL:
```sql
UPDATE users SET role = 'admin' WHERE username = 'jermaine@jbcareersolutions.com';
```

---

## Connecting the Android App to This Server

Inside the Android app's **Profile** tab:
* **Server Profile Sync URL:** `https://api.jbcareersolutions.com/v1/profile/vault`
* **Server Audit Ingest Endpoint (Admin):** `https://api.jbcareersolutions.com/v1/audit/ingest`

## Key Security Features (`server/main.py` v1.1.0)
* **Argon2id** password hashing + **15-minute JWTs** + **14-day rotating refresh tokens**
* **AES-256-GCM** encrypted résumé & brief storage at rest
* **PostgreSQL advisory-locked (`pg_advisory_xact_lock`) SHA-256 hash-chained audit logs** with canonical UTC timestamps so concurrent requests never fork the chain
* Public Swagger/OpenAPI docs disabled in production (`docs_url=None`, `redoc_url=None`)
