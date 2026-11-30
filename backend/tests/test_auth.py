import jwt

from app.core.config import settings


def test_register_returns_user_without_password(client):
    response = client.post(
        "/auth/register", json={"email": "ana@example.com", "password": "correct-horse-battery"}
    )
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "ana@example.com"
    assert "password" not in body and "password_hash" not in body


def test_duplicate_email_is_rejected_case_insensitively(client):
    payload = {"email": "ana@example.com", "password": "correct-horse-battery"}
    assert client.post("/auth/register", json=payload).status_code == 201
    payload["email"] = "ANA@example.com"
    assert client.post("/auth/register", json=payload).status_code == 409


def test_short_password_is_rejected(client):
    response = client.post("/auth/register", json={"email": "a@example.com", "password": "short"})
    assert response.status_code == 422


def test_login_and_me(client, make_headers):
    headers = make_headers()
    response = client.get("/auth/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["email"] == "ana@example.com"


def test_wrong_password_and_unknown_email_look_the_same(client, make_headers):
    make_headers()
    wrong_password = client.post(
        "/auth/login", data={"username": "ana@example.com", "password": "not-the-password"}
    )
    unknown_email = client.post(
        "/auth/login", data={"username": "nobody@example.com", "password": "whatever-123"}
    )
    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()


def test_protected_route_needs_a_token(client):
    assert client.get("/auth/me").status_code == 401


def test_garbage_and_forged_tokens_are_rejected(client, make_headers):
    make_headers()
    assert client.get("/auth/me", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    forged = jwt.encode({"sub": "1"}, "a-different-secret-key-0123456789abcdef", algorithm="HS256")
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


def test_expired_token_is_rejected(client, make_headers, monkeypatch):
    monkeypatch.setattr(settings, "access_token_minutes", -1)
    headers = make_headers()
    assert client.get("/auth/me", headers=headers).status_code == 401
