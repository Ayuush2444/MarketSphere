from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health_and_schema():
    assert client.get("/health").json()["status"] == "ok"
    assert "/v1/pricing" in client.get("/openapi.json").json()["paths"]


def test_pricing_rounding():
    response = client.post("/v1/pricing", json={"unit_price": 999, "quantity": 3, "discount_bps": 1000})
    assert response.json() == {"subtotal": 2997, "discount": 299, "tax": 202,
                               "total": 2900, "commission": 270, "seller_net": 2428}


def test_pricing_rejects_invalid_quantity():
    assert client.post("/v1/pricing", json={"unit_price": 5, "quantity": 0}).status_code == 422


def test_normalization_and_duplicate_reporting():
    row = {"sku": "abc", "title": " Large  Bottle ", "category": " Outdoors ", "price": 99}
    response = client.post("/v1/feeds/normalize", json={"rows": [row, dict(row, sku="ABC"), {}]}).json()
    assert response["items"] == [{"sku": "ABC", "title": "Large Bottle", "category": "outdoors", "price": 99}]
    assert response["accepted"] == 1
    assert response["rejected"] == 2
    assert response["errors"][0]["row"] == 2


def test_recommendations_use_signals_and_exclude_unavailable():
    candidates = [{"id": "a", "category": "Travel", "popularity": 90},
                  {"id": "b", "category": "Home"}, {"id": "c", "category": "Home", "available": False}]
    personal = client.post("/v1/recommendations", json={
        "candidates": candidates, "signals": [{"category": "home", "event": "purchase"}]}).json()
    assert [item["id"] for item in personal["items"]] == ["b", "a"]
    popular = client.post("/v1/recommendations", json={"candidates": candidates}).json()
    assert popular["strategy"] == "popular"
    assert popular["items"][0]["id"] == "a"
