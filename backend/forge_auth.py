"""Atlassian Forge Invocation Token (FIT) verification middleware."""
from dataclasses import dataclass
from functools import lru_cache
import os

import jwt
from fastapi import Header, HTTPException

FORGE_JWKS_URL = "https://forge.cdn.prod.atlassian-dev.net/.well-known/jwks.json"
FORGE_ISSUER = "forge/invocation-token"


@dataclass
class ForgeContext:
    """Verified caller identity extracted from a Forge Invocation Token."""

    app_id: str
    installation_id: str | None = None
    principal_id: str | None = None
    cloud_id: str | None = None


@lru_cache(maxsize=1)
def _get_jwk_client() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(FORGE_JWKS_URL, cache_keys=True)


def _get_signing_key(token: str):
    """Fetch and cache the RSA public signing key for a Forge JWT."""
    return _get_jwk_client().get_signing_key_from_jwt(token).key


def _extract_principal_id(claims: dict) -> str | None:
    principal = claims.get("principal")
    if isinstance(principal, str):
        return principal
    if isinstance(principal, dict):
        value = principal.get("id") or principal.get("accountId")
        return value if isinstance(value, str) else None
    return None


def verify_forge_token(
    authorization: str | None = Header(default=None),
) -> ForgeContext:
    """FastAPI dependency verifying an Atlassian Forge Invocation Token (FIT)."""
    environment = os.getenv("ENVIRONMENT", "").strip().lower()
    dev_bypass = os.getenv("FORGE_DEV_BYPASS", "").strip() == "1"
    if dev_bypass and environment != "production":
        app_id = os.getenv("FORGE_APP_ID", "").strip() or "dev-bypass"
        return ForgeContext(
            app_id=app_id,
            installation_id="dev-installation",
            principal_id="dev-principal",
            cloud_id="dev-cloud",
        )

    expected_app_id = os.getenv("FORGE_APP_ID", "").strip()
    if not expected_app_id:
        raise HTTPException(status_code=401, detail="FORGE_APP_ID is not configured")

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid Authorization header",
        )

    token = authorization[len("Bearer ") :].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Empty Bearer token")

    try:
        signing_key = _get_signing_key(token)
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=["RS256"],
            issuer=FORGE_ISSUER,
            audience=expected_app_id,
            leeway=5,
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=401,
            detail="Invalid Forge invocation token",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=401,
            detail="Failed to verify Forge invocation token",
        ) from exc

    app_claim = claims.get("app") if isinstance(claims.get("app"), dict) else {}
    context_claim = (
        claims.get("context") if isinstance(claims.get("context"), dict) else {}
    )

    app_id = app_claim.get("id")
    if not isinstance(app_id, str) or not app_id:
        app_id = expected_app_id

    installation_id = app_claim.get("installationId")
    if installation_id is not None and not isinstance(installation_id, str):
        installation_id = str(installation_id)

    cloud_id = context_claim.get("cloudId")
    if cloud_id is not None and not isinstance(cloud_id, str):
        cloud_id = str(cloud_id)

    return ForgeContext(
        app_id=app_id,
        installation_id=installation_id,
        principal_id=_extract_principal_id(claims),
        cloud_id=cloud_id,
    )
