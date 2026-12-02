from collections import Counter
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field, ValidationError

app = FastAPI(title="MarketSphere Catalog Intelligence", version="1.0.0")


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Pricing(Input):
    unit_price: int = Field(gt=0, le=1_000_000)
    quantity: int = Field(gt=0, le=99)
    discount_bps: int = Field(default=0, ge=0, le=10000)
    tax_bps: int = Field(default=750, ge=0, le=10000)
    commission_bps: int = Field(default=1000, ge=0, le=10000)


class Product(Input):
    sku: str = Field(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9_-]+$")
    title: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=100)
    price: int = Field(gt=0, le=1_000_000)


class Feed(Input):
    rows: list[dict] = Field(max_length=5000)


class Candidate(Input):
    id: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=100)
    popularity: int = Field(default=0, ge=0, le=1_000_000)
    available: bool = True


class Signal(Input):
    category: str = Field(min_length=1, max_length=100)
    event: Literal["view", "cart", "purchase"]


class Recommendations(Input):
    candidates: list[Candidate] = Field(max_length=1000)
    signals: list[Signal] = Field(default_factory=list, max_length=500)
    limit: int = Field(default=8, ge=1, le=48)


def rounded_rate(amount: int, bps: int) -> int:
    return int((Decimal(amount) * bps / 10000).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


@app.get("/health")
def health():
    return {"status": "ok", "service": "catalog-intelligence"}


@app.post("/v1/pricing")
def pricing(data: Pricing):
    subtotal = data.unit_price * data.quantity
    discount = subtotal * data.discount_bps // 10000
    net = subtotal - discount
    tax = rounded_rate(net, data.tax_bps)
    commission = rounded_rate(net, data.commission_bps)
    return {"subtotal": subtotal, "discount": discount, "tax": tax,
            "total": net + tax, "commission": commission, "seller_net": net - commission}


@app.post("/v1/feeds/normalize")
def normalize(data: Feed):
    items, errors, seen = [], [], set()
    for number, raw in enumerate(data.rows, 1):
        try:
            item = Product.model_validate(raw)
        except ValidationError as error:
            errors.append({"row": number, "fields": [
                {"field": ".".join(map(str, issue["loc"])), "code": issue["type"]}
                for issue in error.errors()
            ]})
            continue
        sku = item.sku.upper()
        if sku in seen:
            errors.append({"row": number, "fields": [{"field": "sku", "code": "duplicate"}]})
            continue
        seen.add(sku)
        items.append(item.model_copy(update={"sku": sku, "category": item.category.casefold(),
                                             "title": " ".join(item.title.split())}).model_dump())
    return {"items": items, "errors": errors, "accepted": len(items), "rejected": len(errors)}


@app.post("/v1/recommendations")
def recommendations(data: Recommendations):
    weights = {"view": 1, "cart": 4, "purchase": 8}
    affinity = Counter()
    for signal in data.signals:
        affinity[signal.category.casefold()] += weights[signal.event]
    available = {candidate.id: candidate for candidate in data.candidates if candidate.available}
    ranked = [
        {"id": item.id, "affinity": affinity[item.category.casefold()], "popularity": item.popularity}
        for item in available.values()
    ]
    ranked.sort(key=lambda item: (-item["affinity"], -item["popularity"], item["id"]))
    return {"items": ranked[:data.limit], "strategy": "affinity" if affinity else "popular",
            "analytics": {"available": len(available), "signals": len(data.signals),
                          "categories": len(affinity)}}
