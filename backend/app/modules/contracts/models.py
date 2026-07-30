from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    BigInteger,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.modules.orders.models import Order


class Contract(Base):
    __tablename__ = "contracts"
    __table_args__ = (
        CheckConstraint(
            "signing_status IN ('single_signed', 'double_signed', 'unknown')",
            name="ck_contracts_signing_status",
        ),
        CheckConstraint(
            "payment_method IN "
            "('prepaid', 'cash_on_delivery', 'monthly_30', 'monthly_60', 'other')",
            name="ck_contracts_payment_method",
        ),
        CheckConstraint(
            "status IN ('draft', 'confirmed', 'cancelled')",
            name="ck_contracts_status",
        ),
        CheckConstraint("contract_total >= 0", name="ck_contracts_total_nonnegative"),
        Index("ix_contracts_created_by_id", "created_by_id"),
        Index("ix_contracts_status", "status"),
        Index("ix_contracts_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    contract_number: Mapped[str] = mapped_column(String(100), nullable=False)
    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    signing_status: Mapped[str] = mapped_column(String(30), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(30), nullable=False)
    contract_total: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="draft"
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    cancelled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    cancellation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    updated_by_id: Mapped[int] = mapped_column(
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

    items: Mapped[list[ContractItem]] = relationship(
        back_populates="contract",
        cascade="all, delete-orphan",
        order_by="ContractItem.sort_order",
    )
    attachments: Mapped[list[ContractAttachment]] = relationship(
        back_populates="contract",
        cascade="all, delete-orphan",
        order_by="ContractAttachment.created_at",
    )
    order: Mapped[Order | None] = relationship(back_populates="contract", uselist=False)


class ContractItem(Base):
    __tablename__ = "contract_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_contract_items_quantity_positive"),
        CheckConstraint(
            "untaxed_unit_price IS NULL OR untaxed_unit_price >= 0",
            name="ck_contract_items_untaxed_nonnegative",
        ),
        CheckConstraint(
            "taxed_unit_price IS NULL OR taxed_unit_price >= 0",
            name="ck_contract_items_taxed_nonnegative",
        ),
        CheckConstraint(
            "line_total >= 0", name="ck_contract_items_line_total_nonnegative"
        ),
        UniqueConstraint(
            "contract_id", "sort_order", name="uq_contract_items_contract_sort"
        ),
        Index("ix_contract_items_contract_id", "contract_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    contract_id: Mapped[int] = mapped_column(
        ForeignKey("contracts.id", ondelete="CASCADE"), nullable=False
    )
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    model: Mapped[str | None] = mapped_column(String(255), nullable=True)
    specification: Mapped[str | None] = mapped_column(Text, nullable=True)
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 3), nullable=False)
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
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    contract: Mapped[Contract] = relationship(back_populates="items")


class ContractAttachment(Base):
    __tablename__ = "contract_attachments"
    __table_args__ = (
        CheckConstraint(
            "attachment_type IN ('contract_original', 'technical_drawing', 'other')",
            name="ck_contract_attachments_type",
        ),
        CheckConstraint("file_size >= 0", name="ck_contract_attachments_size"),
        Index("ix_contract_attachments_contract_id", "contract_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    contract_id: Mapped[int] = mapped_column(
        ForeignKey("contracts.id", ondelete="CASCADE"), nullable=False
    )
    attachment_type: Mapped[str] = mapped_column(String(30), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    storage_path: Mapped[str] = mapped_column(String(512), nullable=False, unique=True)
    content_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    uploaded_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    contract: Mapped[Contract] = relationship(back_populates="attachments")


Index(
    "uq_contracts_number_lower",
    func.lower(Contract.contract_number),
    unique=True,
)
