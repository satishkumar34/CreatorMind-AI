from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.api.deps import DB, CurrentUser
from app.models.models import GeneratedContent as C
from app.schemas.content import ContentOut

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/stats")
def stats(user: CurrentUser, db: DB):
    mine = C.user_id == user.id
    generated = [mine, C.origin == "generated"]

    def count(*where):
        return db.scalar(select(func.count()).select_from(C).where(*where))

    def grouped(column, *extra):
        rows = db.execute(select(column, func.count()).where(*generated, *extra).group_by(column)
                          .order_by(func.count().desc()).limit(6))
        return [{"name": n, "count": c} for n, c in rows]

    return {"total_generated": count(*generated), "saved_count": count(mine, C.is_saved.is_(True)),
            "popular_categories": grouped(C.category, C.category != ""),
            "by_type": grouped(C.content_type)}


@router.get("/recent")
def recent(user: CurrentUser, db: DB, limit: int = Query(6, ge=1, le=20)):
    rows = db.scalars(select(C).where(C.user_id == user.id, C.origin == "generated")
                      .order_by(C.id.desc()).limit(limit))
    return [ContentOut.model_validate(r) for r in rows]
