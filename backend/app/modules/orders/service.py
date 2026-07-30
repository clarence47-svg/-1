from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import AppException
from app.modules.orders.models import Order
from app.modules.users.models import User


def list_orders(
    db: Session,
    user: User,
    *,
    page: int,
    page_size: int,
    order_number: str | None,
    customer_name: str | None,
    status: str | None,
) -> tuple[list[Order], int]:
    statement = select(Order)
    if user.user_type != "system_admin":
        statement = statement.where(Order.created_by_id == user.id)
    if order_number:
        statement = statement.where(Order.order_number.ilike(f"%{order_number}%"))
    if customer_name:
        statement = statement.where(Order.customer_name.ilike(f"%{customer_name}%"))
    if status:
        statement = statement.where(Order.status == status)

    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    statement = (
        statement.order_by(Order.created_at.desc(), Order.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(db.scalars(statement).all()), total


def get_order(db: Session, order_id: int, user: User) -> Order:
    statement = (
        select(Order)
        .options(selectinload(Order.items), selectinload(Order.contract))
        .where(Order.id == order_id)
    )
    if user.user_type != "system_admin":
        statement = statement.where(Order.created_by_id == user.id)
    order = db.scalar(statement)
    if order is None:
        raise AppException(
            status_code=404,
            code="ORDER_NOT_FOUND",
            message="订单不存在",
        )
    return order
