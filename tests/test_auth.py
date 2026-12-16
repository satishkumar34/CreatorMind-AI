from conftest import register


def test_register_login_logout(make_client):
    c = make_client()
    register(c)
    assert c.get("/api/auth/me").json()["username"] == "asha"
    cookie = c.cookies.get("cm_session")
    assert c.post("/api/auth/logout").status_code == 200
    assert c.get("/api/auth/me").status_code == 401
    # the old token is revoked, not merely forgotten by the browser
    assert c.get("/api/auth/me", headers={"Authorization": f"Bearer {cookie}"}).status_code == 401
    r = c.post("/api/auth/login", json={"email": "ASHA@example.com", "password": "Passw0rd!x"})
    assert r.status_code == 200
    assert "HttpOnly" in r.headers["set-cookie"]


def test_password_is_hashed(make_client):
    from app.core.security import hash_password
    h = hash_password("Passw0rd!x")
    assert h.startswith("$argon2") and "Passw0rd" not in h


def test_bad_registration_and_login(make_client):
    c = make_client()
    register(c)
    dup = c.post("/api/auth/register", json={"username": "other", "email": "asha@example.com",
                                             "password": "Passw0rd!x"})
    assert dup.status_code == 409
    weak = c.post("/api/auth/register", json={"username": "bo", "email": "no", "password": "Zq9"})
    assert weak.status_code == 422 and "Zq9" not in weak.text  # submitted values are never echoed
    for email in ("asha@example.com", "nobody@example.com"):
        r = c.post("/api/auth/login", json={"email": email, "password": "wrong-pass1"})
        assert r.status_code == 401
        assert r.json()["error"]["message"] == "Incorrect email or password."


def test_protected_routes(make_client):
    c = make_client()
    for path in ("/api/auth/me", "/api/content", "/api/dashboard/stats", "/api/settings",
                 "/api/chat/sessions", "/api/status"):
        assert c.get(path).status_code == 401, path
    assert c.post("/api/generate/caption", json={}).status_code == 401
    assert c.post("/api/chat", json={"message": "hi"}).status_code == 401


def test_login_is_rate_limited(make_client):
    c = make_client()
    codes = [c.post("/api/auth/login", json={"email": "a@b.co", "password": "x"}).status_code
             for _ in range(12)]
    assert codes[-1] == 429


def test_cross_site_write_is_blocked(client):
    r = client.post("/api/auth/logout", headers={"Origin": "https://evil.example"})
    assert r.status_code == 403


def test_account_settings(client):
    assert client.put("/api/auth/profile", json={"username": "asha_new"}).json()["username"] == "asha_new"
    assert client.put("/api/auth/password", json={"current_password": "nope", "new_password": "Another1pw"}
                      ).status_code == 400
    assert client.put("/api/auth/password", json={"current_password": "Passw0rd!x",
                                                  "new_password": "Another1pw"}).status_code == 200
    assert client.get("/api/auth/me").status_code == 200
    assert client.request("DELETE", "/api/auth/account", json={"password": "Another1pw"}).status_code == 200
    assert client.get("/api/auth/me").status_code == 401
