from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError

from app.core.config import get_settings

_hasher = PasswordHasher()
_DUMMY = _hasher.hash("timing-equaliser-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    # Verify against a dummy hash when the user does not exist, so timing does not reveal it.
    try:
        return _hasher.verify(password_hash or _DUMMY, password) and password_hash is not None
    except (Argon2Error, InvalidHashError):
        return False


def create_token(user_id: int, token_version: int) -> str:
    s = get_settings()
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user_id), "ver": token_version, "iat": now,
               "exp": now + timedelta(minutes=s.access_token_minutes)}
    return jwt.encode(payload, s.secret_key, algorithm="HS256")


def decode_token(token: str) -> tuple[int, int] | None:
    try:
        data = jwt.decode(token, get_settings().secret_key, algorithms=["HS256"],
                          options={"require": ["sub", "exp", "ver"]})
        return int(data["sub"]), int(data["ver"])
    except (jwt.PyJWTError, ValueError, KeyError):
        return None
