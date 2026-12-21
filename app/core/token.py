from datetime import datetime, timedelta, timezone
import hashlib
import os
from typing import Any, Literal
from uuid import uuid4

import jwt

ALLOWED_ALGORITHMS = frozenset({"HS256", "HS384", "HS512"})
TokenKind = Literal["access", "refresh"]


def _get_secret_key() -> str:
    secret = os.getenv("JWT_SECRET_KEY", "").strip()
    if not secret:
        raise RuntimeError(
            "JWT_SECRET_KEY is not configured. Set a strong random secret in your environment or .env file."
        )
    return secret


def _get_algorithm() -> str:
    algorithm = os.getenv("JWT_ALGORITHM", "HS256").strip().upper()
    if algorithm not in ALLOWED_ALGORITHMS:
        raise RuntimeError(f"Unsupported JWT_ALGORITHM: {algorithm!r}")
    return algorithm


def _get_access_expire_minutes() -> int:
    raw = os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30").strip()
    minutes = int(raw)
    if minutes <= 0:
        raise RuntimeError("ACCESS_TOKEN_EXPIRE_MINUTES must be a positive integer.")
    return minutes


def _get_refresh_expire_days() -> int:
    raw = os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7").strip()
    days = int(raw)
    if days <= 0:
        raise RuntimeError("REFRESH_TOKEN_EXPIRE_DAYS must be a positive integer.")
    return days


def hash_token(raw_token: str) -> str:
    """Return SHA-256 hex digest so raw refresh tokens are never persisted."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(
    user_id: int,
    extra_claims: dict[str, Any] | None = None,
) -> tuple[str, int]:
    """Create a signed JWT access token and return (token, expires_in_seconds)."""
    secret_key = _get_secret_key()
    algorithm = _get_algorithm()
    expire_minutes = _get_access_expire_minutes()
    now = datetime.now(timezone.utc)
    expires_delta = timedelta(minutes=expire_minutes)

    payload: dict[str, Any] = {
        **(extra_claims or {}),
        "sub": str(user_id),
        "type": "access",
        "iat": now,
        "exp": now + expires_delta,
        "jti": uuid4().hex,
    }
    token = jwt.encode(payload, secret_key, algorithm=algorithm)
    return token, int(expires_delta.total_seconds())


def create_refresh_token(user_id: int) -> tuple[str, str, datetime]:
    """Create a signed JWT refresh token and return (token, jti, expires_at_utc_naive)."""
    secret_key = _get_secret_key()
    algorithm = _get_algorithm()
    expire_days = _get_refresh_expire_days()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(days=expire_days)
    jti = uuid4().hex

    payload: dict[str, Any] = {
        "sub": str(user_id),
        "type": "refresh",
        "iat": now,
        "exp": expires_at,
        "jti": jti,
    }
    token = jwt.encode(payload, secret_key, algorithm=algorithm)
    return token, jti, expires_at.replace(tzinfo=None)


def decode_token(
    token: str,
    expected_type: TokenKind,
) -> dict[str, Any] | None:
    """Decode and validate a JWT token, enforcing algorithm allowlist and claim type."""
    secret_key = _get_secret_key()
    algorithm = _get_algorithm()
    try:
        payload: dict[str, Any] = jwt.decode(
            token,
            secret_key,
            algorithms=[algorithm],
            options={"require": ["exp", "sub", "type", "iat"]},
        )
    except jwt.InvalidTokenError:
        return None

    if payload.get("type") != expected_type:
        return None

    sub = payload.get("sub")
    if not isinstance(sub, str) or not sub.isdigit() or int(sub) <= 0:
        return None

    return payload
