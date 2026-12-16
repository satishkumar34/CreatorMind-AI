from types import SimpleNamespace as NS

import pytest

from app.services.azure_ai_service import normalize_endpoint, strict_schema
from app.schemas.generate import RepurposeOut, TitleOut
from fakes import api_error, json_response, response, text

CAPTION = {"platform": "instagram", "category": "Dance", "topic": "Bhangra performance", "variations": 2}
CAPTIONS = {"variations": [{"text": "Every beat tells a story.", "style": "energetic"},
                           {"text": "Good music, great moves.", "style": "casual"}],
            "hashtags": ["#PunjabiDance", "Dance Performance", "#punjabidance", "#trending"]}


def test_caption(client, fake):
    fake.replies = [json_response(CAPTIONS)]
    r = client.post("/api/generate/caption", json=CAPTION).json()
    assert r["success"] and r["content_type"] == "caption" and len(r["variations"]) == 2
    assert r["hashtags"] == ["#PunjabiDance", "#DancePerformance"]
    call = fake.calls[0]
    assert call["model"] == "test-model" and call["store"] is False
    assert call["text"]["format"]["strict"] is True and "tools" not in call
    assert client.get("/api/dashboard/stats").json()["total_generated"] == 1


def test_research_uses_web_search_and_returns_sources(client, fake):
    cite = NS(type="url_citation", url="https://example.com/a", title="A")
    fake.replies = [response(NS(type="web_search_call", action=NS(query="bhangra")),
                             text("- note", [cite])), json_response(CAPTIONS)]
    r = client.post("/api/generate/caption", json={**CAPTION, "research": True}).json()
    assert fake.calls[0]["tools"] == [{"type": "web_search"}]
    assert r["sources"] == [{"url": "https://example.com/a", "title": "A"}]
    assert any(s["tool"] == "web_search" for s in r["agent_steps"])


def test_self_check_revises_once(client, fake):
    short = {**CAPTIONS, "variations": CAPTIONS["variations"][:1]}
    fake.replies = [json_response(short), json_response(CAPTIONS)]
    r = client.post("/api/generate/caption", json=CAPTION).json()
    assert len(r["variations"]) == 2 and len(fake.calls) == 2 and r["warnings"] == []


def test_hashtags(client, fake):
    fake.replies = [json_response({"niche": ["#a", "#b"], "broad": ["#c"], "topic_specific": ["#d"],
                                   "community": ["#e", "#a"]})]
    r = client.post("/api/generate/hashtags", json={"platform": "youtube", "category": "Food",
                                                    "topic": "street food", "count": 5}).json()
    assert r["niche"] == ["#a", "#b"] and r["community"] == ["#e"]


def test_description(client, fake):
    fake.replies = [json_response({"introduction": "Hi", "body": "Body", "keywords": ["k"],
                                   "call_to_action": "Follow", "hashtags": ["#x"]})]
    r = client.post("/api/generate/description", json={"platform": "youtube", "category": "Travel",
                                                       "topic": "Goa vlog", "include_hashtags": False}).json()
    assert r["introduction"] == "Hi" and r["hashtags"] == []


def scene(a, b):
    return {"start_second": a, "end_second": b, "visual": "v", "voiceover": "go", "on_screen_text": ""}


def test_script_timeline_is_checked(client, fake):
    base = {"hook": {"text": "Stop", "seconds": 3}, "closing": "Bye", "call_to_action": "Follow"}
    fake.replies = [json_response({**base, "scenes": [scene(0, 5), scene(8, 15)]}),
                    json_response({**base, "scenes": [scene(0, 5), scene(5, 15)]})]
    r = client.post("/api/generate/script", json={"category": "Food", "topic": "Chai", "duration": 15,
                                                  "audience": "students"}).json()
    assert r["scenes"][1]["start_second"] == 5 and "Revising" in r["agent_steps"][1]["label"]


def test_title_ideas_repurpose(client, fake):
    fake.replies = [json_response({"titles": [{"text": "One", "angle": "a"}, {"text": "Two", "angle": "b"}]})]
    r = client.post("/api/generate/title", json={"format": "youtube_shorts", "topic": "Chai", "variations": 2})
    assert r.json()["platform"] == "youtube"
    idea = {k: "x" for k in ("title", "concept", "hook", "video_format", "suggested_duration",
                             "caption_concept")}
    fake.replies = [json_response({"ideas": [idea]})]
    r = client.post("/api/generate/ideas", json={"niche": "tech", "platform": "youtube", "audience": "devs",
                                                 "content_format": "Shorts", "count": 1})
    assert r.json()["ideas"][0]["title"] == "x"
    version = lambda n: {"title": n, "caption": "c" + n, "description": "d" + n, "cta": "go", "hashtags": []}
    fake.replies = [json_response({"instagram_reels": version("i"), "facebook_reels": version("f"),
                                   "youtube_shorts": version("y")})]
    r = client.post("/api/generate/repurpose", json={"topic": "Morning routine"}).json()
    assert len({r[k]["caption"] for k in ("instagram_reels", "facebook_reels", "youtube_shorts")}) == 3


@pytest.mark.parametrize("kind,status,code", [("timeout", 504, "ai_timeout"), ("auth", 502, "ai_auth"),
                                              ("rate", 429, "ai_rate_limited"), ("server", 502, "ai_error"),
                                              ("connection", 502, "ai_unreachable")])
def test_azure_failures(client, fake, kind, status, code):
    fake.replies = [api_error(kind)]
    r = client.post("/api/generate/caption", json=CAPTION)
    assert r.status_code == status and r.json()["error"]["code"] == code
    assert "secret-detail" not in r.text
    assert client.get("/api/dashboard/stats").json()["total_generated"] == 0


def test_malformed_output_retries_then_fails_without_fake_content(client, fake):
    fake.replies = [response(text("not json")), response(text('{"variations": 1}'))]
    r = client.post("/api/generate/caption", json=CAPTION)
    assert r.status_code == 502 and r.json()["error"]["code"] == "ai_invalid_output"
    assert "variations" not in r.json() and len(fake.calls) == 2


def test_truncated_answer(client, fake):
    fake.replies = [response(status="incomplete", reason="max_output_tokens")]
    assert client.post("/api/generate/caption", json=CAPTION).json()["error"]["code"] == "ai_incomplete"


def test_not_configured(client):
    from app.core.config import Settings
    from app.main import app
    from app.services.azure_ai_service import AzureAIService, get_ai_service
    app.dependency_overrides[get_ai_service] = lambda: AzureAIService(Settings(_env_file=None))
    r = client.post("/api/generate/caption", json=CAPTION)
    assert r.status_code == 503 and r.json()["error"]["code"] == "ai_not_configured"


@pytest.mark.parametrize("patch", [{"platform": "tiktok"}, {"topic": " "}, {"variations": 50},
                                   {"unknown": 1}, {"topic": "x" * 5000}])
def test_invalid_input(client, patch):
    assert client.post("/api/generate/caption", json={**CAPTION, **patch}).status_code == 422


def test_request_size_limit(client):
    r = client.post("/api/generate/caption", content=b"x" * 400_000,
                    headers={"Content-Type": "application/json"})
    assert r.status_code == 413


def test_ai_rate_limit(client, fake):
    fake.replies = [json_response(CAPTIONS) for _ in range(20)]
    codes = [client.post("/api/generate/caption", json=CAPTION).status_code for _ in range(16)]
    assert codes[:15] == [200] * 15 and codes[15] == 429


@pytest.mark.parametrize("given", [
    "https://r.openai.azure.com", "https://r.openai.azure.com/", "https://r.openai.azure.com/openai/v1",
    "https://r.openai.azure.com/openai/v1/responses", "https://r.openai.azure.com/openai"])
def test_endpoint_forms(given):
    assert normalize_endpoint(given) == "https://r.openai.azure.com/openai/v1/"


def test_strict_schema_keeps_fields_named_title():
    schema = strict_schema(RepurposeOut)
    version = schema["$defs"]["PlatformVersion"]
    assert "title" in version["properties"] and "title" in version["required"]
    assert version["additionalProperties"] is False
    assert "title" not in strict_schema(TitleOut)
