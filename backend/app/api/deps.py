from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import decode_token
from app.database.session import get_db
from app.models.models import User
from app.services.azure_ai_service import OllamaAIService, get_ai_service

COOKIE = "cm_session"
DB = Annotated[Session, Depends(get_db)]
AI = Annotated[OllamaAIService, Depends(get_ai_service)]


def current_user(request: Request, db: DB) -> User:
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else request.cookies.get(COOKIE)
    decoded = decode_token(token) if token else None
    user = db.get(User, decoded[0]) if decoded else None
    if not user or user.token_version != decoded[1]:
        raise AppError("Please log in.", 401, "unauthorized")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def ai_rate_limit(user: CurrentUser, db: DB) -> User:
    db.commit()  # do not hold a database connection while the model works
    s = get_settings()
    limiter.check(f"ai-min:{user.id}", s.ai_rate_limit_per_minute, 60,
                  "Too many AI requests. Wait a minute and try again.")
    limiter.check(f"ai-day:{user.id}", s.ai_rate_limit_per_day, 86400,
                  "You have reached today's AI request limit.")
    return user


AIUser = Annotated[User, Depends(ai_rate_limit)]
