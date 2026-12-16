from fastapi import APIRouter

from app.api.deps import AI, DB, AIUser
from app.models.models import GeneratedContent
from app.schemas import generate as g
from app.services.generator_service import generate

router = APIRouter(prefix="/api/generate", tags=["AI generation"])


def _run(kind: str, body, user, db, ai) -> dict:
    params = body.model_dump(mode="json")
    result = generate(ai, kind, params)
    platform = params.get("platform") or (params["format"].split("_")[0] if "format" in params else "multi")
    topic = params.get("topic") or params["niche"]
    row = GeneratedContent(user_id=user.id, content_type=kind, platform=platform,
                           category=params.get("category") or "", topic=topic[:500],
                           input_parameters=params, generated_output=result["data"])
    db.add(row)
    db.commit()
    return {"success": True, "content_type": kind, "platform": platform, **result["data"],
            "content_id": row.id, "sources": result["sources"], "agent_steps": result["steps"],
            "warnings": result["warnings"]}


@router.post("/caption")
def caption(body: g.CaptionRequest, user: AIUser, db: DB, ai: AI):
    return _run("caption", body, user, db, ai)


@router.post("/hashtags")
def hashtags(body: g.HashtagRequest, user: AIUser, db: DB, ai: AI):
    return _run("hashtags", body, user, db, ai)


@router.post("/description")
def description(body: g.DescriptionRequest, user: AIUser, db: DB, ai: AI):
    return _run("description", body, user, db, ai)


@router.post("/title")
def title(body: g.TitleRequest, user: AIUser, db: DB, ai: AI):
    return _run("title", body, user, db, ai)


@router.post("/script")
def script(body: g.ScriptRequest, user: AIUser, db: DB, ai: AI):
    return _run("script", body, user, db, ai)


@router.post("/ideas")
def ideas(body: g.IdeasRequest, user: AIUser, db: DB, ai: AI):
    return _run("ideas", body, user, db, ai)


@router.post("/repurpose")
def repurpose(body: g.RepurposeRequest, user: AIUser, db: DB, ai: AI):
    return _run("repurpose", body, user, db, ai)
