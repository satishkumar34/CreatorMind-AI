"""A stand-in for the OpenAI client, so tests never make paid model calls."""
import json
from types import SimpleNamespace as NS

import httpx2
import openai


def text(value: str, annotations=()):
    return NS(type="message", content=[NS(type="output_text", text=value, annotations=list(annotations))])


def response(*items, status="completed", rid="resp_1", reason=None):
    return NS(id=rid, status=status, output=list(items), error=None,
              incomplete_details=NS(reason=reason) if reason else None)


def json_response(data) -> NS:
    return response(text(json.dumps(data)))


def api_error(kind: str):
    req = httpx2.Request("POST", "https://example.invalid")
    if kind == "timeout":
        return openai.APITimeoutError(request=req)
    if kind == "connection":
        return openai.APIConnectionError(request=req)
    cls, status = {"auth": (openai.AuthenticationError, 401), "rate": (openai.RateLimitError, 429),
                   "server": (openai.InternalServerError, 500)}[kind]
    return cls("secret-detail-from-provider", response=httpx2.Response(status, request=req), body=None)


class FakeClient:
    """Queue replies (or exceptions) in `replies`; every request is recorded in `calls`."""

    def __init__(self):
        self.replies: list = []
        self.calls: list[dict] = []
        self.deleted: list[str] = []
        self.responses = NS(create=self._create)
        self.files = NS(create=lambda **kw: NS(id="file-abc"),
                        delete=lambda file_id, **kw: self.deleted.append(file_id))
        self.containers = NS(files=NS(content=NS(retrieve=lambda **kw: NS(content=b"a,b\n1,2\n"))))

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply
