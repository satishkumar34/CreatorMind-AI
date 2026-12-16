"""Local Ollama assistant with safe tools for the user's own content library."""
import json
import logging
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.errors import AppError
from app.models.models import ChatMessage, ChatSession, GeneratedContent
from app.prompts.templates import AGENT_PROMPT
from app.services.azure_ai_service import OllamaAIService

log = logging.getLogger("creatormind.chat")
MAX_ROUNDS = 5
HISTORY = 20

TOOLS = [
    {"type": "function", "function": {"name": "search_library",
     "description": "Search the user's saved content library.",
     "parameters": {"type": "object", "properties": {"query": {"type": "string"}},
                     "required": ["query"]}}},
    {"type": "function", "function": {"name": "save_to_library",
     "description": "Save content to the user's library only when explicitly requested.",
     "parameters": {"type": "object", "properties": {
         "title": {"type": "string"}, "text": {"type": "string"},
         "content_type": {"type": "string", "enum": ["caption", "hashtags", "description", "title", "script", "ideas", "note"]},
         "platform": {"type": "string", "enum": ["instagram", "facebook", "youtube", "multi"]}},
         "required": ["title", "text", "content_type", "platform"]}}}
]


def run_function(db: Session, user_id: int, name: str, args: dict) -> tuple[dict, str]:
    if name == "search_library":
        q = str(args.get("query", "")).strip().lower()
        rows = db.scalars(select(GeneratedContent).where(
            GeneratedContent.user_id == user_id, GeneratedContent.is_saved.is_(True))
            .order_by(GeneratedContent.updated_at.desc()).limit(200)).all()
        hits = [r for r in rows if not q or q in (r.topic + json.dumps(r.generated_output, ensure_ascii=False)).lower()][:5]
        return {"items": [{"id": r.id, "type": r.content_type, "platform": r.platform,
                           "topic": r.topic, "content": json.dumps(r.generated_output, ensure_ascii=False)[:1200]}
                          for r in hits]}, f"Searched your library ({len(hits)} found)"
    if name == "save_to_library":
        text, title = str(args.get("text", ""))[:20000].strip(), str(args.get("title", ""))[:200].strip()
        platform = args.get("platform", "multi")
        kind = args.get("content_type", "note")
        if not text or platform not in ("instagram", "facebook", "youtube", "multi"):
            return {"error": "Missing text or invalid platform."}, "Could not save"
        row = GeneratedContent(user_id=user_id, content_type=kind, platform=platform,
                               topic=title or text[:80], input_parameters={"source": "assistant"},
                               generated_output={"text": text}, origin="saved", is_saved=True)
        db.add(row); db.commit()
        return {"saved": True, "id": row.id}, "Saved to your library"
    return {"error": "Unknown tool."}, "Unknown tool"


def run_agent(db: Session, ai: OllamaAIService, user_id: int, session: ChatSession | None,
              message: str, attachment_ids: list[int], use_web: bool, use_code: bool):
    if attachment_ids:
        raise AppError("File attachments and code interpreter are not available in local Ollama mode yet. Paste the relevant text into your message.", 400, "attachments_unavailable")
    history = []
    if session:
        history = [{"role": m.role, "content": m.message} for m in session.messages[-HISTORY:]]
    if use_web:
        # No external search is silently claimed; the model is told to be transparent.
        message += "\n\nNote: You do not have live web access. Do not claim to have searched the web or cite invented sources."
    instructions = AGENT_PROMPT + f"\nToday's date is {datetime.now():%Y-%m-%d}. You are running locally through Ollama."
    db.commit()
    messages = history + [{"role": "user", "content": message}]
    steps = []
    for _ in range(MAX_ROUNDS):
        resp = ai.complete(instructions=instructions, messages=messages, tools=TOOLS)
        msg = resp.choices[0].message
        if not msg.tool_calls:
            answer = (msg.content or "").strip()
            break
        assistant_call = {"role": "assistant", "content": msg.content or "", "tool_calls": []}
        for call in msg.tool_calls:
            assistant_call["tool_calls"].append({"id": call.id, "type": "function",
                "function": {"name": call.function.name, "arguments": call.function.arguments}})
        messages.append(assistant_call)
        for call in msg.tool_calls:
            try:
                args = json.loads(call.function.arguments or "{}")
            except json.JSONDecodeError:
                args = {}
            result, label = run_function(db, user_id, call.function.name, args)
            steps.append({"tool": call.function.name, "label": label})
            messages.append({"role": "tool", "tool_call_id": call.id,
                             "content": json.dumps(result, ensure_ascii=False)})
    else:
        raise AppError("The assistant used too many tool steps. Try a more specific request.", 502, "ai_loop")
    if not answer:
        raise AppError("The local model returned an empty answer. Please try again.", 502, "ai_invalid_output")
    if not session:
        session = ChatSession(user_id=user_id, title=message.strip()[:60])
        db.add(session); db.flush()
    db.add(ChatMessage(session_id=session.id, role="user", message=message,
                       meta={"attachments": [], "steps": []}))
    reply = ChatMessage(session_id=session.id, role="assistant", message=answer,
                        meta={"sources": [], "steps": steps, "files": [],
                              "warnings": (["Live web search and code interpreter are disabled in local mode."] if use_web or use_code else [])})
    db.add(reply); db.commit()
    return session, reply
