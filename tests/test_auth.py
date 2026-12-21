from datetime import datetime, timedelta, timezone
import os

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ["JWT_SECRET_KEY"] = "test-jwt-secret-key-with-sufficient-entropy-for-hs256-012345"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "30"
os.environ["REFRESH_TOKEN_EXPIRE_DAYS"] = "7"

from fastapi.testclient import TestClient
import jwt
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.core.security import get_current_user
from app.database import Base, get_db
from app.main import app


test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


def override_get_db():
    db = TestSession()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_db():
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides.pop(get_current_user, None)
    with TestSession() as db:
        db.query(models.RefreshToken).delete()
        db.query(models.User).delete()
        db.commit()
    yield
    app.dependency_overrides.pop(get_current_user, None)


client = TestClient(app)


def _register(
    name: str = "Alex Rivera",
    email: str = "alex@example.com",
    password: str = "StrongPass!23",
):
    return client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password},
    )


def _login(email: str = "alex@example.com", password: str = "StrongPass!23"):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )


def test_register_normalizes_email_and_hashes_password():
    res = _register(name="  Alex Rivera  ", email="  Alex@Example.COM ")
    assert res.status_code == 201
    body = res.json()
    assert body["name"] == "Alex Rivera"
    assert body["email"] == "alex@example.com"
    assert body["role"] == "member"
    assert body["is_active"] is True
    assert "hashed_password" not in body
    assert "password" not in body

    with TestSession() as db:
        user = db.query(models.User).filter(models.User.email == "alex@example.com").first()
        assert user is not None
        assert user.hashed_password != "StrongPass!23"
        assert user.hashed_password.startswith("$argon2")

    dup = _register(email="ALEX@example.com")
    assert dup.status_code == 409


def test_register_rejects_weak_or_blank_inputs():
    assert _register(password="short").status_code == 422
    assert _register(password="        ").status_code == 422
    assert _register(name="   ").status_code == 422
    assert _register(email="not-an-email").status_code == 422


def test_login_and_me_flow_and_invalid_credentials():
    assert _register().status_code == 201

    wrong_pw = _login(password="WrongPass!99")
    unknown_email = _login(email="nobody@example.com")
    assert unknown_email.status_code == 401
    assert wrong_pw.status_code == 401
    assert wrong_pw.json()["detail"] == unknown_email.json()["detail"]

    ok = _login(email="ALEX@example.com")
    assert ok.status_code == 200
    data = ok.json()
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 1800
    assert data["user"]["email"] == "alex@example.com"

    me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {data['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == "alex@example.com"


def test_protected_routes_reject_missing_invalid_and_wrong_type_tokens():
    assert client.get("/api/leads/").status_code == 401
    assert client.get("/api/auth/me").status_code == 401
    assert (
        client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-jwt"}).status_code
        == 401
    )

    assert _register().status_code == 201
    tokens = _login().json()

    # Refresh token must not be accepted as an access token
    wrong_type = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {tokens['refresh_token']}"},
    )
    assert wrong_type.status_code == 401

    # Malformed sub claim must return 401, not 500
    now = datetime.now(timezone.utc)
    bad_sub_token = jwt.encode(
        {
            "sub": "not-an-int",
            "type": "access",
            "iat": now,
            "exp": now + timedelta(minutes=10),
        },
        os.environ["JWT_SECRET_KEY"],
        algorithm="HS256",
    )
    assert (
        client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_sub_token}"}).status_code
        == 401
    )

    # Valid access token unlocks protected workspace routes
    leads_res = client.get(
        "/api/leads/",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert leads_res.status_code == 200


def test_refresh_rotation_reuse_detection_and_logout():
    assert _register().status_code == 201
    first = _login().json()

    # Stored refresh token must be hashed, never plaintext
    with TestSession() as db:
        rows = db.query(models.RefreshToken).all()
        assert len(rows) == 1
        assert rows[0].token_hash != first["refresh_token"]

    rotated_res = client.post(
        "/api/auth/refresh",
        json={"refresh_token": first["refresh_token"]},
    )
    assert rotated_res.status_code == 200
    second = rotated_res.json()
    assert second["refresh_token"] != first["refresh_token"]

    # Reusing the rotated token must fail AND revoke all active sessions for the user
    replay_res = client.post(
        "/api/auth/refresh",
        json={"refresh_token": first["refresh_token"]},
    )
    assert replay_res.status_code == 401

    revoked_second = client.post(
        "/api/auth/refresh",
        json={"refresh_token": second["refresh_token"]},
    )
    assert revoked_second.status_code == 401

    # Fresh login + explicit logout revokes refresh token
    third = _login().json()
    logout_res = client.post(
        "/api/auth/logout",
        json={"refresh_token": third["refresh_token"]},
    )
    assert logout_res.status_code == 200
    after_logout = client.post(
        "/api/auth/refresh",
        json={"refresh_token": third["refresh_token"]},
    )
    assert after_logout.status_code == 401


def test_inactive_user_is_blocked():
    assert _register().status_code == 201
    tokens = _login().json()

    with TestSession() as db:
        user = db.query(models.User).filter(models.User.email == "alex@example.com").first()
        assert user is not None
        user.is_active = False
        db.commit()

    assert _login().status_code == 403
    assert (
        client.get("/api/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"}).status_code
        == 403
    )
    assert (
        client.post("/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]}).status_code
        == 403
    )
