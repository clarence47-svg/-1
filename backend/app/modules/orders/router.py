from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.dependencies import CurrentUser
from app.modules.orders.schemas import (
    OrderDetailResponse,
    OrderItemResponse,
    OrderResponse,
)
from app.modules.orders.service import get_order, list_orders

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("")
def list_orders_endpoint(
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    order_number: str | None = None,
    customer_name: str | None = None,
    status: Literal["active", "cancelled"] | None = None,
) -> dict[str, object]:
    orders, total = list_orders(
        db,
        current_user,
        page=page,
        page_size=page_size,
        order_number=order_number,
        customer_name=customer_name,
        status=status,
    )
    return {
        "success": True,
        "data": {
            "items": [OrderResponse.model_validate(order) for order in orders],
            "page": page,
            "page_size": page_size,
            "total": total,
        },
    }


@router.get("/{order_id}")
def get_order_endpoint(
    order_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    order = get_order(db, order_id, current_user)
    base = OrderResponse.model_validate(order).model_dump()
    detail = OrderDetailResponse(
        **base,
        contract_number=order.contract.contract_number,
        items=[OrderItemResponse.model_validate(item) for item in order.items],
    )
    return {"success": True, "data": detail}
