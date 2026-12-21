from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import models, schemas
from ..core.security import (
    hash_password,
    verify_dummy_password,
    verify_password,
)
from ..core.token import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_token,
)


def _utc_now_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def register_user(db: Session, payload: schemas.UserRegister) -> models.User:
    """Create a new user account with a normalized email and Argon2id password hash."""
    existing = (
        db.query(models.User)
        .filter(models.User.email == payload.email)
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    user = models.User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role="member",
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        ) from exc
    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: schemas.UserLogin) -> models.User:
    """Verify user credentials with constant-effort failure handling."""
    user = (
        db.query(models.User)
        .filter(models.User.email == payload.email)
        .first()
    )
    if user is None:
        verify_dummy_password(payload.password)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive",
        )

    return user


def revoke_all_user_tokens(db: Session, user_id: int) -> None:
    """Revoke all active refresh tokens belonging to a user."""
    now = _utc_now_naive()
    (
        db.query(models.RefreshToken)
        .filter(
            models.RefreshToken.user_id == user_id,
            models.RefreshToken.revoked_at.is_(None),
        )
        .update({"revoked_at": now}, synchronize_session=False)
    )
    db.commit()


def issue_token_pair(db: Session, user: models.User) -> schemas.TokenResponse:
    """Mint an access/refresh JWT pair and store the hashed refresh token."""
    access_token, expires_in = create_access_token(
        user_id=user.id,
        extra_claims={"role": user.role},
    )
    refresh_token, jti, expires_at = create_refresh_token(user_id=user.id)

    db.add(
        models.RefreshToken(
            user_id=user.id,
            jti=jti,
            token_hash=hash_token(refresh_token),
            expires_at=expires_at,
        )
    )
    db.commit()

    return schemas.TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=expires_in,
        user=schemas.UserOut.model_validate(user),
    )


def rotate_refresh_token(
    db: Session,
    raw_refresh_token: str,
) -> schemas.TokenResponse:
    """Rotate a valid refresh token, revoking all user sessions on reuse."""
    payload = decode_token(raw_refresh_token, expected_type="refresh")
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    jti = payload.get("jti")
    if not isinstance(jti, str) or not jti:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token_row = (
        db.query(models.RefreshToken)
        .filter(models.RefreshToken.jti == jti)
        .first()
    )
    token_digest = hash_token(raw_refresh_token)
    if token_row is None or token_row.token_hash != token_digest:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if token_row.revoked_at is not None:
        # Possible refresh-token replay: invalidate every session for this user.
        revoke_all_user_tokens(db, token_row.user_id)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = _utc_now_naive()
    if token_row.expires_at <= now:
        token_row.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.get(models.User, token_row.user_id)
    if user is None:
        token_row.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        token_row.revoked_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive",
        )

    token_row.revoked_at = now
    db.flush()
    return issue_token_pair(db, user)


def revoke_refresh_token(db: Session, raw_refresh_token: str | None) -> None:
    """Idempotently revoke a submitted refresh token on logout."""
    if not raw_refresh_token:
        return

    token_digest = hash_token(raw_refresh_token)
    token_row = (
        db.query(models.RefreshToken)
        .filter(models.RefreshToken.token_hash == token_digest)
        .first()
    )
    if token_row is not None and token_row.revoked_at is None:
        token_row.revoked_at = _utc_now_naive()
        db.commit()
