import logging
import time
import uuid
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException

from app.api import auth, chat, content, dashboard, generate, settings as settings_api
from app.core.config import ROOT, get_settings
from app.core.errors import AppError
from app.core.limits import BodySizeLimit

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("creatormind")


def error(status: int, code: str, message: str, **extra) -> JSONResponse:
    return JSONResponse({"success": False, "error": {"code": code, "message": message, **extra}}, status)


def create_app() -> FastAPI:
    cfg = get_settings()
    app = FastAPI(title="CreatorMind AI API", version="1.0.0", docs_url="/api/docs",
                  redoc_url=None, openapi_url="/api/openapi.json")

    @app.exception_handler(AppError)
    async def app_error(_: Request, exc: AppError):
        return error(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, exc: RequestValidationError):
        # Field names and messages only: never echo submitted values such as passwords.
        fields = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
        first = f"{fields[0]['field']}: {fields[0]['message']}" if fields else "Invalid request."
        return error(422, "invalid_input", first, fields=fields)

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, exc: HTTPException):
        return error(exc.status_code, "http_error", str(exc.detail))

    @app.middleware("http")
    async def guard_and_log(request: Request, call_next):
        start, rid = time.perf_counter(), uuid.uuid4().hex[:8]
        origin = request.headers.get("origin")
        # CSRF defence for cookie auth: browser writes must come from our own site.
        if (request.method not in ("GET", "HEAD", "OPTIONS") and origin
                and origin.rstrip("/") not in cfg.cors_list
                and urlsplit(origin).netloc != request.headers.get("host")):
            return error(403, "bad_origin", "Request origin is not allowed.")
        try:
            response = await call_next(request)
        except Exception:
            log.exception("rid=%s unhandled error on %s", rid, request.url.path)
            response = error(500, "server_error", "Something went wrong on our side.")
        # Path only: no query strings, headers or bodies, so no secrets reach the log.
        log.info("rid=%s %s %s %s %.0fms", rid, request.method, request.url.path, response.status_code,
                 (time.perf_counter() - start) * 1000)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.url.path.startswith("/api/") and not request.url.path.startswith("/api/docs"):
            response.headers["Cache-Control"] = "no-store"
        if cfg.is_production:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response

    app.add_middleware(BodySizeLimit, default=cfg.max_request_bytes,
                       upload=cfg.max_upload_bytes + 64 * 1024, upload_path="/api/chat/upload")
    app.add_middleware(CORSMiddleware, allow_origins=cfg.cors_list, allow_credentials=True,
                       allow_methods=["GET", "POST", "PUT", "DELETE"],
                       allow_headers=["Content-Type", "Authorization"])

    for module in (auth, generate, chat, content, dashboard, settings_api):
        app.include_router(module.router)

    @app.get("/api/health", tags=["status"])
    def health():
        return {"status": "ok"}

    dist = Path(ROOT) / "frontend" / "dist"
    if dist.is_dir():
        @app.get("/{path:path}", include_in_schema=False)
        def spa(path: str):
            if path.startswith("api/"):
                return error(404, "not_found", "No such endpoint.")
            file = (dist / path).resolve()
            if path and file.is_file() and file.is_relative_to(dist.resolve()):
                return FileResponse(file)
            return FileResponse(dist / "index.html")

    return app


app = create_app()
