import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException

import forge_auth


def _make_rsa_keypair():
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return private_key, private_key.public_key()


def test_verify_forge_token_rejects_missing_header(monkeypatch):
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/test-app")
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(None)
    assert exc.value.status_code == 401


def test_verify_forge_token_accepts_valid_rs256_fit(monkeypatch):
    priv, pub = _make_rsa_keypair()
    app_id = "ari:cloud:ecosystem::app/test-app"
    monkeypatch.setenv("FORGE_APP_ID", app_id)
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setattr(forge_auth, "_get_signing_key", lambda _token: pub)

    token = jwt.encode(
        {
            "iss": "forge/invocation-token",
            "aud": app_id,
            "iat": int(time.time()),
            "exp": int(time.time()) + 120,
            "app": {"id": app_id, "installationId": "inst-1"},
            "context": {"cloudId": "cloud-1"},
            "principal": "user-1",
        },
        priv,
        algorithm="RS256",
    )
    ctx = forge_auth.verify_forge_token(f"Bearer {token}")
    assert ctx.app_id == app_id
    assert ctx.installation_id == "inst-1"
    assert ctx.cloud_id == "cloud-1"
    assert ctx.principal_id == "user-1"


def test_verify_forge_token_rejects_wrong_audience(monkeypatch):
    priv, pub = _make_rsa_keypair()
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/expected")
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setattr(forge_auth, "_get_signing_key", lambda _token: pub)

    token = jwt.encode(
        {
            "iss": "forge/invocation-token",
            "aud": "ari:cloud:ecosystem::app/other",
            "exp": int(time.time()) + 120,
        },
        priv,
        algorithm="RS256",
    )
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(f"Bearer {token}")
    assert exc.value.status_code == 401


def test_forge_dev_bypass_blocked_in_production(monkeypatch):
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("FORGE_APP_ID", "ari:cloud:ecosystem::app/test-app")
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(None)
    assert exc.value.status_code == 401


def test_verify_forge_token_rejects_malformed_and_expired_tokens(monkeypatch):
    priv, pub = _make_rsa_keypair()
    app_id = "ari:cloud:ecosystem::app/test-app"
    monkeypatch.setenv("FORGE_APP_ID", app_id)
    monkeypatch.delenv("FORGE_DEV_BYPASS", raising=False)
    monkeypatch.setattr(forge_auth, "_get_signing_key", lambda _token: pub)

    # Non-Bearer header
    with pytest.raises(HTTPException) as exc_non_bearer:
        forge_auth.verify_forge_token("Basic abc123")
    assert exc_non_bearer.value.status_code == 401

    # Malformed JWT
    with pytest.raises(HTTPException) as exc_malformed:
        forge_auth.verify_forge_token("Bearer not-a-jwt")
    assert exc_malformed.value.status_code == 401

    # Expired JWT (beyond leeway=5)
    expired_token = jwt.encode(
        {
            "iss": "forge/invocation-token",
            "aud": app_id,
            "iat": int(time.time()) - 120,
            "exp": int(time.time()) - 30,
        },
        priv,
        algorithm="RS256",
    )
    with pytest.raises(HTTPException) as exc_expired:
        forge_auth.verify_forge_token(f"Bearer {expired_token}")
    assert exc_expired.value.status_code == 401

    # Unset FORGE_APP_ID fails closed with 401
    monkeypatch.delenv("FORGE_APP_ID", raising=False)
    valid_token = jwt.encode(
        {
            "iss": "forge/invocation-token",
            "aud": app_id,
            "iat": int(time.time()),
            "exp": int(time.time()) + 120,
        },
        priv,
        algorithm="RS256",
    )
    with pytest.raises(HTTPException) as exc_unset_app:
        forge_auth.verify_forge_token(f"Bearer {valid_token}")
    assert exc_unset_app.value.status_code == 401


def test_forge_dev_bypass_only_works_outside_production(monkeypatch):
    app_id = "ari:cloud:ecosystem::app/test-app"
    monkeypatch.setenv("FORGE_DEV_BYPASS", "1")
    monkeypatch.setenv("FORGE_APP_ID", app_id)
    monkeypatch.setenv("ENVIRONMENT", "development")

    ctx = forge_auth.verify_forge_token(None)
    assert isinstance(ctx, forge_auth.ForgeContext)
    assert ctx.app_id == app_id

    # Case-insensitive production check still blocks bypass
    monkeypatch.setenv("ENVIRONMENT", "Production")
    with pytest.raises(HTTPException) as exc:
        forge_auth.verify_forge_token(None)
    assert exc.value.status_code == 401
