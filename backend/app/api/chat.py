from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import select

from app.api.deps import AI, DB, AIUser, CurrentUser
from app.core.errors import AppError, not_found
from app.models.models import ChatMessage, ChatSession
from app.services.chat_service import run_agent

router = APIRouter(prefix="/api/chat", tags=["AI assistant"])


class ChatRequest(BaseModel):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
    session_id: int | None = None
    attachment_ids: list[int] = Field(default_factory=list, max_length=5)
    web_search: bool = True
    code_interpreter: bool = False


def message_out(m: ChatMessage) -> dict:
    return {"id": m.id, "role": m.role, "message": m.message, "created_at": m.created_at, **(m.meta or {})}


def owned_session(db, user_id: int, session_id: int) -> ChatSession:
    session = db.get(ChatSession, session_id)
    if not session or session.user_id != user_id:
        raise not_found("Conversation")
    return session


@router.post("")
def chat(body: ChatRequest, user: AIUser, db: DB, ai: AI):
    session = owned_session(db, user.id, body.session_id) if body.session_id else None
    session, reply = run_agent(db, ai, user.id, session, body.message, body.attachment_ids,
                               body.web_search, body.code_interpreter)
    return {"success": True, "session_id": session.id, "title": session.title, "reply": message_out(reply)}


@router.post("/upload", status_code=501)
def upload_unavailable():
    raise AppError("File uploads and code interpreter are not supported in local Ollama mode yet. Paste text into the chat instead.", 501, "feature_unavailable")


@router.get("/sessions")
def sessions(user: CurrentUser, db: DB):
    rows = db.scalars(select(ChatSession).where(ChatSession.user_id == user.id)
                      .order_by(ChatSession.id.desc()).limit(50))
    return [{"id": s.id, "title": s.title, "created_at": s.created_at} for s in rows]


@router.get("/sessions/{session_id}")
def session_detail(session_id: int, user: CurrentUser, db: DB):
    s = owned_session(db, user.id, session_id)
    return {"id": s.id, "title": s.title, "messages": [message_out(m) for m in s.messages]}


@router.delete("/sessions/{session_id}")
def delete_session(session_id: int, user: CurrentUser, db: DB):
    s = owned_session(db, user.id, session_id)
    db.delete(s)
    db.commit()
    return {"success": True}


@router.get("/files/{file_id}")
def download(file_id: int, user: CurrentUser, db: DB):
    f = db.get(ChatFile, file_id)
    if not f or f.user_id != user.id or f.data is None:
        raise not_found("File")
    mime = mimetypes.guess_type(f.filename)[0] or "application/octet-stream"
    # Always an attachment: generated HTML or SVG must never run on this origin.
    return Response(f.data, media_type=mime, headers={
        "Content-Disposition": f"attachment; filename*=UTF-8''{quote(f.filename)}",
        "Content-Security-Policy": "sandbox"})
