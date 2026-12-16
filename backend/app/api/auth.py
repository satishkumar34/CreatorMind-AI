from fastapi import APIRouter, Request, Response
from sqlalchemy import func, or_, select

from app.api.deps import COOKIE, DB, CurrentUser
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import create_token, hash_password, verify_password
from app.models.models import User, UserPreferences
from app.schemas.auth import DeleteAccount, LoginRequest, PasswordChange, ProfileUpdate, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["auth"])


def public(user: User) -> dict:
    return {"id": user.id, "username": user.username, "email": user.email, "created_at": user.created_at}


def _throttle(request: Request, key: str) -> None:
    limit = get_settings().auth_rate_limit_per_minute
    ip = request.client.host if request.client else "unknown"
    limiter.check(f"auth:{ip}:{key}", limit, 60, "Too many attempts. Wait a minute and try again.")
    # Also per account, so a spoofed or rotating IP cannot keep guessing one password.
    limiter.check(f"auth-key:{key}", limit * 2 if "@" in key else limit * 20, 60,
                  "Too many attempts. Wait a minute and try again.")
    limiter.check(f"auth-ip:{ip}", limit * 3, 60, "Too many attempts. Wait a minute and try again.")


def _sign_in(response: Response, user: User) -> dict:
    s = get_settings()
    token = create_token(user.id, user.token_version)
    response.set_cookie(COOKIE, token, max_age=s.access_token_minutes * 60, httponly=True,
                        secure=s.is_production, samesite="lax", path="/")
    return {"user": public(user), "access_token": token, "token_type": "bearer"}


@router.post("/register", status_code=201)
def register(body: RegisterRequest, request: Request, response: Response, db: DB):
    _throttle(request, "register")
    email = body.email.lower()
    if db.scalar(select(User.id).where(or_(User.email == email,
                                           func.lower(User.username) == body.username.lower()))):
        raise AppError("That email or username is already registered.", 409, "conflict")
    user = User(username=body.username, email=email, password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    db.add(UserPreferences(user_id=user.id))
    db.commit()
    return _sign_in(response, user)


@router.post("/login")
def login(body: LoginRequest, request: Request, response: Response, db: DB):
    email = body.email.lower()
    _throttle(request, email)
    user = db.scalar(select(User).where(User.email == email))
    if not verify_password(body.password, user.password_hash if user else None):
        raise AppError("Incorrect email or password.", 401, "bad_credentials")
    return _sign_in(response, user)


@router.get("/me")
def me(user: CurrentUser):
    return public(user)


@router.post("/logout")
def logout(response: Response, user: CurrentUser, db: DB):
    user.token_version += 1  # revokes every token issued before now
    db.commit()
    response.delete_cookie(COOKIE, path="/")
    return {"success": True}


@router.put("/profile")
def update_profile(body: ProfileUpdate, user: CurrentUser, db: DB):
    clash = db.scalar(select(User.id).where(func.lower(User.username) == body.username.lower(),
                                            User.id != user.id))
    if clash:
        raise AppError("That username is taken.", 409, "conflict")
    user.username = body.username
    db.commit()
    return public(user)


@router.put("/password")
def change_password(body: PasswordChange, request: Request, response: Response, user: CurrentUser, db: DB):
    _throttle(request, f"pw{user.id}")
    if not verify_password(body.current_password, user.password_hash):
        raise AppError("Your current password is incorrect.", 400)
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1
    db.commit()
    return _sign_in(response, user)


@router.delete("/account")
def delete_account(body: DeleteAccount, request: Request, response: Response, user: CurrentUser, db: DB):
    _throttle(request, f"del{user.id}")
    if not verify_password(body.password, user.password_hash):
        raise AppError("Your password is incorrect.", 400)
    db.delete(user)  # foreign keys cascade to all of this user's rows
    db.commit()
    response.delete_cookie(COOKIE, path="/")
    return {"success": True}
