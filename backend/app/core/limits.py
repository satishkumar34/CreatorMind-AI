"""Request size limit enforced on the bytes actually received, not only Content-Length."""
from starlette.responses import JSONResponse


class BodySizeLimit:
    def __init__(self, app, default: int, upload: int, upload_path: str):
        self.app, self.default, self.upload, self.upload_path = app, default, upload, upload_path

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = self.upload if scope["path"] == self.upload_path else self.default
        too_large = JSONResponse({"success": False, "error": {
            "code": "too_large", "message": "Request is too large."}}, 413)
        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] != "http.request":
                return
            chunks.append(message.get("body", b""))
            size += len(chunks[-1])
            if size > limit:
                return await too_large(scope, receive, send)
            if not message.get("more_body"):
                break
        body, sent = b"".join(chunks), False

        async def replay():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        await self.app(scope, replay, send)
