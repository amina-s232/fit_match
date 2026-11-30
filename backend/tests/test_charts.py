from app.api.deps import get_extractor
from app.main import app as fastapi_app
from tests.conftest import PNG_BYTES


def upload(client, headers, content=PNG_BYTES, name="chart.png", site="siteA"):
    return client.post(
        "/charts",
        headers=headers,
        files={"file": (name, content, "image/png")},
        data={"source_site": site},
    )


def test_upload_needs_login(client):
    response = client.post("/charts", files={"file": ("chart.png", PNG_BYTES, "image/png")})
    assert response.status_code == 401


def test_upload_stores_chart_and_file(client, make_headers, tmp_path):
    response = upload(client, make_headers())
    assert response.status_code == 201
    body = response.json()
    assert body["chart"]["garment_type"] == "shirt"
    assert body["source_site"] == "siteA"
    assert len(list((tmp_path / "uploads").iterdir())) == 1


def test_non_image_is_rejected(client, make_headers):
    assert upload(client, make_headers(), content=b"just text", name="x.png").status_code == 415


def test_oversized_upload_is_rejected(client, make_headers, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "max_upload_mb", 0)
    assert upload(client, make_headers()).status_code == 413


def test_unreadable_chart_returns_422_and_leaves_no_file(client, make_headers, tmp_path):
    def failing(_path):
        raise ValueError("model returned junk")

    fastapi_app.dependency_overrides[get_extractor] = lambda: failing
    assert upload(client, make_headers()).status_code == 422
    assert list((tmp_path / "uploads").iterdir()) == []


def test_extractor_outage_returns_502(client, make_headers):
    def broken(_path):
        raise RuntimeError("API down")

    fastapi_app.dependency_overrides[get_extractor] = lambda: broken
    assert upload(client, make_headers()).status_code == 502


def test_other_users_chart_is_404(client, make_headers):
    ana = make_headers("ana@example.com")
    ben = make_headers("ben@example.com")
    chart_id = upload(client, ana).json()["id"]
    assert client.get(f"/charts/{chart_id}", headers=ana).status_code == 200
    assert client.get(f"/charts/{chart_id}", headers=ben).status_code == 404
    assert client.post(f"/charts/{chart_id}/recommend", headers=ben).status_code == 404


def test_recommend_needs_saved_measurements(client, make_headers):
    headers = make_headers()
    chart_id = upload(client, headers).json()["id"]
    assert client.post(f"/charts/{chart_id}/recommend", headers=headers).status_code == 409


def test_full_flow_and_history(client, make_headers):
    headers = make_headers()
    client.put("/me/measurements", headers=headers, json={"chest": 98, "waist": 84})
    chart_id = upload(client, headers).json()["id"]

    response = client.post(f"/charts/{chart_id}/recommend", headers=headers)
    assert response.status_code == 201
    assert response.json()["recommended_size"] == "M"
    assert response.json()["confidence"] == "high"

    history = client.get("/recommendations", headers=headers).json()
    assert len(history) == 1
    assert history[0]["chart_id"] == chart_id


def test_history_is_private_and_paginated(client, make_headers):
    ana = make_headers("ana@example.com")
    ben = make_headers("ben@example.com")
    client.put("/me/measurements", headers=ana, json={"chest": 98, "waist": 84})
    chart_id = upload(client, ana).json()["id"]
    for _ in range(3):
        client.post(f"/charts/{chart_id}/recommend", headers=ana)

    assert len(client.get("/recommendations", headers=ana).json()) == 3
    assert len(client.get("/recommendations?limit=2", headers=ana).json()) == 2
    assert client.get("/recommendations", headers=ben).json() == []
    assert client.get("/recommendations?limit=0", headers=ana).status_code == 422
