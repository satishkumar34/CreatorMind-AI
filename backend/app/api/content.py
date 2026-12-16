from fastapi import APIRouter, Query
from sqlalchemy import String, cast, func, select

from app.api.deps import DB, CurrentUser
from app.core.errors import not_found
from app.models.models import GeneratedContent as C
from app.schemas.common import ContentType
from app.schemas.content import ContentOut, ContentSave, ContentUpdate

router = APIRouter(prefix="/api/content", tags=["content library"])


def owned(db, user_id: int, content_id: int) -> C:
    row = db.get(C, content_id)
    if not row or row.user_id != user_id:  # 404, not 403: do not reveal other users' ids
        raise not_found("Content")
    return row


@router.post("/save", status_code=201, response_model=ContentOut)
def save(body: ContentSave, user: CurrentUser, db: DB):
    row = C(user_id=user.id, origin="saved", is_saved=True, **body.model_dump(mode="json"))
    db.add(row)
    db.commit()
    return row


@router.get("")
def list_content(user: CurrentUser, db: DB, q: str = Query("", max_length=100),
                 content_type: ContentType | None = None,
                 platform: str | None = Query(None, pattern="^(instagram|facebook|youtube|multi)$"),
                 page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)):
    where = [C.user_id == user.id, C.is_saved.is_(True)]
    if content_type:
        where.append(C.content_type == content_type.value)
    if platform:
        where.append(C.platform == platform)
    if q.strip():
        term = q.strip()
        # JSON columns store non-ASCII text escaped, so also match the escaped form.
        escaped = term.encode("unicode_escape").decode()
        body = func.lower(cast(C.generated_output, String))
        cond = C.topic.icontains(term, autoescape=True) | body.contains(term.lower(), autoescape=True)
        if escaped != term:
            cond = cond | body.contains(escaped.lower(), autoescape=True)
        where.append(cond)
    total = db.scalar(select(func.count()).select_from(C).where(*where))
    rows = db.scalars(select(C).where(*where).order_by(C.updated_at.desc(), C.id.desc())
                      .offset((page - 1) * page_size).limit(page_size))
    return {"items": [ContentOut.model_validate(r) for r in rows], "total": total,
            "page": page, "page_size": page_size}


@router.get("/{content_id}", response_model=ContentOut)
def get_one(content_id: int, user: CurrentUser, db: DB):
    return owned(db, user.id, content_id)


@router.put("/{content_id}", response_model=ContentOut)
def update(content_id: int, body: ContentUpdate, user: CurrentUser, db: DB):
    row = owned(db, user.id, content_id)
    for key, value in body.model_dump(exclude_none=True).items():
        setattr(row, key, value)
    db.commit()
    return row


@router.delete("/{content_id}")
def delete(content_id: int, user: CurrentUser, db: DB):
    db.delete(owned(db, user.id, content_id))
    db.commit()
    return {"success": True}
