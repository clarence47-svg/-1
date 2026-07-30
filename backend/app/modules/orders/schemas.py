from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    contract_item_id: int
    product_name: str
    model: str | None
    specification: str | None
    ordered_quantity: Decimal
    untaxed_unit_price: Decimal | None
    taxed_unit_price: Decimal | None
    line_total: Decimal
    sort_order: int
    created_at: datetime


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    contract_id: int
    customer_name: str
    payment_method: str
    contract_total: Decimal
    status: Literal["active", "cancelled"]
    created_by_id: int
    created_at: datetime
    updated_at: datetime


class OrderDetailResponse(OrderResponse):
    contract_number: str
    items: list[OrderItemResponse]
