from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SigningStatus = Literal["single_signed", "double_signed", "unknown"]
PaymentMethod = Literal[
    "prepaid", "cash_on_delivery", "monthly_30", "monthly_60", "other"
]
ContractStatus = Literal["draft", "confirmed", "cancelled"]
AttachmentType = Literal["contract_original", "technical_drawing", "other"]
Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
OptionalMoney = Annotated[
    Decimal | None, Field(default=None, ge=0, max_digits=14, decimal_places=2)
]
Quantity = Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=3)]


class ContractItemCreate(BaseModel):
    product_name: str = Field(min_length=1, max_length=255)
    model: str | None = Field(default=None, max_length=255)
    specification: str | None = Field(default=None, max_length=5000)
    quantity: Quantity
    untaxed_unit_price: OptionalMoney = None
    taxed_unit_price: OptionalMoney = None
    line_total: Money
    sort_order: int = Field(ge=0)

    @field_validator("product_name")
    @classmethod
    def clean_product_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("产品名称不能为空")
        return value


class ContractItemPatch(BaseModel):
    product_name: str | None = Field(default=None, max_length=255)
    model: str | None = Field(default=None, max_length=255)
    specification: str | None = Field(default=None, max_length=5000)
    quantity: Quantity | None = None
    untaxed_unit_price: OptionalMoney = None
    taxed_unit_price: OptionalMoney = None
    line_total: Money | None = None
    sort_order: int | None = Field(default=None, ge=0)

    @field_validator("product_name")
    @classmethod
    def clean_optional_product_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("产品名称不能为空")
        return value

    @model_validator(mode="after")
    def reject_null_required_fields(self) -> ContractItemPatch:
        required = {"product_name", "quantity", "line_total", "sort_order"}
        null_fields = [
            field
            for field in required & self.model_fields_set
            if getattr(self, field) is None
        ]
        if null_fields:
            raise ValueError("必填字段不能为null: " + ", ".join(sorted(null_fields)))
        return self


class ContractCreate(BaseModel):
    contract_number: str = Field(min_length=1, max_length=100)
    customer_name: str = Field(min_length=1, max_length=255)
    signing_status: SigningStatus = "unknown"
    payment_method: PaymentMethod
    contract_total: Money
    items: list[ContractItemCreate] = Field(default_factory=list)

    @field_validator("contract_number", "customer_name")
    @classmethod
    def clean_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("字段不能为空")
        return value


class ContractPatch(BaseModel):
    contract_number: str | None = Field(default=None, max_length=100)
    customer_name: str | None = Field(default=None, max_length=255)
    signing_status: SigningStatus | None = None
    payment_method: PaymentMethod | None = None
    contract_total: Money | None = None

    @field_validator("contract_number", "customer_name")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("字段不能为空")
        return value

    @model_validator(mode="after")
    def reject_null_fields(self) -> ContractPatch:
        null_fields = [
            field
            for field in self.model_fields_set
            if getattr(self, field) is None
        ]
        if null_fields:
            raise ValueError("合同字段不能为null: " + ", ".join(sorted(null_fields)))
        return self


class ContractConfirmRequest(BaseModel):
    acknowledge_amount_mismatch: bool = False


class ContractCancelRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=2000)

    @field_validator("reason")
    @classmethod
    def clean_reason(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("取消原因不能为空")
        return value


class ContractItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_name: str
    model: str | None
    specification: str | None
    quantity: Decimal
    untaxed_unit_price: Decimal | None
    taxed_unit_price: Decimal | None
    line_total: Decimal
    sort_order: int
    created_at: datetime
    updated_at: datetime


class AttachmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    attachment_type: AttachmentType
    original_filename: str
    content_type: str
    file_size: int
    sha256: str
    uploaded_by_id: int
    created_at: datetime


class OrderSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    status: Literal["active", "cancelled"]


class ContractResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    contract_number: str
    customer_name: str
    signing_status: SigningStatus
    payment_method: PaymentMethod
    contract_total: Decimal
    status: ContractStatus
    confirmed_at: datetime | None
    cancelled_at: datetime | None
    cancellation_reason: str | None
    created_by_id: int
    updated_by_id: int
    created_at: datetime
    updated_at: datetime


class ContractDetailResponse(ContractResponse):
    items: list[ContractItemResponse]
    attachments: list[AttachmentResponse]
    items_total: Decimal
    amount_mismatch: bool
    order: OrderSummaryResponse | None
