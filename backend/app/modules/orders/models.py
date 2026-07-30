from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.modules.contracts.models import Contract


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint(
            "payment_method IN "
            "('prepaid', 'cash_on_delivery', 'monthly_30', 'monthly_60', 'other')",
            name="ck_orders_payment_method",
        ),
        CheckConstraint(
            "status IN ('active', 'cancelled')", name="ck_orders_status"
        ),
        CheckConstraint("contract_total >= 0", name="ck_orders_total_nonnegative"),
        Index("ix_orders_created_by_id", "created_by_id"),
        Index("ix_orders_status", "status"),
        Index("ix_orders_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    order_number: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    contract_id: Mapped[int] = mapped_column(
        ForeignKey("contracts.id", ondelete="RESTRICT"), unique=True, nullable=False
    )
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(30), nullable=False)
    contract_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="active"
    )
    created_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    contract: Mapped[Contract] = relationship("Contract", back_populates="order")
    items: Mapped[list[OrderItem]] = relationship(
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="OrderItem.sort_order",
    )


class OrderItem(Base):
    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("ordered_quantity > 0", name="ck_order_items_quantity_positive"),
        CheckConstraint(
            "untaxed_unit_price IS NULL OR untaxed_unit_price >= 0",
            name="ck_order_items_untaxed_nonnegative",
        ),
        CheckConstraint(
            "taxed_unit_price IS NULL OR taxed_unit_price >= 0",
            name="ck_order_items_taxed_nonnegative",
        ),
        CheckConstraint(
            "line_total >= 0", name="ck_order_items_line_total_nonnegative"
        ),
        Index("ix_order_items_order_id", "order_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(
        ForeignKey("orders.id", ondelete="CASCADE"), nullable=False
    )
    contract_item_id: Mapped[int] = mapped_column(
        ForeignKey("contract_items.id", ondelete="RESTRICT"),
        unique=True,
        nullable=False,
    )
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    model: Mapped[str | None] = mapped_column(String(255), nullable=True)
    specification: Mapped[str | None] = mapped_column(Text, nullable=True)
    ordered_quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3), nullable=False)
    untaxed_unit_price: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 2), nullable=True
    )
    taxed_unit_price: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 2), nullable=True
    )
    line_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    order: Mapped[Order] = relationship(back_populates="items")
