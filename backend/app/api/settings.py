from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from app.api.deps import AI, DB, CurrentUser
from app.models.models import UserPreferences
from app.schemas.common import Language, Platform, Tone

router = APIRouter(prefix="/api", tags=["settings"])


class Preferences(BaseModel):
    preferred_language: Language = Language.English
    preferred_platform: Platform = Platform.instagram
    preferred_tone: Tone = Tone.energetic
    theme: Literal["dark", "light", "system"] = "dark"


def _row(db, user_id: int) -> UserPreferences:
    row = db.scalar(select(UserPreferences).where(UserPreferences.user_id == user_id))
    if not row:
        row = UserPreferences(user_id=user_id)
        db.add(row)
        db.commit()
    return row


def _out(row: UserPreferences) -> dict:
    return {k: getattr(row, k) for k in Preferences.model_fields}


@router.get("/settings")
def get_preferences(user: CurrentUser, db: DB):
    return _out(_row(db, user.id))


@router.put("/settings")
def put_preferences(body: Preferences, user: CurrentUser, db: DB):
    row = _row(db, user.id)
    for key, value in body.model_dump(mode="json").items():
        setattr(row, key, value)
    db.commit()
    return _out(row)


@router.get("/status", tags=["status"])
def status(user: CurrentUser, ai: AI):
    """What is configured. Never returns secrets, and does not prove the connection works."""
    return {"ai_configured": ai.configured, "model": ai.settings.ollama_model if ai.configured else None,
            "web_search": ai.settings.enable_web_search,
            "code_interpreter": ai.settings.enable_code_interpreter}
