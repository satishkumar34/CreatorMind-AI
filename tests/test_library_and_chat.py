import json
from types import SimpleNamespace as NS

from conftest import register
from fakes import api_error, response, text

ITEM = {"content_type": "caption", "platform": "instagram", "topic": "Dance reel",
        "generated_output": {"text": "Move to the beat ਭੰਗੜਾ"}}


def save(c, **over):
    r = c.post("/api/content/save", json={**ITEM, **over})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_save_search_filter_edit_delete(client):
    cid = save(client)
    save(client, platform="youtube", content_type="title", topic="Other", generated_output={"text": "zzz"})
    assert client.get("/api/content").json()["total"] == 2
    for query in ("?q=beat", "?q=ਭੰਗੜਾ", "?platform=instagram", "?content_type=caption", "?q=dance"):
        assert [i["id"] for i in client.get("/api/content" + query).json()["items"]] == [cid], query
    assert client.get("/api/content?q=%25").json()["total"] == 0
    r = client.put(f"/api/content/{cid}", json={"generated_output": {"text": "Edited"}})
    assert r.json()["generated_output"] == {"text": "Edited"}
    assert client.get(f"/api/content/{cid}").json()["topic"] == "Dance reel"
    assert client.delete(f"/api/content/{cid}").status_code == 200
    assert client.get(f"/api/content/{cid}").status_code == 404
    stats = client.get("/api/dashboard/stats").json()
    assert stats["saved_count"] == 1 and stats["total_generated"] == 0


def test_users_cannot_touch_each_others_data(make_client, fake):
    a, b = make_client(), make_client()
    register(a, "asha")
    register(b, "bala")
    cid = save(a)
    fake.replies = [response(text("Hello"))]
    sid = a.post("/api/chat", json={"message": "hi"}).json()["session_id"]
    assert b.get(f"/api/content/{cid}").status_code == 404
    assert b.put(f"/api/content/{cid}", json={"topic": "x"}).status_code == 404
    assert b.delete(f"/api/content/{cid}").status_code == 404
    assert b.get("/api/content").json()["total"] == 0
    assert b.get(f"/api/chat/sessions/{sid}").status_code == 404
    assert b.post("/api/chat", json={"message": "x", "session_id": sid}).status_code == 404
    assert b.delete(f"/api/chat/sessions/{sid}").status_code == 404
    up = a.post("/api/chat/upload", files={"file": ("s.csv", b"a,b\n1,2\n")}).json()
    r = b.post("/api/chat", json={"message": "x", "attachment_ids": [up["id"]], "code_interpreter": True})
    assert r.status_code == 404
    assert a.get(f"/api/content/{cid}").status_code == 200


def test_agent_runs_library_tool_for_the_logged_in_user_only(make_client, fake):
    a, b = make_client(), make_client()
    register(a, "asha")
    register(b, "bala")
    save(b, topic="Bala secret")
    save(a, topic="Asha reel")
    call = NS(type="function_call", name="search_library", call_id="c1", arguments='{"query": ""}')
    fake.replies = [response(call, rid="r1"), response(text("You have one item."), rid="r2")]
    r = a.post("/api/chat", json={"message": "what did I save?"}).json()
    output = fake.calls[1]["input"][0]["output"]
    assert "Asha reel" in output and "Bala secret" not in output
    assert fake.calls[1]["previous_response_id"] == "r1"
    assert r["reply"]["steps"][0]["tool"] == "search_library"


def test_agent_tools_context_and_generated_files(client, fake):
    fake.replies = [response(text("First"))]
    sid = client.post("/api/chat", json={"message": "one", "web_search": False}).json()["session_id"]
    assert {t["type"] for t in fake.calls[0]["tools"]} == {"function"}
    up = client.post("/api/chat/upload", files={"file": ("stats.csv", b"views,likes\n10,1\n")}).json()
    cite = NS(type="container_file_citation", container_id="cntr", file_id="cf1", filename="chart.csv")
    fake.replies = [response(NS(type="code_interpreter_call", code="print(1)"), text("Done", [cite]))]
    r = client.post("/api/chat", json={"message": "analyse", "session_id": sid, "attachment_ids": [up["id"]],
                                       "code_interpreter": True}).json()
    call = fake.calls[1]
    code_tool = next(t for t in call["tools"] if t["type"] == "code_interpreter")
    assert code_tool["container"] == {"type": "auto", "file_ids": ["file-abc"]}
    assert any(t["type"] == "web_search" for t in call["tools"])
    assert [m["content"] for m in call["input"][:2]] == ["one", "First"]  # context kept
    made = r["reply"]["files"][0]
    d = client.get(f"/api/chat/files/{made['id']}")
    assert d.content == b"a,b\n1,2\n" and d.headers["content-disposition"].startswith("attachment")
    assert client.delete(f"/api/chat/sessions/{sid}").status_code == 200
    assert fake.deleted == ["file-abc"]


def test_failed_chat_saves_nothing(client, fake):
    fake.replies = [api_error("timeout")]
    assert client.post("/api/chat", json={"message": "hi"}).status_code == 504
    assert client.get("/api/chat/sessions").json() == []


def test_settings(client):
    assert client.get("/api/settings").json()["theme"] == "dark"
    body = {"preferred_language": "Hindi", "preferred_platform": "youtube", "preferred_tone": "funny",
            "theme": "light"}
    assert client.put("/api/settings", json=body).json() == body
    assert client.get("/api/settings").json() == body
    assert client.put("/api/settings", json={**body, "theme": "neon"}).status_code == 422
    status = client.get("/api/status").json()
    assert status["ai_configured"] and "test-key" not in json.dumps(status)


def test_upload_rules(client):
    assert client.post("/api/chat/upload", files={"file": ("x.exe", b"MZ")}).status_code == 415
    big = b"a" * (2 * 1024 * 1024 + 1)
    assert client.post("/api/chat/upload", files={"file": ("big.csv", big)}).status_code == 413


def test_agent_save_tool_persists(client, fake):
    args = json.dumps({"title": "T", "text": "Keep me", "content_type": "caption", "platform": "instagram"})
    fake.replies = [response(NS(type="function_call", name="save_to_library", call_id="c", arguments=args)),
                    response(text("Saved."))]
    assert client.post("/api/chat", json={"message": "save it"}).status_code == 200
    assert client.get("/api/content?q=keep").json()["total"] == 1
