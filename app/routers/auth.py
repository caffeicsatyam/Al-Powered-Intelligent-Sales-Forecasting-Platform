from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..core.security import get_current_user
from ..database import get_db
from ..services import auth_service

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)


@router.post(
    "/register",
    response_model=schemas.UserOut,
    status_code=status.HTTP_201_CREATED,
)
def register_user(
    payload: schemas.UserRegister,
    db: Session = Depends(get_db),
) -> models.User:
    return auth_service.register_user(db, payload)


@router.post(
    "/login",
    response_model=schemas.TokenResponse,
)
def login_user(
    payload: schemas.UserLogin,
    db: Session = Depends(get_db),
) -> schemas.TokenResponse:
    user = auth_service.authenticate_user(db, payload)
    return auth_service.issue_token_pair(db, user)


@router.post(
    "/refresh",
    response_model=schemas.TokenResponse,
)
def refresh_session(
    payload: schemas.RefreshTokenRequest,
    db: Session = Depends(get_db),
) -> schemas.TokenResponse:
    return auth_service.rotate_refresh_token(db, payload.refresh_token)


@router.post(
    "/logout",
    response_model=schemas.MessageResponse,
)
def logout_user(
    payload: schemas.LogoutRequest | None = None,
    db: Session = Depends(get_db),
) -> schemas.MessageResponse:
    auth_service.revoke_refresh_token(db, payload.refresh_token if payload else None)
    return schemas.MessageResponse(message="Signed out successfully")


@router.get("/me", response_model=schemas.UserOut)
def get_me(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    return current_user
