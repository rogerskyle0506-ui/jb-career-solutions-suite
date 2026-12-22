"""
@file    server/main.py
@purpose Self-hosted, vault-grade FastAPI backend for JB Career Solutions.
         Provides Argon2id authentication, rotating refresh tokens, strict
         server-side RBAC (candidate vs. admin), AES-256-GCM encrypted résumé
         and profile vault storage, and tamper-evident hash-chained audit logs.
@version 1.1.0 (Audit Chain Lock & Canonical UTC Timestamp Fix)
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import jwt
import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Configuration (Loaded Strictly From Environment Variables)
# ---------------------------------------------------------------------------
DATABASE_URL = os.environ.get("JB_DATABASE_URL", "")
JWT_SECRET = os.environ.get("JB_JWT_SECRET", "")
VAULT_MASTER_KEY_B64 = os.environ.get("JB_VAULT_MASTER_KEY_B64", "")
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.environ.get(
        "JB_ALLOWED_ORIGINS",
        "https://jbcareersolutions.com,https://localhost,capacitor://localhost",
    ).split(",")
    if o.strip()
]

ACCESS_TOKEN_MINUTES = 15
REFRESH_TOKEN_DAYS = 14
MAX_RESUME_BYTES = 5 * 1024 * 1024
ALLOWED_RESUME_EXTS = {".pdf", ".docx"}
FORBIDDEN_LOG_KEYS = {
    "password", "passphrase", "token", "secret", "resumetext", "rawtext",
    "sin", "dob", "email", "phone", "address", "ciphertext",
}

ph = PasswordHasher()

app = FastAPI(
    title="JB Career Solutions — Encrypted Vault & Audit API",
    version="1.0.0",
    docs_url=None,  # Disable public Swagger in production
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


# ---------------------------------------------------------------------------
# Helpers: Crypto, DB & Audit Logging
# ---------------------------------------------------------------------------
def get_db_conn() -> psycopg.Connection:
    if not DATABASE_URL:
        raise HTTPException(status_code=500, detail="Server database is not configured.")
    return psycopg.connect(DATABASE_URL)


def get_master_aesgcm() -> AESGCM:
    if not VAULT_MASTER_KEY_B64:
        raise HTTPException(status_code=500, detail="Server encryption key is not configured.")
    raw_key = base64.b64decode(VAULT_MASTER_KEY_B64)
    if len(raw_key) != 32:
        raise HTTPException(status_code=500, detail="Master key must be 32 bytes (AES-256).")
    return AESGCM(raw_key)


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def sanitize_meta(meta: Optional[Dict[str, Any]]) -> Dict[str, str]:
    clean: Dict[str, str] = {}
    for k, v in (meta or {}).items():
        if k.lower() in FORBIDDEN_LOG_KEYS:
            continue
        if isinstance(v, (str, int, float, bool)):
            clean[k] = str(v)[:120]
    return clean


def append_audit_event(
    conn: psycopg.Connection,
    *,
    action: str,
    severity: str,
    actor_user_id: str,
    session_id: str,
    source_ip: str,
    meta: Optional[Dict[str, Any]] = None,
) -> None:
    safe_meta = sanitize_meta(meta)
    ts_dt = datetime.now(timezone.utc)
    ts_utc = ts_dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")
    with conn.cursor() as cur:
        # Serialize audit-chain appends across concurrent requests in PostgreSQL
        cur.execute("SELECT pg_advisory_xact_lock(9448190)")
        cur.execute("SELECT entry_hash FROM security_audit_logs ORDER BY seq_id DESC LIMIT 1")
        row = cur.fetchone()
        prev_hash = row[0] if row else "GENESIS"
        payload = json.dumps(
            {
                "ts_utc": ts_utc,
                "action": action[:64],
                "severity": severity,
                "actor_user_id": actor_user_id[:64],
                "session_id": session_id[:64],
                "source_ip": source_ip[:64],
                "meta": safe_meta,
                "prev_hash": prev_hash,
            },
            sort_keys=True,
        )
        entry_hash = sha256_hex(payload)
        cur.execute(
            """
            INSERT INTO security_audit_logs
                (ts_utc, action, severity, actor_user_id, session_id, source_ip, meta_json, prev_hash, entry_hash)
            VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s)
            """,
            (
                ts_utc,
                action[:64],
                severity,
                actor_user_id[:64],
                session_id[:64],
                source_ip[:64],
                json.dumps(safe_meta),
                prev_hash,
                entry_hash,
            ),
        )


def issue_access_token(user_id: str, role: str, session_id: str) -> str:
    if not JWT_SECRET:
        raise HTTPException(status_code=500, detail="JWT secret is not configured.")
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "role": role,
        "sid": session_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=ACCESS_TOKEN_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


def require_auth(authorization: Optional[str] = Header(default=None)) -> Dict[str, str]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        decoded = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        return {
            "user_id": str(decoded["sub"]),
            "role": str(decoded["role"]),
            "session_id": str(decoded.get("sid", "unknown")),
        }
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token.")


def require_admin(user: Dict[str, str] = Depends(require_auth)) -> Dict[str, str]:
    if user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required.")
    return user


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class AuthRequest(BaseModel):
    username: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=8, max_length=256)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=20)


class ProfileVaultSyncRequest(BaseModel):
    salt_b64: str = Field(min_length=8)
    iv_b64: str = Field(min_length=8)
    ciphertext_b64: str = Field(min_length=16)


class ClientAuditEntry(BaseModel):
    action: str
    severity: str = "info"
    meta: Dict[str, Any] = Field(default_factory=dict)


class AuditIngestRequest(BaseModel):
    entries: List[ClientAuditEntry] = Field(default_factory=list, max_length=250)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/health")
def health_check() -> Dict[str, str]:
    return {"status": "ok", "service": "jb-career-solutions-vault"}


@app.post("/v1/auth/register", status_code=201)
def register_candidate(body: AuthRequest, request: Request) -> Dict[str, Any]:
    """Always registers new public accounts as 'candidate' (never trusts client role)."""
    clean_user = body.username.strip().lower()
    pw_hash = ph.hash(body.password)
    source_ip = request.client.host if request.client else "unknown"

    with get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE username = %s", (clean_user,))
            if cur.fetchone():
                raise HTTPException(status_code=409, detail="Account already exists.")
            cur.execute(
                "INSERT INTO users (username, password_hash, role) VALUES (%s, %s, 'candidate') RETURNING id",
                (clean_user, pw_hash),
            )
            user_id = str(cur.fetchone()[0])

        append_audit_event(
            conn,
            action="user_registered",
            severity="info",
            actor_user_id=user_id,
            session_id="register",
            source_ip=source_ip,
            meta={"role": "candidate"},
        )
        conn.commit()

    return {"ok": True, "user_id": user_id, "role": "candidate"}


@app.post("/v1/auth/login")
def login(body: AuthRequest, request: Request) -> Dict[str, Any]:
    clean_user = body.username.strip().lower()
    source_ip = request.client.host if request.client else "unknown"
    session_id = secrets.token_hex(12)

    with get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, password_hash, role, is_active FROM users WHERE username = %s",
                (clean_user,),
            )
            row = cur.fetchone()
            if not row or not row[3]:
                append_audit_event(
                    conn,
                    action="login_failed",
                    severity="warn",
                    actor_user_id="unknown",
                    session_id=session_id,
                    source_ip=source_ip,
                    meta={"reason": "account_not_found_or_inactive"},
                )
                conn.commit()
                raise HTTPException(status_code=401, detail="Invalid credentials.")

            user_id, stored_hash, role, _ = str(row[0]), row[1], row[2], row[3]
            try:
                ph.verify(stored_hash, body.password)
            except VerifyMismatchError:
                append_audit_event(
                    conn,
                    action="login_failed",
                    severity="warn",
                    actor_user_id=user_id,
                    session_id=session_id,
                    source_ip=source_ip,
                    meta={"reason": "invalid_password"},
                )
                conn.commit()
                raise HTTPException(status_code=401, detail="Invalid credentials.")

            raw_refresh = secrets.token_urlsafe(48)
            refresh_hash = sha256_hex(raw_refresh)
            expires_at = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_DAYS)
            cur.execute(
                "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (%s, %s, %s)",
                (user_id, refresh_hash, expires_at),
            )

        append_audit_event(
            conn,
            action="login_success",
            severity="info",
            actor_user_id=user_id,
            session_id=session_id,
            source_ip=source_ip,
            meta={"role": role},
        )
        conn.commit()

    return {
        "access_token": issue_access_token(user_id, role, session_id),
        "refresh_token": raw_refresh,
        "token_type": "bearer",
        "role": role,
    }


@app.post("/v1/auth/refresh")
def rotate_refresh_token(body: RefreshRequest, request: Request) -> Dict[str, Any]:
    """Rotates refresh tokens and revokes the previous token to stop replay attacks."""
    token_hash = sha256_hex(body.refresh_token)
    source_ip = request.client.host if request.client else "unknown"
    session_id = secrets.token_hex(12)

    with get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at, u.role, u.is_active
                FROM refresh_tokens rt
                JOIN users u ON u.id = rt.user_id
                WHERE rt.token_hash = %s
                """,
                (token_hash,),
            )
            row = cur.fetchone()
            if not row or row[3] is not None or not row[5] or row[2] < datetime.now(timezone.utc):
                raise HTTPException(status_code=401, detail="Refresh token invalid or expired.")

            old_id, user_id, role = str(row[0]), str(row[1]), row[4]
            new_raw = secrets.token_urlsafe(48)
            new_hash = sha256_hex(new_raw)
            new_exp = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_DAYS)

            cur.execute(
                "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (%s, %s, %s) RETURNING id",
                (user_id, new_hash, new_exp),
            )
            new_id = str(cur.fetchone()[0])
            cur.execute(
                "UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by = %s WHERE id = %s",
                (new_id, old_id),
            )

        append_audit_event(
            conn,
            action="token_rotated",
            severity="info",
            actor_user_id=user_id,
            session_id=session_id,
            source_ip=source_ip,
        )
        conn.commit()

    return {
        "access_token": issue_access_token(user_id, role, session_id),
        "refresh_token": new_raw,
        "token_type": "bearer",
    }


@app.post("/v1/profile/vault")
def sync_encrypted_profile_vault(
    body: ProfileVaultSyncRequest,
    request: Request,
    user: Dict[str, str] = Depends(require_auth),
) -> Dict[str, Any]:
    source_ip = request.client.host if request.client else "unknown"
    with get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO profile_vaults (user_id, salt_b64, iv_b64, ciphertext_b64, updated_at)
                VALUES (%s, %s, %s, %s, NOW())
                ON CONFLICT (user_id)
                DO UPDATE SET salt_b64 = EXCLUDED.salt_b64,
                              iv_b64 = EXCLUDED.iv_b64,
                              ciphertext_b64 = EXCLUDED.ciphertext_b64,
                              updated_at = NOW()
                """,
                (user["user_id"], body.salt_b64, body.iv_b64, body.ciphertext_b64),
            )
        append_audit_event(
            conn,
            action="profile_vault_synced",
            severity="info",
            actor_user_id=user["user_id"],
            session_id=user["session_id"],
            source_ip=source_ip,
        )
        conn.commit()
    return {"ok": True}


@app.post("/v1/resumes/upload")
async def upload_encrypted_resume(
    request: Request,
    file: UploadFile = File(...),
    coach_brief_json: Optional[str] = Form(default=None),
    user: Dict[str, str] = Depends(require_auth),
) -> Dict[str, Any]:
    """Encrypts uploaded PDF/DOCX and optional 25-point brief at rest with AES-256-GCM."""
    filename = os.path.basename(file.filename or "resume.pdf")
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_RESUME_EXTS:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are accepted.")

    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_RESUME_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 5 MB limit.")

    aesgcm = get_master_aesgcm()
    file_iv = os.urandom(12)
    file_ct = aesgcm.encrypt(file_iv, raw_bytes, None)

    brief_iv_b64 = None
    brief_ct = None
    if coach_brief_json:
        brief_iv = os.urandom(12)
        brief_iv_b64 = base64.b64encode(brief_iv).decode("ascii")
        brief_ct = aesgcm.encrypt(brief_iv, coach_brief_json.encode("utf-8"), None)

    source_ip = request.client.host if request.client else "unknown"
    with get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO encrypted_resumes
                    (user_id, original_filename, mime_type, file_iv_b64, file_ciphertext, brief_iv_b64, brief_ciphertext)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (
                    user["user_id"],
                    filename[:180],
                    (file.content_type or "application/octet-stream")[:120],
                    base64.b64encode(file_iv).decode("ascii"),
                    file_ct,
                    brief_iv_b64,
                    brief_ct,
                ),
            )
            resume_id = str(cur.fetchone()[0])

        append_audit_event(
            conn,
            action="resume_uploaded_encrypted",
            severity="info",
            actor_user_id=user["user_id"],
            session_id=user["session_id"],
            source_ip=source_ip,
            meta={"ext": ext, "bytes": len(raw_bytes)},
        )
        conn.commit()

    return {"ok": True, "resume_id": resume_id}


@app.post("/v1/audit/ingest")
def ingest_client_audit_logs(
    body: AuditIngestRequest,
    request: Request,
    user: Dict[str, str] = Depends(require_auth),
) -> Dict[str, Any]:
    source_ip = request.client.host if request.client else "unknown"
    with get_db_conn() as conn:
        for entry in body.entries:
            sev = entry.severity if entry.severity in ("info", "warn", "error") else "info"
            append_audit_event(
                conn,
                action=f"client:{entry.action}",
                severity=sev,
                actor_user_id=user["user_id"],
                session_id=user["session_id"],
                source_ip=source_ip,
                meta=entry.meta,
            )
        conn.commit()
    return {"ok": True, "ingested": len(body.entries)}


@app.get("/v1/admin/audit/verify")
def admin_verify_audit_chain(
    request: Request,
    admin: Dict[str, str] = Depends(require_admin),
) -> Dict[str, Any]:
    """Admin-only: verifies the PostgreSQL hash chain from seq_id 1 onward."""
    with get_db_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT seq_id, ts_utc, action, severity, actor_user_id, session_id,
                       source_ip, meta_json, prev_hash, entry_hash
                FROM security_audit_logs
                ORDER BY seq_id ASC
                """
            )
            rows = cur.fetchall()

        expected_prev = "GENESIS"
        for idx, row in enumerate(rows):
            _, ts_utc, action, severity, actor, sid, ip, meta_json, prev_hash, entry_hash = row
            if prev_hash != expected_prev:
                return {"valid": False, "broken_at_index": idx, "total": len(rows)}
            recomputed = sha256_hex(
                json.dumps(
                    {
                        "ts_utc": ts_utc.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
                        "action": action,
                        "severity": severity,
                        "actor_user_id": actor,
                        "session_id": sid,
                        "source_ip": ip,
                        "meta": meta_json or {},
                        "prev_hash": prev_hash,
                    },
                    sort_keys=True,
                )
            )
            if recomputed != entry_hash:
                return {"valid": False, "broken_at_index": idx, "total": len(rows)}
            expected_prev = entry_hash

    return {"valid": True, "total": len(rows)}
