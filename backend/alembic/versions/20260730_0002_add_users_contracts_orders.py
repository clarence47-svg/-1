"""add users contracts and orders

Revision ID: 20260730_0002
Revises: 20260729_0001
Create Date: 2026-07-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20260730_0002"
down_revision: str | None = "20260729_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def timestamp_columns() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    ]


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("full_name", sa.String(length=100), nullable=False),
        sa.Column("password_hash", sa.String(length=512), nullable=False),
        sa.Column("user_type", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="active", nullable=False),
        *timestamp_columns(),
        sa.CheckConstraint(
            "user_type IN ('system_admin', 'employee')", name="ck_users_user_type"
        ),
        sa.CheckConstraint(
            "status IN ('active', 'disabled')", name="ck_users_status"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("username"),
    )

    op.create_table(
        "contracts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("contract_number", sa.String(length=100), nullable=False),
        sa.Column("customer_name", sa.String(length=255), nullable=False),
        sa.Column("signing_status", sa.String(length=30), nullable=False),
        sa.Column("payment_method", sa.String(length=30), nullable=False),
        sa.Column("contract_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="draft", nullable=False),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("created_by_id", sa.Integer(), nullable=False),
        sa.Column("updated_by_id", sa.Integer(), nullable=False),
        *timestamp_columns(),
        sa.CheckConstraint(
            "signing_status IN ('single_signed', 'double_signed', 'unknown')",
            name="ck_contracts_signing_status",
        ),
        sa.CheckConstraint(
            "payment_method IN "
            "('prepaid', 'cash_on_delivery', 'monthly_30', 'monthly_60', 'other')",
            name="ck_contracts_payment_method",
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'confirmed', 'cancelled')",
            name="ck_contracts_status",
        ),
        sa.CheckConstraint(
            "contract_total >= 0", name="ck_contracts_total_nonnegative"
        ),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["updated_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "uq_contracts_number_lower",
        "contracts",
        [sa.text("lower(contract_number)")],
        unique=True,
    )
    op.create_index("ix_contracts_created_by_id", "contracts", ["created_by_id"])
    op.create_index("ix_contracts_status", "contracts", ["status"])
    op.create_index("ix_contracts_created_at", "contracts", ["created_at"])

    op.create_table(
        "contract_items",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("contract_id", sa.Integer(), nullable=False),
        sa.Column("product_name", sa.String(length=255), nullable=False),
        sa.Column("model", sa.String(length=255), nullable=True),
        sa.Column("specification", sa.Text(), nullable=True),
        sa.Column("quantity", sa.Numeric(precision=14, scale=3), nullable=False),
        sa.Column("untaxed_unit_price", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("taxed_unit_price", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("line_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        *timestamp_columns(),
        sa.CheckConstraint("quantity > 0", name="ck_contract_items_quantity_positive"),
        sa.CheckConstraint(
            "untaxed_unit_price IS NULL OR untaxed_unit_price >= 0",
            name="ck_contract_items_untaxed_nonnegative",
        ),
        sa.CheckConstraint(
            "taxed_unit_price IS NULL OR taxed_unit_price >= 0",
            name="ck_contract_items_taxed_nonnegative",
        ),
        sa.CheckConstraint(
            "line_total >= 0", name="ck_contract_items_line_total_nonnegative"
        ),
        sa.ForeignKeyConstraint(["contract_id"], ["contracts.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "contract_id", "sort_order", name="uq_contract_items_contract_sort"
        ),
    )
    op.create_index(
        "ix_contract_items_contract_id", "contract_items", ["contract_id"]
    )

    op.create_table(
        "contract_attachments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("contract_id", sa.Integer(), nullable=False),
        sa.Column("attachment_type", sa.String(length=30), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=False),
        sa.Column("storage_path", sa.String(length=512), nullable=False),
        sa.Column("content_type", sa.String(length=100), nullable=False),
        sa.Column("file_size", sa.BigInteger(), nullable=False),
        sa.Column("sha256", sa.String(length=64), nullable=False),
        sa.Column("uploaded_by_id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "attachment_type IN ('contract_original', 'technical_drawing', 'other')",
            name="ck_contract_attachments_type",
        ),
        sa.CheckConstraint("file_size >= 0", name="ck_contract_attachments_size"),
        sa.ForeignKeyConstraint(["contract_id"], ["contracts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["uploaded_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("storage_path"),
        sa.UniqueConstraint("stored_filename"),
    )
    op.create_index(
        "ix_contract_attachments_contract_id",
        "contract_attachments",
        ["contract_id"],
    )

    op.create_table(
        "orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_number", sa.String(length=100), nullable=False),
        sa.Column("contract_id", sa.Integer(), nullable=False),
        sa.Column("customer_name", sa.String(length=255), nullable=False),
        sa.Column("payment_method", sa.String(length=30), nullable=False),
        sa.Column("contract_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="active", nullable=False),
        sa.Column("created_by_id", sa.Integer(), nullable=False),
        *timestamp_columns(),
        sa.CheckConstraint(
            "payment_method IN "
            "('prepaid', 'cash_on_delivery', 'monthly_30', 'monthly_60', 'other')",
            name="ck_orders_payment_method",
        ),
        sa.CheckConstraint(
            "status IN ('active', 'cancelled')", name="ck_orders_status"
        ),
        sa.CheckConstraint(
            "contract_total >= 0", name="ck_orders_total_nonnegative"
        ),
        sa.ForeignKeyConstraint(["contract_id"], ["contracts.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["created_by_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("contract_id"),
        sa.UniqueConstraint("order_number"),
    )
    op.create_index("ix_orders_created_by_id", "orders", ["created_by_id"])
    op.create_index("ix_orders_status", "orders", ["status"])
    op.create_index("ix_orders_created_at", "orders", ["created_at"])

    op.create_table(
        "order_items",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("contract_item_id", sa.Integer(), nullable=False),
        sa.Column("product_name", sa.String(length=255), nullable=False),
        sa.Column("model", sa.String(length=255), nullable=True),
        sa.Column("specification", sa.Text(), nullable=True),
        sa.Column("ordered_quantity", sa.Numeric(precision=14, scale=3), nullable=False),
        sa.Column("untaxed_unit_price", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("taxed_unit_price", sa.Numeric(precision=14, scale=2), nullable=True),
        sa.Column("line_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "ordered_quantity > 0", name="ck_order_items_quantity_positive"
        ),
        sa.CheckConstraint(
            "untaxed_unit_price IS NULL OR untaxed_unit_price >= 0",
            name="ck_order_items_untaxed_nonnegative",
        ),
        sa.CheckConstraint(
            "taxed_unit_price IS NULL OR taxed_unit_price >= 0",
            name="ck_order_items_taxed_nonnegative",
        ),
        sa.CheckConstraint(
            "line_total >= 0", name="ck_order_items_line_total_nonnegative"
        ),
        sa.ForeignKeyConstraint(["contract_item_id"], ["contract_items.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["order_id"], ["orders.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("contract_item_id"),
    )
    op.create_index("ix_order_items_order_id", "order_items", ["order_id"])


def downgrade() -> None:
    op.drop_index("ix_order_items_order_id", table_name="order_items")
    op.drop_table("order_items")
    op.drop_index("ix_orders_created_at", table_name="orders")
    op.drop_index("ix_orders_status", table_name="orders")
    op.drop_index("ix_orders_created_by_id", table_name="orders")
    op.drop_table("orders")
    op.drop_index(
        "ix_contract_attachments_contract_id", table_name="contract_attachments"
    )
    op.drop_table("contract_attachments")
    op.drop_index("ix_contract_items_contract_id", table_name="contract_items")
    op.drop_table("contract_items")
    op.drop_index("ix_contracts_created_at", table_name="contracts")
    op.drop_index("ix_contracts_status", table_name="contracts")
    op.drop_index("ix_contracts_created_by_id", table_name="contracts")
    op.drop_index("uq_contracts_number_lower", table_name="contracts")
    op.drop_table("contracts")
    op.drop_table("users")
